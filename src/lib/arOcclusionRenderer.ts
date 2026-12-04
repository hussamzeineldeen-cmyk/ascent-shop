import type { MPMask } from '@mediapipe/tasks-vision';
import type { ArPoseFrame, ScreenArmTrack } from './arPoseTracker';

/**
 * Composites real-time foreground body occlusion (head/chin above collar and arms/forearms/hands
 * when closer to the camera than the chest plane) onto an overlay canvas aligned pixel-for-pixel
 * with the live camera feed's object-cover crop & mirror orientation.
 */
export class ArOcclusionRenderer {
  private maskCanvas: HTMLCanvasElement;
  private maskCtx: CanvasRenderingContext2D | null;
  private zoneCanvas: HTMLCanvasElement;
  private zoneCtx: CanvasRenderingContext2D | null;
  private maskImageData: ImageData | null = null;

  constructor() {
    this.maskCanvas = document.createElement('canvas');
    this.maskCtx = this.maskCanvas.getContext('2d');
    this.zoneCanvas = document.createElement('canvas');
    this.zoneCtx = this.zoneCanvas.getContext('2d');
  }

  clear(overlayCanvas: HTMLCanvasElement | null): void {
    if (!overlayCanvas) return;
    const ctx = overlayCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
  }

  private drawCapsuleSegment(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    radius: number,
  ): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.98)';
    ctx.lineWidth = Math.max(4, radius * 2);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  private drawArmOcclusionZones(
    ctx: CanvasRenderingContext2D,
    arm: ScreenArmTrack,
    w: number,
    h: number,
    shoulderSpanPx: number,
  ): boolean {
    let anyActive = false;

    if (arm.upperArmInFront) {
      anyActive = true;
      this.drawCapsuleSegment(
        ctx,
        arm.shoulder.sx * w,
        arm.shoulder.sy * h,
        arm.elbow.sx * w,
        arm.elbow.sy * h,
        shoulderSpanPx * 0.145,
      );
    }

    if (arm.forearmInFront) {
      anyActive = true;
      this.drawCapsuleSegment(
        ctx,
        arm.elbow.sx * w,
        arm.elbow.sy * h,
        arm.wrist.sx * w,
        arm.wrist.sy * h,
        shoulderSpanPx * 0.125,
      );
    }

    if (arm.handInFront) {
      anyActive = true;
      const wx = arm.wrist.sx * w;
      const wy = arm.wrist.sy * h;
      const tx = arm.handTip.sx * w;
      const ty = arm.handTip.sy * h;
      this.drawCapsuleSegment(
        ctx,
        wx,
        wy,
        tx,
        ty,
        shoulderSpanPx * 0.145,
      );
    }

    return anyActive;
  }

  /**
   * Renders foreground head/neck & in-front arm pixels from the live video feed onto `overlayCanvas`.
   * Must be invoked synchronously inside MediaPipe's result callback before `mask` is recycled.
   */
  render(params: {
    overlayCanvas: HTMLCanvasElement | null;
    video: HTMLVideoElement;
    pose: ArPoseFrame | null;
    mask: MPMask | null;
    viewWidth: number;
    viewHeight: number;
    includeHeadOcclusion: boolean;
  }): { armsOccluding: boolean } {
    const {
      overlayCanvas,
      video,
      pose,
      mask,
      viewWidth,
      viewHeight,
      includeHeadOcclusion,
    } = params;

    if (!overlayCanvas || !pose || !mask || viewWidth < 4 || viewHeight < 4) {
      this.clear(overlayCanvas);
      return { armsOccluding: false };
    }

    const maskW = mask.width;
    const maskH = mask.height;
    if (maskW <= 0 || maskH <= 0 || !this.maskCtx || !this.zoneCtx) {
      this.clear(overlayCanvas);
      return { armsOccluding: false };
    }

    const targetW = Math.max(120, Math.min(960, Math.round(viewWidth)));
    const targetH = Math.max(120, Math.min(960, Math.round(viewHeight)));
    if (overlayCanvas.width !== targetW || overlayCanvas.height !== targetH) {
      overlayCanvas.width = targetW;
      overlayCanvas.height = targetH;
    }

    const outCtx = overlayCanvas.getContext('2d');
    if (!outCtx) return { armsOccluding: false };

    // 1. Upload MediaPipe Float32 person mask into reusable maskCanvas (viewport-cropped & mirrored)
    if (this.maskCanvas.width !== maskW || this.maskCanvas.height !== maskH) {
      this.maskCanvas.width = maskW;
      this.maskCanvas.height = maskH;
      this.maskImageData = this.maskCtx.createImageData(maskW, maskH);
    }
    const imgData = this.maskImageData!;
    const rawMask = mask.getAsFloat32Array();
    const pixels = imgData.data;

    for (let i = 0; i < rawMask.length; i++) {
      const m = rawMask[i];
      // Soft feather alpha threshold so hair & arm silhouettes blend cleanly without haloing
      const t = Math.max(0, Math.min(1, (m - 0.34) / 0.38));
      const alpha = Math.round(t * t * (3 - 2 * t) * 255);
      const p = i * 4;
      pixels[p] = 255;
      pixels[p + 1] = 255;
      pixels[p + 2] = 255;
      pixels[p + 3] = alpha;
    }
    this.maskCtx.putImageData(imgData, 0, 0);

    // 2. Build foreground depth zone stencil in viewport coordinates
    if (this.zoneCanvas.width !== targetW || this.zoneCanvas.height !== targetH) {
      this.zoneCanvas.width = targetW;
      this.zoneCanvas.height = targetH;
    }
    const zCtx = this.zoneCtx;
    zCtx.clearRect(0, 0, targetW, targetH);

    const shoulderSpanPx = Math.max(36, pose.shoulderSpanScreen * targetW);
    let armsOccluding = false;

    if (includeHeadOcclusion && pose.nose.visibility > 0.35) {
      // Head, jaw, beard, and upper throat above front collar opening sit cleanly in front of collar
      const chinY = pose.neckCutY * targetH;
      const headCx = pose.nose.sx * targetW;
      const headW = Math.max(shoulderSpanPx * 0.46, Math.abs(pose.rightEar.sx - pose.leftEar.sx) * targetW * 1.45);
      const grad = zCtx.createLinearGradient(0, Math.max(0, chinY - shoulderSpanPx * 0.8), 0, chinY + shoulderSpanPx * 0.16);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.75, 'rgba(255,255,255,0.95)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      zCtx.fillStyle = grad;
      zCtx.beginPath();
      zCtx.ellipse(
        headCx,
        chinY - shoulderSpanPx * 0.25,
        headW * 0.72,
        shoulderSpanPx * 0.65,
        pose.torsoRoll,
        0,
        Math.PI * 2,
      );
      zCtx.fill();
    }

    if (
      this.drawArmOcclusionZones(
        zCtx,
        pose.screenLeftArm,
        targetW,
        targetH,
        shoulderSpanPx,
      )
    ) {
      armsOccluding = true;
    }
    if (
      this.drawArmOcclusionZones(
        zCtx,
        pose.screenRightArm,
        targetW,
        targetH,
        shoulderSpanPx,
      )
    ) {
      armsOccluding = true;
    }

    // 3. Intersect foreground depth zones with person segmentation mask, then fill from live video
    outCtx.clearRect(0, 0, targetW, targetH);
    outCtx.save();
    outCtx.filter = 'blur(3px)';
    outCtx.drawImage(this.zoneCanvas, 0, 0, targetW, targetH);
    outCtx.restore();

    // Crop & mirror the raw MediaPipe mask using exact object-cover crop
    const crop = pose.crop;
    const msx = crop.cropNormX * maskW;
    const msy = crop.cropNormY * maskH;
    const msw = crop.visNormW * maskW;
    const msh = crop.visNormH * maskH;

    outCtx.save();
    outCtx.globalCompositeOperation = 'source-in';
    outCtx.filter = 'blur(1.5px)';
    if (pose.mirrored) {
      outCtx.translate(targetW, 0);
      outCtx.scale(-1, 1);
    }
    outCtx.drawImage(this.maskCanvas, msx, msy, msw, msh, 0, 0, targetW, targetH);
    outCtx.restore();

    // Fill foreground-only silhouette with exact live camera RGB pixels
    outCtx.save();
    outCtx.globalCompositeOperation = 'source-in';
    if (pose.mirrored) {
      outCtx.translate(targetW, 0);
      outCtx.scale(-1, 1);
    }
    outCtx.drawImage(
      video,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      targetW,
      targetH,
    );
    outCtx.restore();

    return { armsOccluding };
  }
}
