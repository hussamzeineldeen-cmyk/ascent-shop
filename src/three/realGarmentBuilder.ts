import * as THREE from 'three';
import type { RealGarmentState } from '../types/studio';
import { extractPreservedGarmentCutout } from '../lib/realGarmentComposer';
import { attachClothSwayShader, type ClothSwayUniforms } from './clothShader';
import type { BuiltGarment } from './garmentBuilder';

function buildCurvedShowcaseGeometry(
  width: number,
  height: number,
  zOffset: number,
  facingBack = false,
  curveDepth = 0.045,
): THREE.BufferGeometry {
  const segX = 28;
  const segY = 32;
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const nx = x / Math.max(0.01, width * 0.5);
    const arch = Math.cos(nx * Math.PI * 0.5) * curveDepth;
    pos.setZ(i, facingBack ? -zOffset - arch : zOffset + arch);
  }
  pos.needsUpdate = true;

  if (facingBack) {
    geo.rotateY(Math.PI);
  }
  geo.computeVertexNormals();
  return geo;
}

function createBackSpecCardCanvas(
  realGarment: RealGarmentState,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#12141B';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#2B3040';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, canvas.width - 64, canvas.height - 64);

  ctx.fillStyle = '#D4AF37';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('REAL PRODUCT SOURCE ARCHIVE', canvas.width * 0.5, 130);

  ctx.fillStyle = '#F5F5F0';
  ctx.font = '700 44px Outfit, sans-serif';
  ctx.fillText(
    realGarment.spec.title.slice(0, 28),
    canvas.width * 0.5,
    210,
  );

  ctx.fillStyle = '#9AA0B0';
  ctx.font = '500 24px Outfit, sans-serif';
  ctx.fillText(
    'No separate back photo uploaded — front source preserved untouched.',
    canvas.width * 0.5,
    275,
  );

  const lines = [
    ['CATEGORY', realGarment.spec.category.toUpperCase()],
    ['COLORWAY', realGarment.spec.colorNotes],
    ['FABRIC & SEAMS', realGarment.spec.fabricDetails],
    ['DETAILS', realGarment.spec.structuralDetails],
    ['GRAPHICS', realGarment.spec.graphicsSummary],
  ];

  let y = 390;
  ctx.textAlign = 'left';
  for (const [label, value] of lines) {
    ctx.fillStyle = '#D4AF37';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(label, 96, y);

    ctx.fillStyle = '#E5E7EB';
    ctx.font = '500 24px Outfit, sans-serif';
    ctx.fillText(String(value).slice(0, 56), 96, y + 36);
    y += 110;
  }

  return canvas;
}

/**
 * Mode C — True-Image 3D Showcase Builder:
 * Displays the user's exact uploaded Front & Back garment photos on a draped,
 * studio-lit double-sided 3D showcase surface without inventing a fake procedural garment.
 */
export function buildRealGarmentShowcaseModel(params: {
  realGarment: RealGarmentState;
  clothNormalMap: THREE.Texture;
  clothUniforms: ClothSwayUniforms;
  maxAnisotropy: number;
  onTextureUpdated: () => void;
}): BuiltGarment {
  const {
    realGarment,
    clothNormalMap,
    clothUniforms,
    maxAnisotropy,
    onTextureUpdated,
  } = params;

  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const torsoRigPivot = new THREE.Group();
  group.add(bodyPivot);
  group.add(torsoRigPivot);

  const disposables: Array<{ dispose: () => void }> = [];
  let disposed = false;

  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = 512;
  frontCanvas.height = 640;
  const frontTex = new THREE.CanvasTexture(frontCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.anisotropy = Math.min(8, maxAnisotropy);
  disposables.push(frontTex);

  const backCanvas = createBackSpecCardCanvas(realGarment);
  const backTex = new THREE.CanvasTexture(backCanvas);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = Math.min(8, maxAnisotropy);
  disposables.push(backTex);

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: frontTex,
    normalMap: clothNormalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughness: 0.78,
    metalness: 0.01,
    sheen: 0.35,
    sheenRoughness: 0.8,
    transparent: !realGarment.keepBackground,
    alphaTest: realGarment.keepBackground ? 0 : 0.14,
    side: THREE.FrontSide,
  });
  attachClothSwayShader(frontMat, clothUniforms);
  disposables.push(frontMat);

  const backMat = new THREE.MeshPhysicalMaterial({
    map: backTex,
    normalMap: clothNormalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughness: 0.82,
    metalness: 0.01,
    sheen: 0.32,
    sheenRoughness: 0.82,
    transparent: Boolean(realGarment.backImageDataUrl && !realGarment.keepBackground),
    alphaTest:
      realGarment.backImageDataUrl && !realGarment.keepBackground ? 0.14 : 0,
    side: THREE.FrontSide,
  });
  attachClothSwayShader(backMat, clothUniforms);
  disposables.push(backMat);

  // Subtle dark cloth backing core visible only at oblique grazing angles when framed
  const edgeMat = new THREE.MeshStandardMaterial({
    color: realGarment.keepBackground ? 0x1b1e28 : 0x0b0c10,
    roughness: 0.9,
    metalness: 0.04,
    transparent: !realGarment.keepBackground,
    opacity: realGarment.keepBackground ? 0.95 : 0.0,
    side: THREE.DoubleSide,
  });
  disposables.push(edgeMat);

  const showcaseHolder = new THREE.Group();
  torsoRigPivot.add(showcaseHolder);

  const defaultW = 1.48;
  const defaultH = 1.72;
  const initialFrontGeo = buildCurvedShowcaseGeometry(
    defaultW,
    defaultH,
    0.012,
    false,
    realGarment.keepBackground ? 0.018 : 0.048,
  );
  const initialBackGeo = buildCurvedShowcaseGeometry(
    defaultW,
    defaultH,
    0.012,
    true,
    realGarment.keepBackground ? 0.018 : 0.048,
  );
  disposables.push(initialFrontGeo, initialBackGeo);

  const frontMesh = new THREE.Mesh(initialFrontGeo, frontMat);
  frontMesh.castShadow = true;
  frontMesh.receiveShadow = true;
  showcaseHolder.add(frontMesh);

  const backMesh = new THREE.Mesh(initialBackGeo, backMat);
  backMesh.castShadow = true;
  backMesh.receiveShadow = true;
  showcaseHolder.add(backMesh);

  // Hydrate front uploaded garment pixels preserving exact proportions
  void extractPreservedGarmentCutout(realGarment.frontImageDataUrl, {
    keepBackground: realGarment.keepBackground,
    backgroundStyle: realGarment.spec.backgroundStyle,
    foregroundBox: realGarment.spec.foregroundBox,
    edgeTolerance: realGarment.edgeTolerance,
  })
    .then((cutout) => {
      if (disposed) return;

      const aspect = cutout.cropW / Math.max(1, cutout.cropH);
      const maxH = 1.78;
      const maxW = 1.68;
      let panelW = maxH * aspect;
      let panelH = maxH;
      if (panelW > maxW) {
        panelW = maxW;
        panelH = maxW / Math.max(0.25, aspect);
      }

      const nextFrontGeo = buildCurvedShowcaseGeometry(
        panelW,
        panelH,
        0.012,
        false,
        realGarment.keepBackground ? 0.016 : 0.046,
      );
      const nextBackGeo = buildCurvedShowcaseGeometry(
        panelW,
        panelH,
        0.012,
        true,
        realGarment.keepBackground ? 0.016 : 0.046,
      );

      frontMesh.geometry.dispose();
      backMesh.geometry.dispose();
      frontMesh.geometry = nextFrontGeo;
      backMesh.geometry = nextBackGeo;
      disposables.push(nextFrontGeo, nextBackGeo);

      const fTex = new THREE.CanvasTexture(cutout.canvas);
      fTex.colorSpace = THREE.SRGBColorSpace;
      fTex.anisotropy = Math.min(8, maxAnisotropy);
      fTex.needsUpdate = true;
      disposables.push(fTex);

      frontMat.map = fTex;
      frontMat.transparent = cutout.hasCutoutAlpha;
      frontMat.alphaTest = cutout.hasCutoutAlpha ? 0.14 : 0;
      frontMat.needsUpdate = true;

      if (!realGarment.backImageDataUrl) {
        // Mirror exact cutout silhouette onto reverse side when no back image was provided
        const mirCanvas = document.createElement('canvas');
        mirCanvas.width = cutout.cropW;
        mirCanvas.height = cutout.cropH;
        const mCtx = mirCanvas.getContext('2d');
        if (mCtx) {
          // Draw original mask silhouette softly darkened + specification card header
          mCtx.save();
          mCtx.translate(mirCanvas.width, 0);
          mCtx.scale(-1, 1);
          mCtx.drawImage(cutout.canvas, 0, 0);
          mCtx.globalCompositeOperation = 'source-atop';
          mCtx.fillStyle = 'rgba(16, 18, 26, 0.88)';
          mCtx.fillRect(0, 0, mirCanvas.width, mirCanvas.height);
          mCtx.restore();

          mCtx.fillStyle = '#D4AF37';
          mCtx.font = `600 ${Math.max(18, Math.round(mirCanvas.width * 0.03))}px "JetBrains Mono", monospace`;
          mCtx.textAlign = 'center';
          mCtx.fillText(
            'BACK VIEW · FRONT SOURCE ARCHIVED',
            mirCanvas.width * 0.5,
            mirCanvas.height * 0.44,
          );
          mCtx.fillStyle = '#F5F5F0';
          mCtx.font = `700 ${Math.max(22, Math.round(mirCanvas.width * 0.042))}px Outfit, sans-serif`;
          mCtx.fillText(
            realGarment.spec.title.slice(0, 26),
            mirCanvas.width * 0.5,
            mirCanvas.height * 0.52,
          );
        }
        const mTex = new THREE.CanvasTexture(mirCanvas);
        mTex.colorSpace = THREE.SRGBColorSpace;
        mTex.anisotropy = Math.min(8, maxAnisotropy);
        mTex.needsUpdate = true;
        disposables.push(mTex);
        backMat.map = mTex;
        backMat.transparent = cutout.hasCutoutAlpha;
        backMat.alphaTest = cutout.hasCutoutAlpha ? 0.14 : 0;
        backMat.needsUpdate = true;
      }

      onTextureUpdated();
    })
    .catch(() => {
      // keep fallback card on error
    });

  if (realGarment.backImageDataUrl) {
    void extractPreservedGarmentCutout(realGarment.backImageDataUrl, {
      keepBackground: realGarment.keepBackground,
      backgroundStyle: realGarment.spec.backgroundStyle,
      foregroundBox: realGarment.spec.foregroundBox,
      edgeTolerance: realGarment.edgeTolerance,
    })
      .then((backCutout) => {
        if (disposed) return;
        const bTex = new THREE.CanvasTexture(backCutout.canvas);
        bTex.colorSpace = THREE.SRGBColorSpace;
        bTex.anisotropy = Math.min(8, maxAnisotropy);
        bTex.needsUpdate = true;
        disposables.push(bTex);

        backMat.map = bTex;
        backMat.transparent = backCutout.hasCutoutAlpha;
        backMat.alphaTest = backCutout.hasCutoutAlpha ? 0.14 : 0;
        backMat.needsUpdate = true;
        onTextureUpdated();
      })
      .catch(() => {
        // ignore
      });
  }

  return {
    group,
    bodyPivot,
    torsoRigPivot,
    frontPrintMeshes: [],
    backPrintMeshes: [],
    leftSleevePrintMeshes: [],
    rightSleevePrintMeshes: [],
    dispose: () => {
      disposed = true;
      disposables.forEach((d) => d.dispose());
    },
  };
}
