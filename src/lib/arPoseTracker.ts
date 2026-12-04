import {
  FilesetResolver,
  PoseLandmarker,
  type Landmark,
  type MPMask,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import * as THREE from 'three';

export interface CoverCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  visNormW: number;
  visNormH: number;
  cropNormX: number;
  cropNormY: number;
}

export interface ScreenJoint {
  sx: number; // 0..1 viewport left-to-right (post-mirror if mirrored)
  sy: number; // 0..1 viewport top-to-bottom
  z: number; // MediaPipe relative depth (negative = closer to camera)
  visibility: number;
  world: THREE.Vector3;
}

export interface ScreenArmTrack {
  shoulder: ScreenJoint;
  elbow: ScreenJoint;
  wrist: ScreenJoint;
  handTip: ScreenJoint;
  elbowVisible: boolean;
  wristVisible: boolean;
  forearmInFront: boolean;
  handInFront: boolean;
  upperArmInFront: boolean;
}

export interface ArPoseFrame {
  tracked: boolean;
  hasHips: boolean;
  confidence: number;
  timestampMs: number;
  mirrored: boolean;
  crop: CoverCropRect;
  shoulderMid: THREE.Vector3;
  shoulderSpanWorld: number;
  shoulderSpanScreen: number;
  hipMid: THREE.Vector3;
  hipSpanWorld: number;
  torsoLengthWorld: number | null;
  headAnchorWorld: THREE.Vector3;
  headWidthWorld: number;
  torsoYaw: number;
  torsoPitch: number;
  torsoRoll: number;
  chestZ: number;
  screenLeftArm: ScreenArmTrack;
  screenRightArm: ScreenArmTrack;
  neckCutY: number;
  nose: ScreenJoint;
  mouthCenter: ScreenJoint;
  leftEar: ScreenJoint;
  rightEar: ScreenJoint;
  rawLandmarks: NormalizedLandmark[];
}

export const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const LOCAL_WASM_ROOT = '/mediapipe-wasm';
const CDN_WASM_ROOT =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';

/**
 * Computes exact CSS `object-cover` crop rectangle for projecting raw camera frames
 * onto a portrait mobile or landscape desktop viewport without stretching or offset drift.
 */
export function computeCoverCrop(
  videoWidth: number,
  videoHeight: number,
  viewWidth: number,
  viewHeight: number,
): CoverCropRect {
  const vw = Math.max(1, videoWidth);
  const vh = Math.max(1, videoHeight);
  const cw = Math.max(1, viewWidth);
  const ch = Math.max(1, viewHeight);
  const videoRatio = vw / vh;
  const viewRatio = cw / ch;

  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  let visNormW = 1;
  let visNormH = 1;
  let cropNormX = 0;
  let cropNormY = 0;

  if (videoRatio > viewRatio) {
    // Video is wider than container (typical on portrait mobile phones)
    sw = vh * viewRatio;
    sx = (vw - sw) * 0.5;
    visNormW = viewRatio / videoRatio;
    cropNormX = (1 - visNormW) * 0.5;
  } else if (videoRatio < viewRatio) {
    // Container is wider than video
    sh = vw / viewRatio;
    sy = (vh - sh) * 0.5;
    visNormH = videoRatio / viewRatio;
    cropNormY = (1 - visNormH) * 0.5;
  }

  return {
    sx,
    sy,
    sw,
    sh,
    visNormW: Math.max(0.05, visNormW),
    visNormH: Math.max(0.05, visNormH),
    cropNormX,
    cropNormY,
  };
}

export function mapLandmarkToViewport(
  lm: NormalizedLandmark,
  crop: CoverCropRect,
  mirrored: boolean,
  aspect: number,
  camDistance = 3.6,
  fovDeg = 36,
): ScreenJoint {
  const unmirroredSx = (lm.x - crop.cropNormX) / crop.visNormW;
  const sx = mirrored ? 1 - unmirroredSx : unmirroredSx;
  const sy = (lm.y - crop.cropNormY) / crop.visNormH;

  const halfH = camDistance * Math.tan(THREE.MathUtils.degToRad(fovDeg) * 0.5);
  const halfW = halfH * Math.max(0.3, aspect);
  const worldX = (sx * 2 - 1) * halfW;
  const worldY = (1 - sy * 2) * halfH;
  // Scale relative depth modestly to keep garment on z=0 plane without clipping camera
  const worldZ = THREE.MathUtils.clamp(-(lm.z ?? 0) * 0.45, -0.45, 0.45);

  return {
    sx,
    sy,
    z: lm.z ?? 0,
    visibility: lm.visibility ?? 0.9,
    world: new THREE.Vector3(worldX, worldY, worldZ),
  };
}

function makeFallbackJoint(): ScreenJoint {
  return {
    sx: 0.5,
    sy: 0.5,
    z: 0,
    visibility: 0,
    world: new THREE.Vector3(),
  };
}

function buildArmTrack(
  shLm: NormalizedLandmark,
  elLm: NormalizedLandmark,
  wrLm: NormalizedLandmark,
  tipLm: NormalizedLandmark,
  crop: CoverCropRect,
  mirrored: boolean,
  aspect: number,
  chestZ: number,
  shoulderMidSx: number,
  shoulderSpanScreen: number,
  shoulderMidSy: number,
): ScreenArmTrack {
  const shoulder = mapLandmarkToViewport(shLm, crop, mirrored, aspect);
  const elbow = mapLandmarkToViewport(elLm, crop, mirrored, aspect);
  const wrist = mapLandmarkToViewport(wrLm, crop, mirrored, aspect);
  const handTip = mapLandmarkToViewport(tipLm, crop, mirrored, aspect);

  const elbowVisible = elbow.visibility >= 0.35;
  const wristVisible = wrist.visibility >= 0.32;

  // Determine whether elbow / forearm / hand is closer to the camera than the chest plane
  const wristNearTorso =
    Math.abs(wrist.sx - shoulderMidSx) < Math.max(0.28, shoulderSpanScreen * 0.85) &&
    wrist.sy > shoulderMidSy - 0.14;
  const elbowNearTorso =
    Math.abs(elbow.sx - shoulderMidSx) < Math.max(0.28, shoulderSpanScreen * 0.85) &&
    elbow.sy > shoulderMidSy - 0.12;

  const upperArmInFront =
    elbowVisible &&
    (elbow.z < chestZ - 0.095 || (elbowNearTorso && elbow.z < chestZ - 0.035));

  const forearmInFront =
    (wristVisible || elbowVisible) &&
    (Math.min(elbow.z, wrist.z) < chestZ - 0.055 ||
      ((wristNearTorso || elbowNearTorso) &&
        (elbow.z + wrist.z) * 0.5 < chestZ - 0.015));

  const handInFront =
    wristVisible &&
    (wrist.z < chestZ - 0.035 || (wristNearTorso && wrist.z < chestZ + 0.015));

  return {
    shoulder,
    elbow,
    wrist,
    handTip,
    elbowVisible,
    wristVisible,
    forearmInFront,
    handInFront,
    upperArmInFront,
  };
}

export function solveArPoseFrame(params: {
  landmarks: NormalizedLandmark[];
  worldLandmarks?: Landmark[];
  videoWidth: number;
  videoHeight: number;
  viewWidth: number;
  viewHeight: number;
  mirrored: boolean;
  timestampMs: number;
}): ArPoseFrame | null {
  const {
    landmarks,
    worldLandmarks,
    videoWidth,
    videoHeight,
    viewWidth,
    viewHeight,
    mirrored,
    timestampMs,
  } = params;

  if (!landmarks || landmarks.length < 25) return null;

  const crop = computeCoverCrop(videoWidth, videoHeight, viewWidth, viewHeight);
  const aspect = Math.max(0.3, viewWidth / Math.max(1, viewHeight));

  const lm11 = landmarks[11]; // person's anatomical left shoulder
  const lm12 = landmarks[12]; // person's anatomical right shoulder
  const shVis = Math.min(lm11?.visibility ?? 0.9, lm12?.visibility ?? 0.9);

  const joint11 = mapLandmarkToViewport(lm11, crop, mirrored, aspect);
  const joint12 = mapLandmarkToViewport(lm12, crop, mirrored, aspect);

  // Pair screen-left vs screen-right independently of front/rear camera or facing direction
  const elevenIsScreenLeft = joint11.sx <= joint12.sx;
  const screenLeftIdx = elevenIsScreenLeft ? 11 : 12;
  const screenRightIdx = elevenIsScreenLeft ? 12 : 11;
  const sLeft = elevenIsScreenLeft ? joint11 : joint12;
  const sRight = elevenIsScreenLeft ? joint12 : joint11;

  const shoulderSpanScreen = Math.hypot(sRight.sx - sLeft.sx, sRight.sy - sLeft.sy);
  const shoulderSpanWorld = Math.hypot(
    sRight.world.x - sLeft.world.x,
    sRight.world.y - sLeft.world.y,
  );

  const tracked = shVis >= 0.36 && shoulderSpanScreen >= 0.045;
  if (!tracked) return null;

  const shoulderMid = new THREE.Vector3()
    .addVectors(sLeft.world, sRight.world)
    .multiplyScalar(0.5);
  const shoulderMidSx = (sLeft.sx + sRight.sx) * 0.5;
  const shoulderMidSy = (sLeft.sy + sRight.sy) * 0.5;

  const lm23 = landmarks[23];
  const lm24 = landmarks[24];
  const hip23 = lm23
    ? mapLandmarkToViewport(lm23, crop, mirrored, aspect)
    : makeFallbackJoint();
  const hip24 = lm24
    ? mapLandmarkToViewport(lm24, crop, mirrored, aspect)
    : makeFallbackJoint();
  const hLeft = elevenIsScreenLeft ? hip23 : hip24;
  const hRight = elevenIsScreenLeft ? hip24 : hip23;
  const hipMid = new THREE.Vector3()
    .addVectors(hLeft.world, hRight.world)
    .multiplyScalar(0.5);
  const hipSpanWorld = Math.hypot(
    hRight.world.x - hLeft.world.x,
    hRight.world.y - hLeft.world.y,
  );
  const hipMidSy = (hLeft.sy + hRight.sy) * 0.5;
  const hasHips =
    Math.min(hLeft.visibility, hRight.visibility) >= 0.38 &&
    hipMidSy <= 0.98 &&
    hipMidSy > shoulderMidSy + 0.08;

  const torsoLengthWorld = hasHips
    ? Math.hypot(shoulderMid.x - hipMid.x, shoulderMid.y - hipMid.y)
    : null;

  // Upper-body 2D roll from shoulders
  const torsoRoll = Math.atan2(
    sRight.world.y - sLeft.world.y,
    Math.max(0.06, sRight.world.x - sLeft.world.x),
  );

  // Upper-body 3D yaw & pitch from metric worldLandmarks (fallback to normalized z)
  let torsoYaw = 0;
  let torsoPitch = 0;
  if (worldLandmarks && worldLandmarks.length > 24) {
    const wlLeft = worldLandmarks[screenLeftIdx];
    const wlRight = worldLandmarks[screenRightIdx];
    const wlHipL = worldLandmarks[screenLeftIdx === 11 ? 23 : 24];
    const wlHipR = worldLandmarks[screenRightIdx === 11 ? 23 : 24];
    const span3D = Math.max(0.12, Math.abs(wlRight.x - wlLeft.x));
    const dz = wlRight.z - wlLeft.z;
    torsoYaw = THREE.MathUtils.clamp(Math.atan2(dz, span3D) * 0.85, -0.78, 0.78);

    const shCenterZ = (wlLeft.z + wlRight.z) * 0.5;
    const hpCenterZ = (wlHipL.z + wlHipR.z) * 0.5;
    const shCenterY = (wlLeft.y + wlRight.y) * 0.5;
    const hpCenterY = (wlHipL.y + wlHipR.y) * 0.5;
    const torsoDy = Math.max(0.18, Math.abs(hpCenterY - shCenterY));
    torsoPitch = THREE.MathUtils.clamp(
      Math.atan2(hpCenterZ - shCenterZ, torsoDy) * 0.42,
      -0.32,
      0.32,
    );
  } else {
    const dz = sRight.z - sLeft.z;
    torsoYaw = THREE.MathUtils.clamp(dz * 1.4, -0.68, 0.68);
  }

  const chestZ = (sLeft.z + sRight.z) * 0.5;

  const screenLeftArm =
    screenLeftIdx === 11
      ? buildArmTrack(
          landmarks[11],
          landmarks[13],
          landmarks[15],
          landmarks[19] ?? landmarks[15],
          crop,
          mirrored,
          aspect,
          chestZ,
          shoulderMidSx,
          shoulderSpanScreen,
          shoulderMidSy,
        )
      : buildArmTrack(
          landmarks[12],
          landmarks[14],
          landmarks[16],
          landmarks[20] ?? landmarks[16],
          crop,
          mirrored,
          aspect,
          chestZ,
          shoulderMidSx,
          shoulderSpanScreen,
          shoulderMidSy,
        );

  const screenRightArm =
    screenRightIdx === 12
      ? buildArmTrack(
          landmarks[12],
          landmarks[14],
          landmarks[16],
          landmarks[20] ?? landmarks[16],
          crop,
          mirrored,
          aspect,
          chestZ,
          shoulderMidSx,
          shoulderSpanScreen,
          shoulderMidSy,
        )
      : buildArmTrack(
          landmarks[11],
          landmarks[13],
          landmarks[15],
          landmarks[19] ?? landmarks[15],
          crop,
          mirrored,
          aspect,
          chestZ,
          shoulderMidSx,
          shoulderSpanScreen,
          shoulderMidSy,
        );

  const nose = mapLandmarkToViewport(landmarks[0], crop, mirrored, aspect);
  const mouthL = mapLandmarkToViewport(landmarks[9] ?? landmarks[0], crop, mirrored, aspect);
  const mouthR = mapLandmarkToViewport(landmarks[10] ?? landmarks[0], crop, mirrored, aspect);
  const mouthCenter: ScreenJoint = {
    sx: (mouthL.sx + mouthR.sx) * 0.5,
    sy: (mouthL.sy + mouthR.sy) * 0.5,
    z: (mouthL.z + mouthR.z) * 0.5,
    visibility: Math.min(mouthL.visibility, mouthR.visibility),
    world: new THREE.Vector3().addVectors(mouthL.world, mouthR.world).multiplyScalar(0.5),
  };
  const leftEar = mapLandmarkToViewport(landmarks[7] ?? landmarks[0], crop, mirrored, aspect);
  const rightEar = mapLandmarkToViewport(landmarks[8] ?? landmarks[0], crop, mirrored, aspect);

  const headWidthWorld = Math.max(
    shoulderSpanWorld * 0.36,
    Math.hypot(rightEar.world.x - leftEar.world.x, rightEar.world.y - leftEar.world.y),
  );
  const headAnchorWorld = new THREE.Vector3()
    .addVectors(leftEar.world, rightEar.world)
    .multiplyScalar(0.5);
  headAnchorWorld.y += headWidthWorld * 0.22;

  const neckCutY = THREE.MathUtils.lerp(mouthCenter.sy, shoulderMidSy, 0.52);

  return {
    tracked: true,
    hasHips,
    confidence: shVis,
    timestampMs,
    mirrored,
    crop,
    shoulderMid,
    shoulderSpanWorld,
    shoulderSpanScreen,
    hipMid,
    hipSpanWorld,
    torsoLengthWorld,
    headAnchorWorld,
    headWidthWorld,
    torsoYaw,
    torsoPitch,
    torsoRoll,
    chestZ,
    screenLeftArm,
    screenRightArm,
    neckCutY,
    nose,
    mouthCenter,
    leftEar,
    rightEar,
    rawLandmarks: landmarks,
  };
}

export interface ArPoseRunnerCallbacks {
  onFrame: (pose: ArPoseFrame | null, mask: MPMask | null) => void;
  onStatusChange?: (status: 'loading' | 'ready' | 'error', message?: string) => void;
}

export class ArPoseTrackerService {
  private landmarker: PoseLandmarker | null = null;
  private disposed = false;
  private initPromise: Promise<PoseLandmarker | null> | null = null;
  private lastVideoTime = -1;

  async init(onStatus?: ArPoseRunnerCallbacks['onStatusChange']): Promise<boolean> {
    if (this.disposed) return false;
    if (this.landmarker) {
      onStatus?.('ready');
      return true;
    }
    if (this.initPromise) {
      const res = await this.initPromise;
      return Boolean(res);
    }

    onStatus?.('loading', 'Loading body pose & segmentation engine');
    this.initPromise = (async () => {
      let vision;
      try {
        vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_ROOT);
      } catch {
        vision = await FilesetResolver.forVisionTasks(CDN_WASM_ROOT);
      }

      const tryCreate = async (delegate: 'GPU' | 'CPU') =>
        PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate,
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
          outputSegmentationMasks: true,
        });

      let instance: PoseLandmarker | null = null;
      try {
        instance = await tryCreate('GPU');
      } catch {
        instance = await tryCreate('CPU');
      }

      if (this.disposed) {
        instance.close();
        return null;
      }
      this.landmarker = instance;
      onStatus?.('ready');
      return instance;
    })();

    try {
      const created = await this.initPromise;
      return Boolean(created);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not initialize live pose tracker.';
      onStatus?.('error', msg);
      return false;
    } finally {
      this.initPromise = null;
    }
  }

  processVideoFrame(params: {
    video: HTMLVideoElement;
    viewWidth: number;
    viewHeight: number;
    mirrored: boolean;
    onFrame: (pose: ArPoseFrame | null, mask: MPMask | null) => void;
  }): void {
    const landmarker = this.landmarker;
    if (!landmarker || this.disposed) return;

    const { video, viewWidth, viewHeight, mirrored, onFrame } = params;
    if (
      video.readyState < 2 ||
      video.videoWidth === 0 ||
      video.videoHeight === 0 ||
      viewWidth < 4 ||
      viewHeight < 4
    ) {
      return;
    }

    const vTime = video.currentTime;
    if (vTime === this.lastVideoTime) return;
    this.lastVideoTime = vTime;

    const nowMs = performance.now();
    try {
      landmarker.detectForVideo(video, nowMs, (result) => {
        const landmarks = result.landmarks?.[0];
        const worldLandmarks = result.worldLandmarks?.[0];
        const mask = result.segmentationMasks?.[0] ?? null;

        if (!landmarks) {
          onFrame(null, null);
          return;
        }

        const solved = solveArPoseFrame({
          landmarks,
          worldLandmarks,
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          viewWidth,
          viewHeight,
          mirrored,
          timestampMs: nowMs,
        });
        onFrame(solved, mask);
      });
    } catch {
      // Ignore occasional transient frame decode hiccup
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch {
        // ignore
      }
      this.landmarker = null;
    }
  }
}
