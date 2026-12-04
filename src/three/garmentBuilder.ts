import * as THREE from 'three';
import {
  SIZE_SPECS,
  type BodyScanProportions,
  type DesignSide,
  type GarmentColor,
  type GarmentSize,
  type GarmentType,
} from '../types/studio';
import { getPhoneCaseModel } from '../data/phoneCatalog';
import {
  createInnerLiningTexture,
  createVarsityRibTexture,
  TRIM_HEX,
} from './fabricTextures';
import { attachClothSwayShader, type ClothSwayUniforms } from './clothShader';

export interface BuiltGarment {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  torsoRigPivot?: THREE.Group;
  leftSleevePivot?: THREE.Group;
  rightSleevePivot?: THREE.Group;
  leftLegPivot?: THREE.Group;
  rightLegPivot?: THREE.Group;
  setBodyInside?: (inside: boolean) => void;
  frontPrintMeshes: THREE.Mesh[];
  backPrintMeshes: THREE.Mesh[];
  leftSleevePrintMeshes: THREE.Mesh[];
  rightSleevePrintMeshes: THREE.Mesh[];
  lighterLidPivot?: THREE.Group;
  lighterFlameMesh?: THREE.Mesh;
  dispose: () => void;
}

interface LoftProfile {
  y: number;
  rx: number;
  rz: number;
  zOffset?: number;
  foldAmp?: number;
  frontNeckDip?: number;
  backNeckRise?: number;
  shoulderDrop?: number;
  hemCurve?: number;
}

function createNeckLabelTexture(clothColor: GarmentColor): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = clothColor === 'black' ? '#1E2028' : '#ECECE6';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = clothColor === 'black' ? '#3B3F4C' : '#C5C5BC';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 240, 112);

    ctx.fillStyle = clothColor === 'black' ? '#F5F5F0' : '#141518';
    ctx.font = '700 34px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ASCENT', 128, 54);

    ctx.fillStyle = '#D4AF37';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText('ATELIER STUDIO', 128, 92);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFrontBackLoftPair(
  profiles: LoftProfile[],
  uvBounds: { halfW: number; yMin: number; yMax: number },
  frontMat: THREE.Material,
  backMat: THREE.Material,
  radialSegmentsPerSide = 44,
  pleatFrequency = 5,
  backDepthScale = 0.9,
): { frontMesh: THREE.Mesh; backMesh: THREE.Mesh } {
  const buildHalf = (isFront: boolean): THREE.BufferGeometry => {
    const rows = profiles.length;
    const cols = radialSegmentsPerSide + 1;
    const positions = new Float32Array(rows * cols * 3);
    const uvs = new Float32Array(rows * cols * 2);
    const indices: number[] = [];

    for (let r = 0; r < rows; r++) {
      const prof = profiles[r];
      const fold = prof.foldAmp ?? 0;
      const zOff = prof.zOffset ?? 0;
      const frontDip = prof.frontNeckDip ?? 0;
      const backRise = prof.backNeckRise ?? 0;
      const shoulderDrop = prof.shoulderDrop ?? 0;
      const hemCurve = prof.hemCurve ?? 0;

      for (let c = 0; c < cols; c++) {
        const t = c / radialSegmentsPerSide;
        const angle = isFront
          ? -Math.PI * 0.5 + t * Math.PI
          : Math.PI * 0.5 + t * Math.PI;

        const sinA = Math.sin(angle);
        const cosA = Math.cos(angle);
        const centerFactor = Math.max(0, Math.abs(cosA));
        const sideFactor = Math.abs(sinA);

        const ripple =
          fold *
          (Math.sin(angle * pleatFrequency + r * 0.35) * 0.62 +
            Math.cos(angle * (pleatFrequency + 3) - r * 0.2) * 0.38) *
          (0.3 + 0.7 * centerFactor);

        const depthScale = isFront ? 1.0 : backDepthScale;
        const x = sinA * (prof.rx + ripple);
        const z = cosA * (prof.rz * depthScale + ripple) + zOff;

        let yOffset = 0;
        if (isFront && frontDip > 0) {
          yOffset -= frontDip * Math.pow(centerFactor, 1.55);
        }
        if (!isFront && backRise > 0) {
          yOffset += backRise * Math.pow(centerFactor, 1.4);
        }
        if (shoulderDrop > 0) {
          yOffset -= shoulderDrop * Math.pow(sideFactor, 1.8);
        }
        if (hemCurve !== 0) {
          yOffset += hemCurve * (1 - Math.pow(centerFactor, 1.6));
        }

        const y = prof.y + yOffset;

        const vIdx = r * cols + c;
        positions[vIdx * 3] = x;
        positions[vIdx * 3 + 1] = y;
        positions[vIdx * 3 + 2] = z;

        const u = isFront
          ? x / (2 * uvBounds.halfW) + 0.5
          : -x / (2 * uvBounds.halfW) + 0.5;
        const v = (y - uvBounds.yMin) / (uvBounds.yMax - uvBounds.yMin);
        uvs[vIdx * 2] = THREE.MathUtils.clamp(u, 0.01, 0.99);
        uvs[vIdx * 2 + 1] = THREE.MathUtils.clamp(v, 0.01, 0.99);
      }
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, b, d);
        indices.push(b, e, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const frontMesh = new THREE.Mesh(buildHalf(true), frontMat);
  frontMesh.userData.printableSide = 'front' satisfies DesignSide;
  frontMesh.castShadow = true;
  frontMesh.receiveShadow = true;

  const backMesh = new THREE.Mesh(buildHalf(false), backMat);
  backMesh.userData.printableSide = 'back' satisfies DesignSide;
  backMesh.castShadow = true;
  backMesh.receiveShadow = true;

  return { frontMesh, backMesh };
}

function createSculptedTube(
  curvePoints: THREE.Vector3[],
  radii: { startRx: number; startRz: number; endRx: number; endRz: number },
  material: THREE.Material,
  tubularSegments = 20,
  radialSegments = 26,
  creaseAmp = 0.008,
  sleeveOutwardSide?: -1 | 1,
): {
  mesh: THREE.Mesh;
  endFrame: {
    pos: THREE.Vector3;
    tangent: THREE.Vector3;
    normal: THREE.Vector3;
    binormal: THREE.Vector3;
  };
} {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const rows = tubularSegments + 1;
  const cols = radialSegments + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vPos = new THREE.Vector3();
  const radialOffset = new THREE.Vector3();

  for (let r = 0; r < rows; r++) {
    const t = r / tubularSegments;
    curve.getPointAt(t, P);
    N.copy(frames.normals[r]);
    B.copy(frames.binormals[r]);

    const rx = THREE.MathUtils.lerp(radii.startRx, radii.endRx, t);
    const rz = THREE.MathUtils.lerp(radii.startRz, radii.endRz, t);

    for (let c = 0; c < cols; c++) {
      const a = (c / radialSegments) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const crease =
        Math.sin(t * Math.PI * 3.2) * Math.cos(a * 4) * creaseAmp * (0.35 + 0.65 * t);

      vPos
        .copy(P)
        .addScaledVector(N, cosA * (rx + crease))
        .addScaledVector(B, sinA * (rz + crease));

      const idx = r * cols + c;
      positions[idx * 3] = vPos.x;
      positions[idx * 3 + 1] = vPos.y;
      positions[idx * 3 + 2] = vPos.z;

      if (sleeveOutwardSide !== undefined) {
        // Align outer sleeve surface directly to planar canvas u=0.5, v=0.5..0.95 upright
        radialOffset.subVectors(vPos, P);
        const angleOut = Math.atan2(
          sleeveOutwardSide * radialOffset.z,
          sleeveOutwardSide * radialOffset.x,
        );
        // For outer hemisphere |angleOut| < PI/2, map linearly onto u = 0.05..0.95
        const rawU = 0.5 - (angleOut / (Math.PI * 0.65)) * 0.48;
        uvs[idx * 2] = THREE.MathUtils.clamp(rawU, 0.02, 0.98);
        uvs[idx * 2 + 1] = THREE.MathUtils.clamp(1 - t, 0.04, 0.96);
      } else {
        uvs[idx * 2] = c / radialSegments;
        uvs[idx * 2 + 1] = t;
      }
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const endPos = curve.getPointAt(1);
  const endTangent = curve.getTangentAt(1).normalize();
  return {
    mesh,
    endFrame: {
      pos: endPos,
      tangent: endTangent,
      normal: frames.normals[tubularSegments].clone(),
      binormal: frames.binormals[tubularSegments].clone(),
    },
  };
}

type TorsoGarmentType =
  | 'tshirt'
  | 'polo'
  | 'longsleeve'
  | 'shirt'
  | 'sweatshirt'
  | 'hoodie'
  | 'zip_hoodie'
  | 'jacket'
  | 'varsity_jacket'
  | 'puffer_jacket'
  | 'sweater'
  | 'fleece'
  | 'overcoat';

function getTopTorsoProfiles(
  garment: TorsoGarmentType,
  bodyScan?: BodyScanProportions | null,
): LoftProfile[] {
  const shR = bodyScan ? THREE.MathUtils.clamp(bodyScan.shoulderWidthRatio, 0.86, 1.18) : 1.0;
  const chR = bodyScan ? THREE.MathUtils.clamp(bodyScan.chestDepthRatio, 0.86, 1.2) : 1.0;
  const waR = bodyScan ? THREE.MathUtils.clamp(bodyScan.waistRatio, 0.82, 1.18) : 1.0;
  const lenR = bodyScan ? THREE.MathUtils.clamp(bodyScan.torsoLengthRatio, 0.9, 1.12) : 1.0;
  const neckR = bodyScan ? THREE.MathUtils.clamp(bodyScan.neckThicknessRatio, 0.88, 1.18) : 1.0;
  const yScale = 0.5 + lenR * 0.5;
  const chestW = shR * 0.55 + chR * 0.45;
  const midW = waR * 0.55 + chestW * 0.45;

  const scaleProfiles = (list: LoftProfile[]): LoftProfile[] =>
    list.map((p) => {
      if (p.y <= -0.45) {
        return { ...p, y: p.y * yScale, rx: p.rx * waR, rz: p.rz * (0.45 + waR * 0.55) };
      }
      if (p.y <= 0.05) {
        return { ...p, y: p.y * yScale, rx: p.rx * midW, rz: p.rz * (0.45 + chR * 0.55) };
      }
      if (p.y <= 0.56) {
        return { ...p, y: p.y * yScale, rx: p.rx * shR, rz: p.rz * chR };
      }
      if (p.y <= 0.7) {
        return { ...p, y: p.y * yScale, rx: p.rx * (0.4 + shR * 0.6), rz: p.rz * (0.5 + chR * 0.5) };
      }
      return { ...p, y: p.y * yScale, rx: p.rx * neckR, rz: p.rz * neckR };
    });

  if (garment === 'shirt') {
    // Crisp tailored dress shirt silhouette with subtle waist suppression, broad shoulders & curved shirt-tail hem
    return scaleProfiles([
      { y: -0.92, rx: 0.565, rz: 0.275, foldAmp: 0.014, hemCurve: 0.042 },
      { y: -0.72, rx: 0.54, rz: 0.265, foldAmp: 0.012 },
      { y: -0.46, rx: 0.515, rz: 0.255, foldAmp: 0.009 },
      { y: -0.18, rx: 0.535, rz: 0.265, zOffset: 0.006, foldAmp: 0.006 },
      { y: 0.08, rx: 0.565, rz: 0.285, zOffset: 0.012, foldAmp: 0.004 },
      { y: 0.32, rx: 0.585, rz: 0.285, zOffset: 0.014, foldAmp: 0.003 },
      { y: 0.52, rx: 0.575, rz: 0.245, foldAmp: 0.002, shoulderDrop: 0.038 },
      {
        y: 0.67,
        rx: 0.455,
        rz: 0.198,
        foldAmp: 0.001,
        frontNeckDip: 0.068,
        backNeckRise: 0.018,
        shoulderDrop: 0.048,
      },
      {
        y: 0.77,
        rx: 0.215,
        rz: 0.158,
        foldAmp: 0,
        frontNeckDip: 0.135,
        backNeckRise: 0.036,
        shoulderDrop: 0.022,
      },
    ]);
  }

  if (garment === 'polo') {
    // Structured athletic piqué polo with clean chest contour & straight split hem
    return scaleProfiles([
      { y: -0.89, rx: 0.555, rz: 0.27, foldAmp: 0.015, hemCurve: 0.01 },
      { y: -0.68, rx: 0.54, rz: 0.265, foldAmp: 0.012 },
      { y: -0.44, rx: 0.525, rz: 0.258, foldAmp: 0.009 },
      { y: -0.18, rx: 0.545, rz: 0.27, zOffset: 0.006, foldAmp: 0.006 },
      { y: 0.08, rx: 0.575, rz: 0.286, zOffset: 0.012, foldAmp: 0.004 },
      { y: 0.32, rx: 0.59, rz: 0.285, zOffset: 0.014, foldAmp: 0.003 },
      { y: 0.52, rx: 0.575, rz: 0.245, foldAmp: 0.002, shoulderDrop: 0.04 },
      {
        y: 0.67,
        rx: 0.458,
        rz: 0.198,
        foldAmp: 0.001,
        frontNeckDip: 0.078,
        backNeckRise: 0.018,
        shoulderDrop: 0.048,
      },
      {
        y: 0.77,
        rx: 0.215,
        rz: 0.158,
        foldAmp: 0,
        frontNeckDip: 0.145,
        backNeckRise: 0.034,
        shoulderDrop: 0.022,
      },
    ]);
  }

  const isHeavyOuter =
    garment === 'hoodie' ||
    garment === 'zip_hoodie' ||
    garment === 'sweatshirt' ||
    garment === 'jacket' ||
    garment === 'varsity_jacket' ||
    garment === 'puffer_jacket' ||
    garment === 'fleece' ||
    garment === 'overcoat';
  const isBoxy =
    garment === 'tshirt' ||
    isHeavyOuter ||
    garment === 'sweater';
  const widthMul =
    garment === 'puffer_jacket'
      ? 1.16
      : garment === 'overcoat'
        ? 1.13
        : garment === 'varsity_jacket'
          ? 1.12
          : garment === 'jacket'
            ? 1.11
            : garment === 'hoodie' || garment === 'zip_hoodie' || garment === 'fleece'
              ? 1.1
              : garment === 'sweatshirt'
                ? 1.08
                : garment === 'sweater'
                  ? 1.06
                  : garment === 'tshirt'
                    ? 1.05
                    : 1.0;
  const depthMul =
    garment === 'puffer_jacket'
      ? 1.24
      : garment === 'jacket' ||
          garment === 'varsity_jacket' ||
          garment === 'hoodie' ||
          garment === 'zip_hoodie' ||
          garment === 'overcoat'
        ? 1.14
        : garment === 'sweatshirt'
          ? 1.11
          : garment === 'fleece' || garment === 'sweater'
            ? 1.09
            : 1.0;
  const hemCurve = isBoxy ? 0.01 : 0.015;

  if (garment === 'overcoat') {
    return scaleProfiles([
      { y: -1.34, rx: 0.63 * widthMul, rz: 0.31 * depthMul, foldAmp: 0.024, hemCurve: 0.01 },
      { y: -1.08, rx: 0.60 * widthMul, rz: 0.29 * depthMul, foldAmp: 0.02 },
      { y: -0.78, rx: 0.57 * widthMul, rz: 0.28 * depthMul, foldAmp: 0.016 },
      { y: -0.45, rx: 0.55 * widthMul, rz: 0.27 * depthMul, foldAmp: 0.011 },
      { y: -0.15, rx: 0.56 * widthMul, rz: 0.27 * depthMul, zOffset: 0.008, foldAmp: 0.008 },
      { y: 0.12, rx: 0.59 * widthMul, rz: 0.29 * depthMul, zOffset: 0.012, foldAmp: 0.005 },
      { y: 0.36, rx: 0.62 * widthMul, rz: 0.29 * depthMul, zOffset: 0.014, foldAmp: 0.003 },
      { y: 0.54, rx: 0.60 * widthMul, rz: 0.25 * depthMul, foldAmp: 0.002, shoulderDrop: 0.04 },
      {
        y: 0.68,
        rx: 0.48 * widthMul,
        rz: 0.21 * depthMul,
        foldAmp: 0.001,
        frontNeckDip: 0.072,
        backNeckRise: 0.02,
        shoulderDrop: 0.052,
      },
      {
        y: 0.78,
        rx: 0.23,
        rz: 0.165,
        foldAmp: 0,
        frontNeckDip: 0.095,
        backNeckRise: 0.038,
        shoulderDrop: 0.024,
      },
    ]);
  }

  return scaleProfiles([
    { y: -0.92, rx: 0.56 * widthMul, rz: 0.28 * depthMul, foldAmp: 0.02, hemCurve },
    { y: -0.74, rx: 0.55 * widthMul, rz: 0.27 * depthMul, foldAmp: 0.017 },
    { y: -0.50, rx: 0.54 * widthMul, rz: 0.26 * depthMul, foldAmp: 0.013 },
    { y: -0.24, rx: 0.55 * widthMul, rz: 0.27 * depthMul, zOffset: 0.006, foldAmp: 0.009 },
    { y: 0.04, rx: 0.58 * widthMul, rz: 0.29 * depthMul, zOffset: 0.012, foldAmp: 0.006 },
    { y: 0.30, rx: 0.61 * widthMul, rz: 0.29 * depthMul, zOffset: 0.014, foldAmp: 0.004 },
    { y: 0.52, rx: 0.595 * widthMul, rz: 0.25 * depthMul, foldAmp: 0.002, shoulderDrop: 0.042 },
    {
      y: 0.67,
      rx: 0.47 * widthMul,
      rz: 0.20 * depthMul,
      foldAmp: 0.001,
      frontNeckDip: 0.062,
      backNeckRise: 0.016,
      shoulderDrop: 0.056,
    },
    {
      y: 0.77,
      rx: 0.225,
      rz: 0.16,
      foldAmp: 0,
      frontNeckDip:
        garment === 'jacket' ||
        garment === 'varsity_jacket' ||
        garment === 'puffer_jacket' ||
        garment === 'fleece'
          ? 0.075
          : 0.125,
      backNeckRise: 0.034,
      shoulderDrop: 0.025,
    },
  ]);
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Generates an outward-wound curved decal shell hugging a LatheGeometry vessel's
 * exact outer wall contour with uniform normal clearance so artwork never clips inside.
 */
function createCurvedLatheDecalGeometry(
  wallProfile: Array<{ r: number; y: number }>,
  yMin: number,
  yMax: number,
  radialOffset = 0.015,
  phiStart = -Math.PI * 0.4,
  phiLength = Math.PI * 0.8,
  radialSegs = 38,
  heightSegs = 24,
): THREE.BufferGeometry {
  const rows = heightSegs + 1;
  const cols = radialSegs + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  const sampleProfileAtY = (targetY: number): { r: number; y: number } => {
    let segIdx = 0;
    for (let k = 0; k < wallProfile.length - 1; k++) {
      if (targetY <= wallProfile[k + 1].y || k === wallProfile.length - 2) {
        segIdx = k;
        break;
      }
    }
    const p0 = wallProfile[segIdx];
    const p1 = wallProfile[segIdx + 1];
    const spanY = p1.y - p0.y;
    const t = spanY !== 0 ? THREE.MathUtils.clamp((targetY - p0.y) / spanY, 0, 1) : 0;
    const baseR = THREE.MathUtils.lerp(p0.r, p1.r, t);
    const dr = p1.r - p0.r;
    const dy = p1.y - p0.y;
    const segLen = Math.hypot(dr, dy) || 1;
    const outNr = dy / segLen;
    const outNy = -dr / segLen;
    return {
      r: baseR + outNr * radialOffset,
      y: targetY + outNy * radialOffset,
    };
  };

  for (let row = 0; row < rows; row++) {
    const v = row / heightSegs;
    const targetY = THREE.MathUtils.lerp(yMin, yMax, v);
    const { r: radius, y: yPos } = sampleProfileAtY(targetY);

    for (let col = 0; col < cols; col++) {
      const u = col / radialSegs;
      const theta = phiStart + u * phiLength;
      const x = radius * Math.sin(theta);
      const z = radius * Math.cos(theta);

      const idx = row * cols + col;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = yPos;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < cols - 1; col++) {
      const a = row * cols + col;
      const b = a + 1;
      const d = (row + 1) * cols + col;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildGarmentModel(
  garment: GarmentType,
  color: GarmentColor,
  size: GarmentSize,
  frontMaterial: THREE.MeshPhysicalMaterial,
  backMaterial: THREE.MeshPhysicalMaterial,
  cottonNormalMap: THREE.Texture,
  leatherNormalMap: THREE.Texture,
  clothUniforms?: ClothSwayUniforms,
  extraAssets?: {
    leftSleeveMat?: THREE.MeshPhysicalMaterial;
    rightSleeveMat?: THREE.MeshPhysicalMaterial;
    fleeceNormalMap?: THREE.Texture;
    poplinNormalMap?: THREE.Texture;
    ripstopNormalMap?: THREE.Texture;
    woolNormalMap?: THREE.Texture;
    ribNormalMap?: THREE.Texture;
    denimNormalMap?: THREE.Texture;
    piqueNormalMap?: THREE.Texture;
    metalNormalMap?: THREE.Texture;
    ceramicNormalMap?: THREE.Texture;
    lighterColorHex?: string;
    fabricToneHex?: string;
    phoneModelId?: string;
    isSoftwareGl?: boolean;
    hasHumanBody?: boolean;
    bodyScan?: BodyScanProportions | null;
  },
): BuiltGarment {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);
  const torsoRigPivot = new THREE.Group();
  bodyPivot.add(torsoRigPivot);

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];
  const texturesToDispose: THREE.Texture[] = [];
  const interiorShadowCaps: THREE.Mesh[] = [];

  const isPoplin = garment === 'shirt';
  const isPique = garment === 'polo';
  const isDenim = garment === 'jeans';
  const isCargoTwill = garment === 'cargo_pants';
  const isPolyDrape = garment === 'dress' || garment === 'skirt';
  const isShellCoat = garment === 'jacket' || garment === 'puffer_jacket';
  const isMeltonWool =
    garment === 'overcoat' || garment === 'scarf' || garment === 'varsity_jacket';
  const isHeavyKnit =
    garment === 'hoodie' ||
    garment === 'zip_hoodie' ||
    garment === 'sweatshirt' ||
    garment === 'pant' ||
    garment === 'shorts' ||
    garment === 'joggers' ||
    garment === 'sweatpants' ||
    garment === 'sweater' ||
    garment === 'fleece' ||
    garment === 'beanie';

  const bodyTrimNormal =
    isDenim && extraAssets?.denimNormalMap
      ? extraAssets.denimNormalMap
      : isPique && extraAssets?.piqueNormalMap
        ? extraAssets.piqueNormalMap
        : isPoplin && extraAssets?.poplinNormalMap
          ? extraAssets.poplinNormalMap
          : (isShellCoat || isCargoTwill) && extraAssets?.ripstopNormalMap
            ? extraAssets.ripstopNormalMap
            : isMeltonWool && extraAssets?.woolNormalMap
              ? extraAssets.woolNormalMap
              : isHeavyKnit && extraAssets?.fleeceNormalMap
                ? extraAssets.fleeceNormalMap
                : cottonNormalMap;
  const ribNormal = extraAssets?.ribNormalMap ?? cottonNormalMap;

  const baseToneHex =
    extraAssets?.fabricToneHex ||
    (isDenim ? (color === 'black' ? '#1E2D45' : '#A9BDD8') : TRIM_HEX[color]);
  const toneColor = new THREE.Color(baseToneHex);
  const toneHsl = { h: 0, s: 0, l: 0 };
  toneColor.getHSL(toneHsl);
  const isDarkTone = toneHsl.l < 0.45;

  const stitchColor = isDenim
    ? new THREE.Color(isDarkTone ? '#C58B42' : '#7A5428')
    : toneColor
        .clone()
        .offsetHSL(0, 0, isDarkTone ? 0.11 : -0.12);
  const ribColor = toneColor
    .clone()
    .offsetHSL(0, 0, isDarkTone ? 0.045 : -0.06);

  const bodyTrimMat = new THREE.MeshPhysicalMaterial({
    color: toneColor.clone(),
    roughness: isShellCoat
      ? 0.46
      : isPolyDrape
        ? 0.68
        : isPoplin
          ? 0.78
          : isPique
            ? 0.84
            : isDenim || isCargoTwill
              ? 0.88
              : isMeltonWool
                ? 0.94
                : isHeavyKnit
                  ? 0.92
                  : 0.88,
    metalness: isShellCoat ? 0.04 : 0.0,
    sheen: isShellCoat
      ? 0.34
      : isMeltonWool
        ? 0.86
        : isHeavyKnit
          ? 0.8
          : isPolyDrape
            ? 0.68
            : isPique
              ? 0.56
              : isPoplin
                ? 0.44
                : isDenim || isCargoTwill
                  ? 0.38
                  : 0.62,
    sheenRoughness:
      isHeavyKnit || isMeltonWool
        ? 0.85
        : isPolyDrape
          ? 0.56
          : isPoplin
            ? 0.65
            : 0.75,
    sheenColor: new THREE.Color(isDarkTone ? '#8E95A8' : '#FFFFFF'),
    clearcoat: isShellCoat ? 0.14 : 0,
    clearcoatRoughness: 0.45,
    normalMap: bodyTrimNormal,
    normalScale: new THREE.Vector2(
      isHeavyKnit || isMeltonWool
        ? 0.72
        : isDenim || isCargoTwill
          ? 0.68
          : isPique
            ? 0.64
            : isPoplin || isPolyDrape
              ? 0.50
              : 0.58,
      isHeavyKnit || isMeltonWool
        ? 0.72
        : isDenim || isCargoTwill
          ? 0.68
          : isPique
            ? 0.64
            : isPoplin || isPolyDrape
              ? 0.50
              : 0.58,
    ),
    side: THREE.DoubleSide,
  });
  if (clothUniforms) attachClothSwayShader(bodyTrimMat, clothUniforms);
  materialsToDispose.push(bodyTrimMat);

  const seamPipingMat = new THREE.MeshStandardMaterial({
    color: stitchColor,
    roughness: 0.78,
    metalness: 0.02,
    normalMap: bodyTrimNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });
  if (clothUniforms) attachClothSwayShader(seamPipingMat, clothUniforms);
  materialsToDispose.push(seamPipingMat);

  const varsitySleeveHex = isDarkTone ? '#ECE9DF' : '#181B22';
  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(
      garment === 'varsity_jacket'
        ? varsitySleeveHex
        : garment === 'purse' && extraAssets?.fabricToneHex
          ? baseToneHex
          : color === 'black'
            ? '#16171B'
            : '#EAEAE2',
    ),
    roughness: 0.44,
    metalness: 0.03,
    clearcoat: 0.22,
    clearcoatRoughness: 0.38,
    normalMap: leatherNormalMap,
    normalScale: new THREE.Vector2(0.62, 0.62),
    side: THREE.DoubleSide,
  });
  if (clothUniforms) attachClothSwayShader(leatherMat, clothUniforms);
  materialsToDispose.push(leatherMat);

  const innerLiningTex = createInnerLiningTexture(color);
  texturesToDispose.push(innerLiningTex);
  const innerLiningMat = new THREE.MeshStandardMaterial({
    map: innerLiningTex,
    color: new THREE.Color('#FFFFFF'),
    roughness: 0.98,
    metalness: 0.0,
    normalMap: cottonNormalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    side: THREE.DoubleSide,
  });
  if (clothUniforms) attachClothSwayShader(innerLiningMat, clothUniforms);
  materialsToDispose.push(innerLiningMat);

  const deepShadowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(isDarkTone ? '#040507' : '#85857B'),
    side: THREE.DoubleSide,
  });
  materialsToDispose.push(deepShadowMat);

  const varsityStripeTex =
    garment === 'varsity_jacket'
      ? createVarsityRibTexture(baseToneHex, isDarkTone ? '#F2EFE6' : '#15171D')
      : null;
  if (varsityStripeTex) texturesToDispose.push(varsityStripeTex);

  const contrastRibMat = new THREE.MeshPhysicalMaterial({
    map: varsityStripeTex ?? undefined,
    color: varsityStripeTex ? new THREE.Color('#FFFFFF') : ribColor,
    roughness: 0.9,
    metalness: 0.0,
    sheen: 0.74,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(isDarkTone ? '#82899A' : '#FFFFFF'),
    normalMap: ribNormal,
    normalScale: new THREE.Vector2(0.92, 0.92),
    side: THREE.DoubleSide,
  });
  if (clothUniforms) attachClothSwayShader(contrastRibMat, clothUniforms);
  materialsToDispose.push(contrastRibMat);

  const metalHardwareMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(
      isDenim ? '#C5834B' : isDarkTone ? '#E2C07D' : '#9AA0AC',
    ),
    roughness: 0.18,
    metalness: 0.94,
    normalMap: extraAssets?.metalNormalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
  });
  materialsToDispose.push(metalHardwareMat);

  const brushedHex =
    garment === 'lighter' && extraAssets?.lighterColorHex
      ? extraAssets.lighterColorHex
      : color === 'black'
        ? '#2B2F3B'
        : '#D5D8E0';
  const brushedSteelMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(brushedHex),
    roughness: 0.22,
    metalness: 0.88,
    clearcoat: 0.34,
    normalMap: extraAssets?.metalNormalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
  });
  materialsToDispose.push(brushedSteelMat);

  const buttonMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color === 'black' ? '#303440' : '#F4F1EA'),
    roughness: 0.18,
    metalness: 0.14,
    clearcoat: 0.75,
    clearcoatRoughness: 0.15,
    iridescence: 0.45,
    iridescenceIOR: 1.38,
  });
  materialsToDispose.push(buttonMat);

  const ceramicBodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color === 'black' ? '#16171C' : '#F4F2EA'),
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
    normalMap: extraAssets?.ceramicNormalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    side: THREE.DoubleSide,
  });
  materialsToDispose.push(ceramicBodyMat);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color === 'black' ? '#DCE6F2' : '#FFFFFF'),
    roughness: 0.06,
    metalness: 0.0,
    transmission: extraAssets?.isSoftwareGl ? 0 : 0.92,
    transparent: true,
    opacity: extraAssets?.isSoftwareGl ? 0.34 : 1.0,
    ior: 1.52,
    thickness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  materialsToDispose.push(glassMat);

  const neckTagTex = createNeckLabelTexture(color);
  texturesToDispose.push(neckTagTex);
  const neckTagMat = new THREE.MeshStandardMaterial({
    map: neckTagTex,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  materialsToDispose.push(neckTagMat);

  const frontPrintMeshes: THREE.Mesh[] = [];
  const backPrintMeshes: THREE.Mesh[] = [];
  const leftSleevePrintMeshes: THREE.Mesh[] = [];
  const rightSleevePrintMeshes: THREE.Mesh[] = [];
  let leftSleevePivot: THREE.Group | undefined;
  let rightSleevePivot: THREE.Group | undefined;
  let leftLegPivot: THREE.Group | undefined;
  let rightLegPivot: THREE.Group | undefined;
  let lighterLidPivot: THREE.Group | undefined;
  let lighterFlameMesh: THREE.Mesh | undefined;

  const sizeScale = SIZE_SPECS[size]?.scale ?? 1.0;

  const activeScan = extraAssets?.hasHumanBody ? extraAssets.bodyScan ?? null : null;
  const armLenScale = activeScan ? THREE.MathUtils.clamp(activeScan.armLengthRatio, 0.9, 1.12) : 1.0;

  const addTailoredSleeves = (
    shoulderX: number,
    shoulderY: number,
    mode: 'short' | 'boxy_short' | 'long',
    bulk: number,
    ribCuff = false,
    printableSleeves = false,
    tailoredBarrelCuff = false,
    overrideSleeveMat?: THREE.Material,
  ) => {
    ([-1, 1] as const).forEach((side) => {
      const sleeveMat =
        overrideSleeveMat ??
        (printableSleeves
          ? side === -1
            ? extraAssets?.leftSleeveMat ?? bodyTrimMat
            : extraAssets?.rightSleeveMat ?? bodyTrimMat
          : bodyTrimMat);

      const pivotOrigin = new THREE.Vector3(
        side * (shoulderX * 0.88),
        shoulderY + 0.015,
        0.0,
      );
      const sleevePivot = new THREE.Group();
      sleevePivot.position.copy(pivotOrigin);
      torsoRigPivot.add(sleevePivot);
      if (side === -1) leftSleevePivot = sleevePivot;
      else rightSleevePivot = sleevePivot;

      const worldPts =
        mode === 'boxy_short'
          ? [
              new THREE.Vector3(side * (shoulderX * 0.87), shoulderY + 0.015, 0.0),
              new THREE.Vector3(side * (shoulderX + 0.18), shoulderY - 0.18, 0.012),
              new THREE.Vector3(side * (shoulderX + 0.28), shoulderY - 0.42, 0.028),
            ]
          : mode === 'short'
            ? [
                new THREE.Vector3(side * (shoulderX * 0.88), shoulderY + 0.015, 0.0),
                new THREE.Vector3(side * (shoulderX + 0.14), shoulderY - 0.15 * armLenScale, 0.01),
                new THREE.Vector3(side * (shoulderX + 0.24), shoulderY - 0.34 * armLenScale, 0.025),
              ]
            : [
                new THREE.Vector3(side * (shoulderX * 0.88), shoulderY + 0.015, 0.0),
                new THREE.Vector3(side * (shoulderX + 0.15), shoulderY - 0.24 * armLenScale, 0.015),
                new THREE.Vector3(side * (shoulderX + 0.21), shoulderY - 0.58 * armLenScale, 0.035),
                new THREE.Vector3(side * (shoulderX + 0.24), shoulderY - 0.90 * armLenScale, 0.055),
              ];
      const pts = worldPts.map((pt) => pt.clone().sub(pivotOrigin));

      const endRx = (mode === 'boxy_short' ? 0.182 : mode === 'short' ? 0.152 : 0.106) * bulk;
      const endRz = (mode === 'boxy_short' ? 0.162 : mode === 'short' ? 0.136 : 0.098) * bulk;

      const { mesh: sleeve, endFrame } = createSculptedTube(
        pts,
        {
          startRx: (mode === 'boxy_short' ? 0.225 : 0.198) * bulk,
          startRz: (mode === 'boxy_short' ? 0.192 : 0.17) * bulk,
          endRx,
          endRz,
        },
        sleeveMat,
        mode === 'long' ? 24 : 18,
        28,
        tailoredBarrelCuff ? 0.0055 : 0.008,
        printableSleeves ? side : undefined,
      );

      if (printableSleeves) {
        const sSide: DesignSide = side === -1 ? 'left_sleeve' : 'right_sleeve';
        sleeve.userData.printableSide = sSide;
        if (side === -1) leftSleevePrintMeshes.push(sleeve);
        else rightSleevePrintMeshes.push(sleeve);
      }

      sleevePivot.add(sleeve);
      geometriesToDispose.push(sleeve.geometry);

      const armscyePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        armscyePts.push(
          new THREE.Vector3(
            side * (shoulderX * 0.91) - side * Math.cos(a) * 0.035,
            shoulderY - 0.015 + Math.cos(a) * 0.18 * bulk,
            Math.sin(a) * 0.155 * bulk,
          ),
        );
      }
      const armscyeGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(armscyePts, true),
        28,
        0.007,
        8,
        true,
      );
      const armscyeSeam = new THREE.Mesh(armscyeGeo, seamPipingMat);
      torsoRigPivot.add(armscyeSeam);
      geometriesToDispose.push(armscyeGeo);

      const upVec = new THREE.Vector3(0, 1, 0);
      const cuffQuat = new THREE.Quaternion().setFromUnitVectors(
        upVec,
        endFrame.tangent.clone().negate(),
      );

      const cuffGroup = new THREE.Group();
      cuffGroup.position.copy(endFrame.pos);
      cuffGroup.quaternion.copy(cuffQuat);
      cuffGroup.scale.set(1, 1, endRz / endRx);

      if (tailoredBarrelCuff) {
        // Structured tailored dress-shirt buttoned barrel cuff + cuff sleeve placket gauntlet + dual buttons
        const barrelGeo = new THREE.CylinderGeometry(
          endRx * 1.045,
          endRx * 1.075,
          0.125,
          30,
          1,
          true,
        );
        const barrel = new THREE.Mesh(barrelGeo, bodyTrimMat);
        barrel.position.y = 0.052;
        barrel.castShadow = true;
        cuffGroup.add(barrel);
        geometriesToDispose.push(barrelGeo);

        // Twin topstitch lines along barrel cuff band
        const cuffTopStitchGeo = new THREE.TorusGeometry(endRx * 1.052, 0.0038, 6, 30);
        const cuffTopStitch = new THREE.Mesh(cuffTopStitchGeo, seamPipingMat);
        cuffTopStitch.rotation.x = Math.PI / 2;
        cuffTopStitch.position.y = 0.112;
        cuffGroup.add(cuffTopStitch);
        geometriesToDispose.push(cuffTopStitchGeo);

        const cuffLowerStitch = new THREE.Mesh(cuffTopStitchGeo, seamPipingMat);
        cuffLowerStitch.rotation.x = Math.PI / 2;
        cuffLowerStitch.position.y = 0.006;
        cuffGroup.add(cuffLowerStitch);

        const cuffEdgeGeo = new THREE.TorusGeometry(endRx * 1.06, 0.0085, 10, 30);
        const cuffEdge = new THREE.Mesh(cuffEdgeGeo, bodyTrimMat);
        cuffEdge.rotation.x = Math.PI / 2;
        cuffEdge.position.y = -0.006;
        cuffGroup.add(cuffEdge);
        geometriesToDispose.push(cuffEdgeGeo);

        // Tailored sleeve placket gauntlet extending above cuff with pointed cap + small gauntlet button
        const gauntletGeo = new THREE.BoxGeometry(0.012, 0.14, 0.032);
        const gauntlet = new THREE.Mesh(gauntletGeo, bodyTrimMat);
        gauntlet.position.set(side * (endRx * 1.03), 0.18, -0.022);
        gauntlet.castShadow = true;
        cuffGroup.add(gauntlet);
        geometriesToDispose.push(gauntletGeo);

        const cuffBtnGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.008, 16);
        const cuffBtn = new THREE.Mesh(cuffBtnGeo, buttonMat);
        cuffBtn.position.set(side * endRx * 1.065, 0.055, 0.016);
        cuffBtn.rotation.z = Math.PI / 2;
        cuffGroup.add(cuffBtn);
        geometriesToDispose.push(cuffBtnGeo);

        const gauntletBtnGeo = new THREE.CylinderGeometry(0.0095, 0.0095, 0.007, 14);
        const gauntletBtn = new THREE.Mesh(gauntletBtnGeo, buttonMat);
        gauntletBtn.position.set(side * (endRx * 1.045), 0.17, -0.022);
        gauntletBtn.rotation.z = Math.PI / 2;
        cuffGroup.add(gauntletBtn);
        geometriesToDispose.push(gauntletBtnGeo);
      } else {
        const cuffRingGeo = new THREE.TorusGeometry(
          endRx * 0.97,
          ribCuff ? 0.025 : 0.012,
          14,
          30,
        );
        const cuffRing = new THREE.Mesh(cuffRingGeo, ribCuff ? contrastRibMat : bodyTrimMat);
        cuffRing.rotation.x = Math.PI / 2;
        cuffRing.castShadow = true;
        cuffGroup.add(cuffRing);
        geometriesToDispose.push(cuffRingGeo);

        const cuffStitchGeo = new THREE.TorusGeometry(endRx * 0.995, 0.0042, 6, 28);
        const cuffStitch = new THREE.Mesh(cuffStitchGeo, seamPipingMat);
        cuffStitch.rotation.x = Math.PI / 2;
        cuffStitch.position.y = ribCuff ? 0.045 : 0.028;
        cuffGroup.add(cuffStitch);
        geometriesToDispose.push(cuffStitchGeo);

        if (!ribCuff && mode === 'short') {
          const twinStitch = new THREE.Mesh(cuffStitchGeo, seamPipingMat);
          twinStitch.rotation.x = Math.PI / 2;
          twinStitch.position.y = 0.042;
          cuffGroup.add(twinStitch);
        }
      }

      const innerTubeLen = mode === 'long' ? 0.36 : 0.28;
      const innerTubeGeo = new THREE.CylinderGeometry(
        endRx * 0.95,
        endRx * 0.88,
        innerTubeLen,
        24,
        1,
        true,
      );
      const innerTube = new THREE.Mesh(innerTubeGeo, innerLiningMat);
      innerTube.position.y = innerTubeLen * 0.48;
      cuffGroup.add(innerTube);
      geometriesToDispose.push(innerTubeGeo);

      const deepCapGeo = new THREE.CircleGeometry(endRx * 0.87, 20);
      const deepCap = new THREE.Mesh(deepCapGeo, deepShadowMat);
      deepCap.position.y = innerTubeLen * 0.95;
      deepCap.rotation.x = Math.PI / 2;
      cuffGroup.add(deepCap);
      interiorShadowCaps.push(deepCap);
      geometriesToDispose.push(deepCapGeo);

      sleevePivot.add(cuffGroup);
    });
  };

  const addHollowNeckInterior = (
    neckY: number,
    neckRx: number,
    neckRz: number,
    frontDip: number,
    backRise: number,
    skipCollarRing = false,
  ) => {
    const innerCavityGeo = new THREE.CylinderGeometry(
      neckRx * 0.96,
      neckRx * 1.56,
      0.42,
      36,
      1,
      true,
    );
    const innerCavity = new THREE.Mesh(innerCavityGeo, innerLiningMat);
    innerCavity.position.set(0, neckY - 0.19, 0);
    innerCavity.scale.set(1, 1, neckRz / neckRx);
    torsoRigPivot.add(innerCavity);
    geometriesToDispose.push(innerCavityGeo);

    const backYokeInnerGeo = new THREE.CylinderGeometry(
      neckRx * 0.98,
      neckRx * 1.48,
      0.34,
      28,
      1,
      true,
      Math.PI * 0.62,
      Math.PI * 0.76,
    );
    const backYokeInner = new THREE.Mesh(backYokeInnerGeo, innerLiningMat);
    backYokeInner.position.set(0, neckY - 0.13, -0.008);
    backYokeInner.scale.set(1, 1, neckRz / neckRx);
    torsoRigPivot.add(backYokeInner);
    geometriesToDispose.push(backYokeInnerGeo);

    const floorShadowGeo = new THREE.CircleGeometry(neckRx * 1.5, 24);
    const floorShadow = new THREE.Mesh(floorShadowGeo, deepShadowMat);
    floorShadow.position.set(0, neckY - 0.39, 0);
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.scale.set(1, neckRz / neckRx, 1);
    torsoRigPivot.add(floorShadow);
    interiorShadowCaps.push(floorShadow);
    geometriesToDispose.push(floorShadowGeo);

    const tagGeo = new THREE.BoxGeometry(0.14, 0.074, 0.008);
    const tag = new THREE.Mesh(tagGeo, neckTagMat);
    tag.position.set(0, neckY + backRise - 0.072, -neckRz * 0.9);
    tag.rotation.x = 0.08;
    torsoRigPivot.add(tag);
    geometriesToDispose.push(tagGeo);

    if (skipCollarRing) return;

    const collarPts: THREE.Vector3[] = [];
    const collarStitchPts: THREE.Vector3[] = [];
    const segs = 40;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      let y = neckY;
      if (cosA > 0) {
        y -= frontDip * Math.pow(cosA, 1.55);
      } else {
        y += backRise * Math.pow(Math.abs(cosA), 1.4);
      }
      collarPts.push(new THREE.Vector3(sinA * neckRx, y, cosA * neckRz));
      collarStitchPts.push(
        new THREE.Vector3(sinA * (neckRx * 1.07), y - 0.025, cosA * (neckRz * 1.07)),
      );
    }
    const collarGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(collarPts, true),
      48,
      0.025,
      14,
      true,
    );
    const collar = new THREE.Mesh(collarGeo, contrastRibMat);
    collar.castShadow = true;
    torsoRigPivot.add(collar);
    geometriesToDispose.push(collarGeo);

    const collarStitchGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(collarStitchPts, true),
      44,
      0.0046,
      6,
      true,
    );
    const collarStitch = new THREE.Mesh(collarStitchGeo, seamPipingMat);
    torsoRigPivot.add(collarStitch);
    geometriesToDispose.push(collarStitchGeo);
  };

  if (
    garment === 'tshirt' ||
    garment === 'polo' ||
    garment === 'longsleeve' ||
    garment === 'shirt' ||
    garment === 'sweatshirt' ||
    garment === 'hoodie' ||
    garment === 'zip_hoodie' ||
    garment === 'jacket' ||
    garment === 'varsity_jacket' ||
    garment === 'puffer_jacket' ||
    garment === 'sweater' ||
    garment === 'fleece' ||
    garment === 'overcoat'
  ) {
    const shScale = activeScan ? THREE.MathUtils.clamp(activeScan.shoulderWidthRatio, 0.86, 1.18) : 1.0;
    const lenScale = activeScan ? THREE.MathUtils.clamp(activeScan.torsoLengthRatio, 0.9, 1.12) : 1.0;
    const yScale = 0.5 + lenScale * 0.5;
    const neckScale = activeScan ? THREE.MathUtils.clamp(activeScan.neckThicknessRatio, 0.88, 1.18) : 1.0;

    const profiles = getTopTorsoProfiles(garment, activeScan);
    const halfW =
      (garment === 'puffer_jacket'
        ? 0.65
        : garment === 'overcoat' ||
            garment === 'jacket' ||
            garment === 'varsity_jacket' ||
            garment === 'hoodie' ||
            garment === 'zip_hoodie'
          ? 0.62
          : garment === 'sweatshirt'
            ? 0.60
            : garment === 'shirt' || garment === 'polo'
              ? 0.59
              : 0.56) * shScale;
    const yMin =
      (garment === 'overcoat'
        ? -1.24
        : garment === 'hoodie' ||
            garment === 'zip_hoodie' ||
            garment === 'sweatshirt' ||
            garment === 'jacket' ||
            garment === 'varsity_jacket' ||
            garment === 'puffer_jacket' ||
            garment === 'fleece'
          ? -0.78
          : -0.75) * yScale;
    const yMax = 0.64 * yScale;

    const { frontMesh, backMesh } = createFrontBackLoftPair(
      profiles,
      { halfW, yMin, yMax },
      frontMaterial,
      backMaterial,
      46,
      garment === 'shirt' || garment === 'polo' ? 4 : 5,
    );
    torsoRigPivot.add(frontMesh, backMesh);
    frontPrintMeshes.push(frontMesh);
    backPrintMeshes.push(backMesh);
    geometriesToDispose.push(frontMesh.geometry, backMesh.geometry);

    const bottomProfile = profiles[0];
    const topProfile = profiles[profiles.length - 1];
    const hemCurve = bottomProfile.hemCurve ?? 0;

    const shoulderOutX = (garment === 'shirt' || garment === 'polo' ? 0.56 : 0.52) * shScale;
    ([-1, 1] as const).forEach((side) => {
      const sideSeamPts = profiles.slice(0, profiles.length - 2).map(
        (p) =>
          new THREE.Vector3(
            side * p.rx,
            p.y - (p.shoulderDrop ?? 0) + (p.hemCurve ?? 0),
            p.zOffset ?? 0,
          ),
      );
      const sideSeamGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(sideSeamPts),
        22,
        0.007,
        6,
        false,
      );
      const sideSeam = new THREE.Mesh(sideSeamGeo, seamPipingMat);
      torsoRigPivot.add(sideSeam);
      geometriesToDispose.push(sideSeamGeo);

      const shoulderSeamGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * (topProfile.rx * 0.92), topProfile.y - 0.01, -0.01),
          new THREE.Vector3(side * (shoulderOutX * 0.88), 0.62 * yScale, 0.0),
          new THREE.Vector3(side * shoulderOutX, 0.53 * yScale, 0.0),
        ]),
        12,
        0.007,
        6,
        false,
      );
      const shoulderSeam = new THREE.Mesh(shoulderSeamGeo, seamPipingMat);
      torsoRigPivot.add(shoulderSeam);
      geometriesToDispose.push(shoulderSeamGeo);
    });

    const hemSkirtGeo = new THREE.CylinderGeometry(
      bottomProfile.rx * 0.96,
      bottomProfile.rx * 0.985,
      0.28,
      36,
      1,
      true,
    );
    const hemSkirt = new THREE.Mesh(hemSkirtGeo, innerLiningMat);
    hemSkirt.position.set(0, bottomProfile.y + 0.145, 0);
    hemSkirt.scale.set(1, 1, bottomProfile.rz / bottomProfile.rx);
    torsoRigPivot.add(hemSkirt);
    geometriesToDispose.push(hemSkirtGeo);

    const hemShadowCapGeo = new THREE.CircleGeometry(bottomProfile.rx * 0.94, 32);
    const hemShadowCap = new THREE.Mesh(hemShadowCapGeo, deepShadowMat);
    hemShadowCap.position.set(0, bottomProfile.y + 0.27, 0);
    hemShadowCap.rotation.x = Math.PI / 2;
    hemShadowCap.scale.set(1, bottomProfile.rz / bottomProfile.rx, 1);
    torsoRigPivot.add(hemShadowCap);
    interiorShadowCaps.push(hemShadowCap);
    geometriesToDispose.push(hemShadowCapGeo);

    const hasRibWaist =
      garment === 'hoodie' ||
      garment === 'zip_hoodie' ||
      garment === 'sweatshirt' ||
      garment === 'jacket' ||
      garment === 'varsity_jacket' ||
      garment === 'sweater' ||
      garment === 'fleece';
    const hemPts: THREE.Vector3[] = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const y = bottomProfile.y + hemCurve * (1 - Math.pow(Math.abs(cosA), 1.6));
      hemPts.push(
        new THREE.Vector3(
          sinA * bottomProfile.rx * 0.99,
          y,
          cosA * bottomProfile.rz * (cosA > 0 ? 0.99 : 0.9),
        ),
      );
    }
    const hemGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(hemPts, true),
      44,
      hasRibWaist ? 0.039 : garment === 'shirt' ? 0.011 : 0.014,
      10,
      true,
    );
    const hem = new THREE.Mesh(hemGeo, hasRibWaist ? contrastRibMat : bodyTrimMat);
    hem.castShadow = true;
    torsoRigPivot.add(hem);
    geometriesToDispose.push(hemGeo);

    const topStitchPts = hemPts.map(
      (pt) => new THREE.Vector3(pt.x * 1.004, pt.y + (hasRibWaist ? 0.07 : 0.036), pt.z * 1.004),
    );
    const topStitchGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(topStitchPts, true),
      40,
      0.0045,
      6,
      true,
    );
    const topStitch = new THREE.Mesh(topStitchGeo, seamPipingMat);
    torsoRigPivot.add(topStitch);
    geometriesToDispose.push(topStitchGeo);

    if (garment === 'tshirt' || garment === 'polo') {
      const secondHemStitchPts = hemPts.map(
        (pt) => new THREE.Vector3(pt.x * 1.004, pt.y + 0.052, pt.z * 1.004),
      );
      const secondHemStitchGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(secondHemStitchPts, true),
        40,
        0.0038,
        6,
        true,
      );
      const secondHemStitch = new THREE.Mesh(secondHemStitchGeo, seamPipingMat);
      torsoRigPivot.add(secondHemStitch);
      geometriesToDispose.push(secondHemStitchGeo);
    }

    addHollowNeckInterior(
      topProfile.y,
      topProfile.rx,
      topProfile.rz,
      topProfile.frontNeckDip ?? 0.11,
      topProfile.backNeckRise ?? 0.03,
      garment === 'shirt' || garment === 'polo',
    );

    const shoulderX =
      (garment === 'puffer_jacket'
        ? 0.62
        : garment === 'overcoat'
          ? 0.60
          : garment === 'varsity_jacket'
            ? 0.59
            : garment === 'jacket' || garment === 'hoodie' || garment === 'zip_hoodie'
              ? 0.58
              : garment === 'sweatshirt'
                ? 0.57
                : garment === 'shirt' || garment === 'polo'
                  ? 0.555
                  : 0.55) * shScale;
    const shoulderY = 0.52 * yScale;
    const sleeveMode = garment === 'tshirt' || garment === 'polo' ? 'short' : 'long';
    const sleeveBulk =
      garment === 'puffer_jacket'
        ? 1.24
        : garment === 'overcoat' ||
            garment === 'jacket' ||
            garment === 'varsity_jacket' ||
            garment === 'hoodie' ||
            garment === 'zip_hoodie'
          ? 1.12
          : garment === 'sweatshirt'
            ? 1.1
            : garment === 'fleece' || garment === 'sweater'
              ? 1.08
              : garment === 'shirt' || garment === 'polo'
                ? 0.96
                : 1.0;
    const printableSleeves =
      garment === 'tshirt' ||
      garment === 'polo' ||
      garment === 'shirt' ||
      garment === 'sweatshirt' ||
      garment === 'hoodie' ||
      garment === 'zip_hoodie' ||
      garment === 'longsleeve' ||
      garment === 'jacket' ||
      garment === 'puffer_jacket' ||
      garment === 'sweater' ||
      garment === 'fleece';

    addTailoredSleeves(
      shoulderX,
      shoulderY,
      sleeveMode,
      sleeveBulk,
      garment === 'polo' ||
        garment === 'hoodie' ||
        garment === 'zip_hoodie' ||
        garment === 'sweatshirt' ||
        garment === 'longsleeve' ||
        garment === 'jacket' ||
        garment === 'varsity_jacket' ||
        garment === 'puffer_jacket' ||
        garment === 'sweater' ||
        garment === 'fleece',
      printableSleeves,
      garment === 'shirt',
      garment === 'varsity_jacket' ? leatherMat : undefined,
    );

    if (garment === 'shirt') {
      // --- ULTRA-TAILORED COLLARED BUTTON-DOWN SHIRT ARCHITECTURE ---
      const collarRx = 0.195 * neckScale;
      const collarBaseRx = 0.222 * neckScale;
      const collarY = topProfile.y;

      // 1. Structured two-piece collar stand + interior contrast band lining
      const standGeo = new THREE.CylinderGeometry(collarRx, collarBaseRx, 0.108, 42, 1, true);
      const collarStand = new THREE.Mesh(standGeo, bodyTrimMat);
      collarStand.position.set(0, collarY + 0.015, 0.0);
      collarStand.scale.set(1, 1, 0.76);
      collarStand.castShadow = true;
      torsoRigPivot.add(collarStand);
      geometriesToDispose.push(standGeo);

      const standInnerGeo = new THREE.CylinderGeometry(
        collarRx * 0.975,
        collarBaseRx * 0.975,
        0.102,
        38,
        1,
        true,
      );
      const standInner = new THREE.Mesh(standInnerGeo, innerLiningMat);
      standInner.position.set(0, collarY + 0.015, 0.0);
      standInner.scale.set(1, 1, 0.76);
      torsoRigPivot.add(standInner);
      geometriesToDispose.push(standInnerGeo);

      const standTopGeo = new THREE.TorusGeometry(collarRx + 0.002, 0.0085, 10, 40);
      const standTop = new THREE.Mesh(standTopGeo, bodyTrimMat);
      standTop.position.set(0, collarY + 0.068, 0);
      standTop.rotation.x = Math.PI / 2;
      standTop.scale.set(1, 0.76, 1);
      torsoRigPivot.add(standTop);
      geometriesToDispose.push(standTopGeo);

      const standStitchGeo = new THREE.TorusGeometry(collarBaseRx * 1.005, 0.004, 6, 40);
      const standStitch = new THREE.Mesh(standStitchGeo, seamPipingMat);
      standStitch.position.set(0, collarY - 0.036, 0);
      standStitch.rotation.x = Math.PI / 2;
      standStitch.scale.set(1, 0.76, 1);
      torsoRigPivot.add(standStitch);
      geometriesToDispose.push(standStitchGeo);

      // 2. Sculpted spread collar wings with crisp perimeter topstitching
      ([-1, 1] as const).forEach((side) => {
        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, 0.048);
        wingShape.lineTo(side * 0.168, 0.026);
        wingShape.lineTo(side * 0.194, -0.102);
        wingShape.lineTo(side * 0.038, -0.068);
        wingShape.closePath();

        const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
          depth: 0.015,
          bevelEnabled: true,
          bevelThickness: 0.0055,
          bevelSize: 0.0055,
          bevelSegments: 2,
        });
        const wing = new THREE.Mesh(wingGeo, bodyTrimMat);
        wing.position.set(side * 0.032 * neckScale, collarY + 0.01, 0.145 * neckScale);
        wing.rotation.y = side * -0.44;
        wing.rotation.x = -0.28;
        wing.rotation.z = side * 0.06;
        wing.castShadow = true;
        torsoRigPivot.add(wing);
        geometriesToDispose.push(wingGeo);

        // Delicate collar wing edge topstitching
        const wingStitchCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.042, -0.06, 0.022),
          new THREE.Vector3(side * 0.184, -0.094, 0.022),
          new THREE.Vector3(side * 0.158, 0.02, 0.022),
        ]);
        const wingStitchGeo = new THREE.TubeGeometry(wingStitchCurve, 14, 0.0028, 6, false);
        const wingStitch = new THREE.Mesh(wingStitchGeo, seamPipingMat);
        wing.add(wingStitch);
        geometriesToDispose.push(wingStitchGeo);
      });

      const backFoldCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.205 * neckScale, collarY + 0.01, 0.035),
        new THREE.Vector3(-0.155 * neckScale, collarY + 0.045, -0.14),
        new THREE.Vector3(0, collarY + 0.058, -0.172 * neckScale),
        new THREE.Vector3(0.155 * neckScale, collarY + 0.045, -0.14),
        new THREE.Vector3(0.205 * neckScale, collarY + 0.01, 0.035),
      ]);
      const backFoldGeo = new THREE.TubeGeometry(backFoldCurve, 30, 0.022, 10, false);
      const backFold = new THREE.Mesh(backFoldGeo, bodyTrimMat);
      backFold.castShadow = true;
      torsoRigPivot.add(backFold);
      geometriesToDispose.push(backFoldGeo);

      // 3. Contoured Center Front Button Placket with stitched buttonholes & X-stitched pearl buttons
      const sampleShirtChestZ = (targetY: number): number => {
        for (let idx = 0; idx < profiles.length - 1; idx++) {
          const p0 = profiles[idx];
          const p1 = profiles[idx + 1];
          if (targetY <= p1.y || idx === profiles.length - 2) {
            const t = THREE.MathUtils.clamp((targetY - p0.y) / (p1.y - p0.y || 1), 0, 1);
            const rz = THREE.MathUtils.lerp(p0.rz, p1.rz, t);
            const zOff = THREE.MathUtils.lerp(p0.zOffset ?? 0, p1.zOffset ?? 0, t);
            return rz + zOff;
          }
        }
        return 0.27;
      };

      const placketSegs = 22;
      const placketPts: THREE.Vector3[] = [];
      const placketLeftStitch: THREE.Vector3[] = [];
      const placketRightStitch: THREE.Vector3[] = [];
      for (let i = 0; i <= placketSegs; i++) {
        const py = THREE.MathUtils.lerp(-0.88 * yScale, 0.635 * yScale, i / placketSegs);
        const pz = sampleShirtChestZ(py) + 0.008;
        placketPts.push(new THREE.Vector3(0, py, pz));
        placketLeftStitch.push(new THREE.Vector3(-0.029, py, pz + 0.002));
        placketRightStitch.push(new THREE.Vector3(0.029, py, pz + 0.002));
      }

      const placketGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(placketPts),
        24,
        0.023,
        10,
        false,
      );
      const placket = new THREE.Mesh(placketGeo, bodyTrimMat);
      placket.scale.set(1.38, 1, 0.34);
      placket.castShadow = true;
      torsoRigPivot.add(placket);
      geometriesToDispose.push(placketGeo);

      [placketLeftStitch, placketRightStitch].forEach((stitchPts) => {
        const stGeo = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(stitchPts),
          22,
          0.0036,
          6,
          false,
        );
        const stMesh = new THREE.Mesh(stGeo, seamPipingMat);
        torsoRigPivot.add(stMesh);
        geometriesToDispose.push(stGeo);
      });

      // 4. Sculpted Mother-of-Pearl Dress Buttons + X-Thread Stitch + Buttonhole Bar-Tacks
      const shirtBtnGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.0085, 20);
      const threadGeo = new THREE.BoxGeometry(0.014, 0.0024, 0.0028);
      const buttonholeGeo = new THREE.BoxGeometry(0.006, 0.028, 0.004);
      geometriesToDispose.push(shirtBtnGeo, threadGeo, buttonholeGeo);

      const addStitchedButton = (px: number, py: number, pz: number, rotX = Math.PI / 2) => {
        const btnWrap = new THREE.Group();
        btnWrap.position.set(px, py, pz);
        btnWrap.rotation.x = rotX;
        const btn = new THREE.Mesh(shirtBtnGeo, buttonMat);
        btn.castShadow = true;
        btnWrap.add(btn);

        const t1 = new THREE.Mesh(threadGeo, seamPipingMat);
        t1.position.y = 0.0048;
        t1.rotation.y = Math.PI / 4;
        const t2 = new THREE.Mesh(threadGeo, seamPipingMat);
        t2.position.y = 0.0048;
        t2.rotation.y = -Math.PI / 4;
        btnWrap.add(t1, t2);
        torsoRigPivot.add(btnWrap);
      };

      addStitchedButton(0, collarY - 0.042, 0.168 * neckScale, Math.PI / 2 - 0.16);

      [-0.64, -0.38, -0.12, 0.14, 0.40, 0.58].forEach((baseY) => {
        const by = baseY * yScale;
        const bz = sampleShirtChestZ(by) + 0.015;
        const hole = new THREE.Mesh(buttonholeGeo, seamPipingMat);
        hole.position.set(0, by - 0.002, bz - 0.003);
        torsoRigPivot.add(hole);
        addStitchedButton(0, by, bz, Math.PI / 2);
      });

      // 5. Beveled Tailored Left Chest Patch Pocket + Welt Top Band + Perimeter Seam
      const pocketShape = new THREE.Shape();
      pocketShape.moveTo(-0.088, 0.105);
      pocketShape.lineTo(0.088, 0.105);
      pocketShape.lineTo(0.086, -0.075);
      pocketShape.lineTo(0.056, -0.108);
      pocketShape.lineTo(-0.056, -0.108);
      pocketShape.lineTo(-0.086, -0.075);
      pocketShape.closePath();

      const chestPocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      const pocketCenterX = 0.255 * shScale;
      const pocketCenterY = 0.215 * yScale;
      const pocketZ = sampleShirtChestZ(pocketCenterY) * 0.875;
      const chestPocket = new THREE.Mesh(chestPocketGeo, bodyTrimMat);
      chestPocket.position.set(pocketCenterX, pocketCenterY, pocketZ);
      chestPocket.rotation.y = 0.36;
      chestPocket.rotation.x = -0.04;
      chestPocket.castShadow = true;
      chestPocket.receiveShadow = true;
      torsoRigPivot.add(chestPocket);
      geometriesToDispose.push(chestPocketGeo);

      // Pocket perimeter topstitch + folded top cuff trim
      const pocketPerimeter = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.082, 0.082, 0.016),
        new THREE.Vector3(-0.081, -0.071, 0.016),
        new THREE.Vector3(-0.053, -0.102, 0.016),
        new THREE.Vector3(0.053, -0.102, 0.016),
        new THREE.Vector3(0.081, -0.071, 0.016),
        new THREE.Vector3(0.082, 0.082, 0.016),
      ]);
      const pocketStitchGeo = new THREE.TubeGeometry(pocketPerimeter, 22, 0.0028, 6, false);
      const pocketStitch = new THREE.Mesh(pocketStitchGeo, seamPipingMat);
      chestPocket.add(pocketStitch);
      geometriesToDispose.push(pocketStitchGeo);

      const pocketWeltGeo = new THREE.BoxGeometry(0.172, 0.022, 0.004);
      const pocketWelt = new THREE.Mesh(pocketWeltGeo, seamPipingMat);
      pocketWelt.position.set(0, 0.088, 0.014);
      chestPocket.add(pocketWelt);
      geometriesToDispose.push(pocketWeltGeo);

      // 6. Tailored Back Horizontal Yoke Seam + Center Locker Loop + Vertical Box-Pleat Folds
      const yokePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const x = THREE.MathUtils.lerp(-0.54 * shScale, 0.54 * shScale, t);
        const z = -Math.sqrt(Math.max(0.02, 1 - (x / (0.57 * shScale)) ** 2)) * 0.22 - 0.004;
        yokePts.push(new THREE.Vector3(x, (0.55 - Math.abs(x) * 0.04) * yScale, z));
      }
      const yokeGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(yokePts),
        24,
        0.005,
        6,
        false,
      );
      const yokeSeam = new THREE.Mesh(yokeGeo, seamPipingMat);
      torsoRigPivot.add(yokeSeam);
      geometriesToDispose.push(yokeGeo);

      // Center-back woven locker hang loop
      const lockerLoopGeo = new THREE.TorusGeometry(0.022, 0.0045, 8, 16, Math.PI);
      const lockerLoop = new THREE.Mesh(lockerLoopGeo, seamPipingMat);
      lockerLoop.position.set(0, 0.555 * yScale, -0.224);
      lockerLoop.rotation.x = Math.PI * 0.5;
      torsoRigPivot.add(lockerLoop);
      geometriesToDispose.push(lockerLoopGeo);

      // Crisp twin back box-pleat folds descending from shoulder yoke
      ([-1, 1] as const).forEach((pSide) => {
        const pleatCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(pSide * 0.055, 0.53 * yScale, -0.226),
          new THREE.Vector3(pSide * 0.052, 0.24 * yScale, -0.268),
          new THREE.Vector3(pSide * 0.046, -0.18 * yScale, -0.248),
        ]);
        const pleatGeo = new THREE.TubeGeometry(pleatCurve, 14, 0.0048, 6, false);
        const pleatFold = new THREE.Mesh(pleatGeo, seamPipingMat);
        torsoRigPivot.add(pleatFold);
        geometriesToDispose.push(pleatGeo);
      });

      // 7. Side-Seam Curved Hem Triangle Gussets
      const gussetShape = new THREE.Shape();
      gussetShape.moveTo(0, 0.055);
      gussetShape.lineTo(0.036, 0);
      gussetShape.lineTo(-0.036, 0);
      gussetShape.closePath();
      const gussetGeo = new THREE.ExtrudeGeometry(gussetShape, {
        depth: 0.006,
        bevelEnabled: false,
      });
      geometriesToDispose.push(gussetGeo);
      ([-1, 1] as const).forEach((gSide) => {
        const gusset = new THREE.Mesh(gussetGeo, bodyTrimMat);
        gusset.position.set(gSide * (bottomProfile.rx * 0.995), bottomProfile.y + 0.015, 0);
        gusset.rotation.y = gSide * Math.PI * 0.5;
        torsoRigPivot.add(gusset);
      });
    }

    if (garment === 'polo') {
      // Rib-knit two-piece polo collar + 2-button center placket + side vent slits
      const collarRx = 0.195 * neckScale;
      const collarBaseRx = 0.22 * neckScale;
      const collarY = topProfile.y;

      const standGeo = new THREE.CylinderGeometry(collarRx, collarBaseRx, 0.088, 38, 1, true);
      const collarStand = new THREE.Mesh(standGeo, contrastRibMat);
      collarStand.position.set(0, collarY + 0.012, 0);
      collarStand.scale.set(1, 1, 0.78);
      collarStand.castShadow = true;
      torsoRigPivot.add(collarStand);
      geometriesToDispose.push(standGeo);

      ([-1, 1] as const).forEach((side) => {
        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, 0.04);
        wingShape.lineTo(side * 0.155, 0.02);
        wingShape.lineTo(side * 0.18, -0.092);
        wingShape.lineTo(side * 0.036, -0.064);
        wingShape.closePath();

        const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
          depth: 0.016,
          bevelEnabled: true,
          bevelThickness: 0.005,
          bevelSize: 0.005,
          bevelSegments: 2,
        });
        const wing = new THREE.Mesh(wingGeo, contrastRibMat);
        wing.position.set(side * 0.032 * neckScale, collarY + 0.008, 0.142 * neckScale);
        wing.rotation.y = side * -0.42;
        wing.rotation.x = -0.26;
        wing.rotation.z = side * 0.06;
        wing.castShadow = true;
        torsoRigPivot.add(wing);
        geometriesToDispose.push(wingGeo);
      });

      const backFoldCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.2 * neckScale, collarY + 0.01, 0.03),
        new THREE.Vector3(-0.15 * neckScale, collarY + 0.04, -0.135),
        new THREE.Vector3(0, collarY + 0.052, -0.168 * neckScale),
        new THREE.Vector3(0.15 * neckScale, collarY + 0.04, -0.135),
        new THREE.Vector3(0.2 * neckScale, collarY + 0.01, 0.03),
      ]);
      const backFoldGeo = new THREE.TubeGeometry(backFoldCurve, 26, 0.022, 10, false);
      const backFold = new THREE.Mesh(backFoldGeo, contrastRibMat);
      torsoRigPivot.add(backFold);
      geometriesToDispose.push(backFoldGeo);

      // 2-Button Upper Chest Polo Placket + Box Bar-Tack Stitch
      const placketGeo = new THREE.BoxGeometry(0.064, 0.34 * yScale, 0.016);
      const placket = new THREE.Mesh(placketGeo, bodyTrimMat);
      placket.position.set(0, 0.44 * yScale, 0.258);
      placket.rotation.x = -0.26;
      placket.castShadow = true;
      torsoRigPivot.add(placket);
      geometriesToDispose.push(placketGeo);

      const placketStitchGeo = new THREE.BoxGeometry(0.068, 0.344 * yScale, 0.004);
      const placketStitch = new THREE.Mesh(placketStitchGeo, seamPipingMat);
      placketStitch.position.set(0, 0.44 * yScale, 0.254);
      placketStitch.rotation.x = -0.26;
      torsoRigPivot.add(placketStitch);
      geometriesToDispose.push(placketStitchGeo);

      const poloBtnGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.0085, 18);
      geometriesToDispose.push(poloBtnGeo);
      [0.52, 0.37].forEach((by, idx) => {
        const btn = new THREE.Mesh(poloBtnGeo, buttonMat);
        btn.position.set(0, by * yScale, idx === 0 ? 0.244 : 0.282);
        btn.rotation.x = Math.PI / 2 - 0.26;
        torsoRigPivot.add(btn);
      });
    }

    if (garment === 'sweatshirt') {
      // Stitched athletic crewneck V-gusset inset directly beneath collar
      const vShape = new THREE.Shape();
      vShape.moveTo(-0.088, 0);
      vShape.lineTo(0.088, 0);
      vShape.lineTo(0, -0.105);
      vShape.closePath();
      const vGeo = new THREE.ExtrudeGeometry(vShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      const vGusset = new THREE.Mesh(vGeo, contrastRibMat);
      vGusset.position.set(0, 0.625 * yScale, 0.205);
      vGusset.rotation.x = -0.28;
      torsoRigPivot.add(vGusset);
      geometriesToDispose.push(vGeo);

      const vStitchCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.088, 0.625 * yScale, 0.218),
        new THREE.Vector3(0, 0.515 * yScale, 0.252),
        new THREE.Vector3(0.088, 0.625 * yScale, 0.218),
      ]);
      const vStitchGeo = new THREE.TubeGeometry(vStitchCurve, 12, 0.0042, 6, false);
      const vStitch = new THREE.Mesh(vStitchGeo, seamPipingMat);
      torsoRigPivot.add(vStitch);
      geometriesToDispose.push(vStitchGeo);
    }

    if (garment === 'hoodie' || garment === 'zip_hoodie') {
      const hoodGeo = new THREE.SphereGeometry(
        0.31,
        28,
        20,
        Math.PI * 0.1,
        Math.PI * 0.8,
        0,
        Math.PI * 0.78,
      );
      const hood = new THREE.Mesh(hoodGeo, bodyTrimMat);
      hood.position.set(0, 0.77, -0.18);
      hood.rotation.x = -0.62;
      hood.rotation.y = Math.PI;
      hood.scale.set(1.06, 1.12, 1.18);
      hood.castShadow = true;
      torsoRigPivot.add(hood);
      geometriesToDispose.push(hoodGeo);

      const innerHoodGeo = new THREE.SphereGeometry(
        0.285,
        24,
        16,
        Math.PI * 0.14,
        Math.PI * 0.72,
        0,
        Math.PI * 0.72,
      );
      const innerHood = new THREE.Mesh(innerHoodGeo, innerLiningMat);
      innerHood.position.set(0, 0.77, -0.175);
      innerHood.rotation.x = -0.62;
      innerHood.rotation.y = Math.PI;
      innerHood.scale.set(1.04, 1.1, 1.16);
      torsoRigPivot.add(innerHood);
      geometriesToDispose.push(innerHoodGeo);

      // Draped double-layer hood throat cowl bridging collar overlap cleanly with zero void
      const hoodCowlGeo = new THREE.TorusGeometry(0.21, 0.048, 14, 34);
      const hoodCowl = new THREE.Mesh(hoodCowlGeo, bodyTrimMat);
      hoodCowl.position.set(0, 0.745, 0.015);
      hoodCowl.rotation.x = Math.PI * 0.44;
      hoodCowl.scale.set(1.06, 0.84, 1.15);
      hoodCowl.castShadow = true;
      torsoRigPivot.add(hoodCowl);
      geometriesToDispose.push(hoodCowlGeo);

      ([-1, 1] as const).forEach((side) => {
        const stringCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.06, 0.67, 0.18),
          new THREE.Vector3(side * 0.08, 0.49, 0.31),
          new THREE.Vector3(side * 0.07, 0.29, 0.33),
        ]);
        const stringGeo = new THREE.TubeGeometry(stringCurve, 16, 0.011, 8, false);
        const stringMesh = new THREE.Mesh(stringGeo, buttonMat);
        stringMesh.castShadow = true;
        torsoRigPivot.add(stringMesh);
        geometriesToDispose.push(stringGeo);

        const agletGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.045, 12);
        const aglet = new THREE.Mesh(agletGeo, metalHardwareMat);
        aglet.position.set(side * 0.07, 0.27, 0.33);
        torsoRigPivot.add(aglet);
        geometriesToDispose.push(agletGeo);
      });

      if (garment === 'zip_hoodie') {
        // Full-length metallic center zipper track + engraved metal puller + split kangaroo pockets
        const zipTrackGeo = new THREE.BoxGeometry(0.03, 1.52, 0.02);
        const zipTrack = new THREE.Mesh(zipTrackGeo, metalHardwareMat);
        zipTrack.position.set(0, -0.09, 0.342);
        torsoRigPivot.add(zipTrack);
        geometriesToDispose.push(zipTrackGeo);

        const pullerGeo = new THREE.BoxGeometry(0.026, 0.068, 0.024);
        const puller = new THREE.Mesh(pullerGeo, metalHardwareMat);
        puller.position.set(0, 0.48, 0.356);
        puller.rotation.x = 0.22;
        torsoRigPivot.add(puller);
        geometriesToDispose.push(pullerGeo);

        ([-1, 1] as const).forEach((side) => {
          const splitShape = new THREE.Shape();
          splitShape.moveTo(0.032 * side, -0.17);
          splitShape.lineTo(0.33 * side, -0.17);
          splitShape.lineTo(0.35 * side, 0.05);
          splitShape.lineTo(0.21 * side, 0.14);
          splitShape.lineTo(0.032 * side, 0.14);
          splitShape.closePath();

          const splitGeo = new THREE.ExtrudeGeometry(splitShape, {
            depth: 0.034,
            bevelEnabled: true,
            bevelThickness: 0.012,
            bevelSize: 0.012,
            bevelSegments: 3,
          });
          const splitPocket = new THREE.Mesh(splitGeo, bodyTrimMat);
          splitPocket.position.set(0, -0.62, 0.275);
          splitPocket.castShadow = true;
          torsoRigPivot.add(splitPocket);
          geometriesToDispose.push(splitGeo);
        });
      } else {
        const pocketShape = new THREE.Shape();
        pocketShape.moveTo(-0.33, -0.17);
        pocketShape.lineTo(0.33, -0.17);
        pocketShape.lineTo(0.35, 0.05);
        pocketShape.lineTo(0.23, 0.15);
        pocketShape.lineTo(-0.23, 0.15);
        pocketShape.lineTo(-0.35, 0.05);
        pocketShape.closePath();

        const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
          depth: 0.036,
          bevelEnabled: true,
          bevelThickness: 0.013,
          bevelSize: 0.013,
          bevelSegments: 3,
        });
        const pocket = new THREE.Mesh(pocketGeo, bodyTrimMat);
        pocket.position.set(0, -0.62, 0.275);
        pocket.castShadow = true;
        torsoRigPivot.add(pocket);
        geometriesToDispose.push(pocketGeo);
      }
    }

    if (garment === 'varsity_jacket') {
      // Striped athletic stand collar + contrast leather pocket welts + metallic front snaps
      const varsityCollarGeo = new THREE.CylinderGeometry(
        topProfile.rx * 0.99,
        topProfile.rx * 1.09,
        0.135,
        38,
        1,
        true,
      );
      const varsityCollar = new THREE.Mesh(varsityCollarGeo, contrastRibMat);
      varsityCollar.position.set(0, topProfile.y + 0.04, 0);
      varsityCollar.scale.set(1, 1, topProfile.rz / topProfile.rx);
      torsoRigPivot.add(varsityCollar);
      geometriesToDispose.push(varsityCollarGeo);

      // Center placket & 6 brushed metallic snap buttons
      const snapPlacketGeo = new THREE.BoxGeometry(0.055, 1.5, 0.014);
      const snapPlacket = new THREE.Mesh(snapPlacketGeo, bodyTrimMat);
      snapPlacket.position.set(0, -0.1, 0.34);
      torsoRigPivot.add(snapPlacket);
      geometriesToDispose.push(snapPlacketGeo);

      const snapGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.014, 18);
      geometriesToDispose.push(snapGeo);
      [0.52, 0.28, 0.04, -0.2, -0.44, -0.68].forEach((sy) => {
        const snap = new THREE.Mesh(snapGeo, metalHardwareMat);
        snap.position.set(0, sy * yScale, 0.352);
        snap.rotation.x = Math.PI / 2;
        torsoRigPivot.add(snap);
      });

      // Diagonal contrast pebbled leather pocket welts
      ([-1, 1] as const).forEach((side) => {
        const weltGeo = new THREE.BoxGeometry(0.052, 0.29, 0.028);
        const welt = new THREE.Mesh(weltGeo, leatherMat);
        welt.position.set(side * 0.34, -0.49, 0.314);
        welt.rotation.z = side * 0.38;
        welt.rotation.y = side * 0.42;
        welt.castShadow = true;
        torsoRigPivot.add(welt);
        geometriesToDispose.push(weltGeo);
      });
    }

    if (garment === 'jacket' || garment === 'puffer_jacket') {
      const collarH = garment === 'puffer_jacket' ? 0.16 : 0.11;
      const bomberCollarGeo = new THREE.CylinderGeometry(
        topProfile.rx * 0.98,
        topProfile.rx * 1.07,
        collarH,
        36,
        1,
        true,
      );
      const bomberCollar = new THREE.Mesh(
        bomberCollarGeo,
        garment === 'puffer_jacket' ? bodyTrimMat : contrastRibMat,
      );
      bomberCollar.position.set(0, topProfile.y + (garment === 'puffer_jacket' ? 0.055 : 0.03), 0);
      bomberCollar.scale.set(1, 1, topProfile.rz / topProfile.rx);
      torsoRigPivot.add(bomberCollar);
      geometriesToDispose.push(bomberCollarGeo);

      const zipTrackGeo = new THREE.BoxGeometry(0.032, 1.54, 0.02);
      const zipTrack = new THREE.Mesh(zipTrackGeo, metalHardwareMat);
      zipTrack.position.set(0, -0.09, garment === 'puffer_jacket' ? 0.378 : 0.348);
      torsoRigPivot.add(zipTrack);
      geometriesToDispose.push(zipTrackGeo);

      const pullerGeo = new THREE.BoxGeometry(0.026, 0.068, 0.024);
      const puller = new THREE.Mesh(pullerGeo, metalHardwareMat);
      puller.position.set(0, 0.52, garment === 'puffer_jacket' ? 0.394 : 0.362);
      puller.rotation.x = 0.25;
      torsoRigPivot.add(puller);
      geometriesToDispose.push(pullerGeo);

      if (garment === 'puffer_jacket') {
        // Horizontal quilted puffer baffle seams wrapping chest & back
        [-0.58, -0.28, 0.02, 0.32].forEach((by) => {
          const baffleGeo = new THREE.TorusGeometry(0.625, 0.015, 8, 44);
          const baffle = new THREE.Mesh(baffleGeo, seamPipingMat);
          baffle.position.set(0, by, 0);
          baffle.rotation.x = Math.PI / 2;
          baffle.scale.set(1.03, 0.605, 1);
          torsoRigPivot.add(baffle);
          geometriesToDispose.push(baffleGeo);
        });
      }

      ([-1, 1] as const).forEach((side) => {
        const weltGeo = new THREE.BoxGeometry(0.044, 0.28, 0.024);
        const welt = new THREE.Mesh(weltGeo, contrastRibMat);
        welt.position.set(side * 0.34, -0.52, garment === 'puffer_jacket' ? 0.332 : 0.312);
        welt.rotation.z = side * 0.38;
        welt.rotation.y = side * 0.42;
        torsoRigPivot.add(welt);
        geometriesToDispose.push(weltGeo);
      });
    }

    if (garment === 'fleece') {
      const standCollarGeo = new THREE.CylinderGeometry(
        topProfile.rx * 0.99,
        topProfile.rx * 1.07,
        0.16,
        36,
        1,
        true,
      );
      const standCollar = new THREE.Mesh(standCollarGeo, contrastRibMat);
      standCollar.position.set(0, topProfile.y + 0.055, 0);
      standCollar.scale.set(1, 1, topProfile.rz / topProfile.rx);
      torsoRigPivot.add(standCollar);
      geometriesToDispose.push(standCollarGeo);

      const quarterZipGeo = new THREE.BoxGeometry(0.028, 0.48, 0.02);
      const quarterZip = new THREE.Mesh(quarterZipGeo, metalHardwareMat);
      quarterZip.position.set(0, 0.46, 0.308);
      quarterZip.rotation.x = -0.18;
      torsoRigPivot.add(quarterZip);
      geometriesToDispose.push(quarterZipGeo);
    }

    if (garment === 'overcoat') {
      // Wide tailored notched wool lapels + double-breasted horn buttons
      [-1, 1].forEach((side) => {
        const lapelShape = new THREE.Shape();
        lapelShape.moveTo(0, 0);
        lapelShape.lineTo(side * 0.22, -0.06);
        lapelShape.lineTo(side * 0.16, -0.52);
        lapelShape.lineTo(side * 0.01, -0.62);
        lapelShape.closePath();

        const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
          depth: 0.022,
          bevelEnabled: true,
          bevelThickness: 0.008,
          bevelSize: 0.008,
          bevelSegments: 2,
        });
        const lapel = new THREE.Mesh(lapelGeo, contrastRibMat);
        lapel.position.set(side * 0.03, topProfile.y - 0.02, 0.208);
        lapel.rotation.y = side * -0.26;
        lapel.rotation.x = 0.2;
        lapel.castShadow = true;
        torsoRigPivot.add(lapel);
        geometriesToDispose.push(lapelGeo);
      });

      const coatBtnGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.014, 18);
      geometriesToDispose.push(coatBtnGeo);
      [-0.1, 0.1].forEach((bx) => {
        ([
          [0.08, 0.348],
          [-0.24, 0.322],
          [-0.56, 0.324],
        ] as const).forEach(([by, bz]) => {
          const btn = new THREE.Mesh(coatBtnGeo, buttonMat);
          btn.position.set(bx, by, bz);
          btn.rotation.x = Math.PI / 2;
          torsoRigPivot.add(btn);
        });
      });
    }

    group.scale.setScalar(sizeScale);
    group.position.y = garment === 'overcoat' ? 0.14 : 0.02;
  } else if (garment === 'dress') {
    // --- SCULPTED PLEATED A-LINE DRESS ---
    const shScale = activeScan ? THREE.MathUtils.clamp(activeScan.shoulderWidthRatio, 0.86, 1.18) : 1.0;
    const lenScale = activeScan ? THREE.MathUtils.clamp(activeScan.torsoLengthRatio, 0.9, 1.12) : 1.0;
    const yScale = 0.5 + lenScale * 0.5;

    const dressProfiles: LoftProfile[] = [
      { y: -1.36 * yScale, rx: 0.86, rz: 0.44, foldAmp: 0.044, hemCurve: 0.014 },
      { y: -1.04 * yScale, rx: 0.77, rz: 0.39, foldAmp: 0.038 },
      { y: -0.72 * yScale, rx: 0.67, rz: 0.34, foldAmp: 0.028 },
      { y: -0.40 * yScale, rx: 0.56, rz: 0.285, foldAmp: 0.018 },
      { y: -0.14 * yScale, rx: 0.44, rz: 0.225, foldAmp: 0.008 }, // Defined waist cinch
      { y: 0.12 * yScale, rx: 0.495 * shScale, rz: 0.265, zOffset: 0.012, foldAmp: 0.004 },
      { y: 0.36 * yScale, rx: 0.535 * shScale, rz: 0.265, zOffset: 0.014, foldAmp: 0.002 },
      { y: 0.52 * yScale, rx: 0.52 * shScale, rz: 0.23, foldAmp: 0.001, shoulderDrop: 0.042 },
      {
        y: 0.67 * yScale,
        rx: 0.415 * shScale,
        rz: 0.19,
        frontNeckDip: 0.088,
        backNeckRise: 0.016,
        shoulderDrop: 0.05,
      },
      {
        y: 0.76 * yScale,
        rx: 0.215,
        rz: 0.155,
        frontNeckDip: 0.145,
        backNeckRise: 0.032,
        shoulderDrop: 0.022,
      },
    ];

    const { frontMesh, backMesh } = createFrontBackLoftPair(
      dressProfiles,
      { halfW: 0.88, yMin: -1.34 * yScale, yMax: 0.64 * yScale },
      frontMaterial,
      backMaterial,
      54,
      10,
      0.94,
    );
    torsoRigPivot.add(frontMesh, backMesh);
    frontPrintMeshes.push(frontMesh);
    backPrintMeshes.push(backMesh);
    geometriesToDispose.push(frontMesh.geometry, backMesh.geometry);

    const topProfile = dressProfiles[dressProfiles.length - 1];
    addHollowNeckInterior(
      topProfile.y,
      topProfile.rx,
      topProfile.rz,
      topProfile.frontNeckDip ?? 0.14,
      topProfile.backNeckRise ?? 0.03,
      false,
    );

    // Waist seam belt piping
    const waistSeamGeo = new THREE.TorusGeometry(0.445, 0.014, 10, 44);
    const waistSeam = new THREE.Mesh(waistSeamGeo, seamPipingMat);
    waistSeam.position.set(0, -0.14 * yScale, 0);
    waistSeam.rotation.x = Math.PI / 2;
    waistSeam.scale.set(1, 0.51, 1);
    torsoRigPivot.add(waistSeam);
    geometriesToDispose.push(waistSeamGeo);

    // Skirt inner hem shadow lining
    const skirtInnerGeo = new THREE.CylinderGeometry(0.75, 0.84, 0.34, 40, 1, true);
    const skirtInner = new THREE.Mesh(skirtInnerGeo, innerLiningMat);
    skirtInner.position.set(0, -1.18 * yScale, 0);
    skirtInner.scale.set(1, 1, 0.51);
    torsoRigPivot.add(skirtInner);
    geometriesToDispose.push(skirtInnerGeo);

    const skirtCapGeo = new THREE.CircleGeometry(0.74, 34);
    const skirtCap = new THREE.Mesh(skirtCapGeo, deepShadowMat);
    skirtCap.position.set(0, -1.01 * yScale, 0);
    skirtCap.rotation.x = Math.PI / 2;
    skirtCap.scale.set(1, 0.51, 1);
    torsoRigPivot.add(skirtCap);
    interiorShadowCaps.push(skirtCap);
    geometriesToDispose.push(skirtCapGeo);

    addTailoredSleeves(
      0.51 * shScale,
      0.52 * yScale,
      'short',
      0.88,
      false,
      true,
      false,
    );

    group.scale.setScalar(sizeScale);
    group.position.y = 0.22;
  } else if (garment === 'skirt') {
    // --- HIGH-WAIST KNIFE-PLEATED A-LINE SKIRT ---
    const skirtProfiles: LoftProfile[] = [
      { y: -1.08, rx: 0.85, rz: 0.44, foldAmp: 0.045, hemCurve: 0.01 },
      { y: -0.78, rx: 0.76, rz: 0.39, foldAmp: 0.036 },
      { y: -0.44, rx: 0.66, rz: 0.34, foldAmp: 0.026 },
      { y: -0.10, rx: 0.56, rz: 0.29, foldAmp: 0.016 },
      { y: 0.22, rx: 0.48, rz: 0.255, foldAmp: 0.004 },
      { y: 0.44, rx: 0.46, rz: 0.245, foldAmp: 0.001 },
    ];

    const { frontMesh, backMesh } = createFrontBackLoftPair(
      skirtProfiles,
      { halfW: 0.86, yMin: -1.06, yMax: 0.44 },
      frontMaterial,
      backMaterial,
      56,
      12,
      0.95,
    );
    torsoRigPivot.add(frontMesh, backMesh);
    frontPrintMeshes.push(frontMesh);
    backPrintMeshes.push(backMesh);
    geometriesToDispose.push(frontMesh.geometry, backMesh.geometry);

    addHollowNeckInterior(0.44, 0.45, 0.24, 0.015, 0.01);

    const waistbandGeo = new THREE.TorusGeometry(0.455, 0.03, 12, 42);
    const waistband = new THREE.Mesh(waistbandGeo, contrastRibMat);
    waistband.position.y = 0.44;
    waistband.rotation.x = Math.PI / 2;
    waistband.scale.set(1, 0.54, 1);
    torsoRigPivot.add(waistband);
    geometriesToDispose.push(waistbandGeo);

    const yokeStitchGeo = new THREE.TorusGeometry(0.48, 0.005, 8, 44);
    const yokeStitch = new THREE.Mesh(yokeStitchGeo, seamPipingMat);
    yokeStitch.position.y = 0.22;
    yokeStitch.rotation.x = Math.PI / 2;
    yokeStitch.scale.set(1, 0.53, 1);
    torsoRigPivot.add(yokeStitch);
    geometriesToDispose.push(yokeStitchGeo);

    const skirtHemLiningGeo = new THREE.CylinderGeometry(0.74, 0.83, 0.34, 40, 1, true);
    const skirtHemLining = new THREE.Mesh(skirtHemLiningGeo, innerLiningMat);
    skirtHemLining.position.set(0, -0.90, 0);
    skirtHemLining.scale.set(1, 1, 0.51);
    torsoRigPivot.add(skirtHemLining);
    geometriesToDispose.push(skirtHemLiningGeo);

    const skirtCapGeo = new THREE.CircleGeometry(0.73, 32);
    const skirtCap = new THREE.Mesh(skirtCapGeo, deepShadowMat);
    skirtCap.position.set(0, -0.73, 0);
    skirtCap.rotation.x = Math.PI / 2;
    skirtCap.scale.set(1, 0.51, 1);
    torsoRigPivot.add(skirtCap);
    interiorShadowCaps.push(skirtCap);
    geometriesToDispose.push(skirtCapGeo);

    group.scale.setScalar(0.95 * sizeScale);
    group.position.y = 0.34;
  } else if (
    garment === 'pant' ||
    garment === 'shorts' ||
    garment === 'jeans' ||
    garment === 'cargo_pants' ||
    garment === 'joggers' ||
    garment === 'sweatpants'
  ) {
    const isShorts = garment === 'shorts';
    const isJeans = garment === 'jeans';
    const isCargo = garment === 'cargo_pants';
    const isJoggers = garment === 'joggers';
    const isSweatpants = garment === 'sweatpants';
    const hipW = 0.5;
    const hipZ = 0.27;
    const legRx = isShorts ? 0.235 : isSweatpants || isCargo ? 0.238 : isJoggers ? 0.215 : 0.22;

    const waistProfiles: LoftProfile[] = [
      { y: -0.18, rx: 0.5, rz: 0.27, foldAmp: 0.01 },
      { y: 0.06, rx: 0.51, rz: 0.27, foldAmp: 0.008 },
      { y: 0.3, rx: 0.49, rz: 0.26, foldAmp: 0.005 },
      { y: 0.44, rx: 0.47, rz: 0.25, foldAmp: 0.002 },
    ];

    const waistBuilder = createFrontBackLoftPair(
      waistProfiles,
      { halfW: hipW, yMin: -0.18, yMax: 0.45 },
      bodyTrimMat,
      bodyTrimMat,
      38,
    );
    torsoRigPivot.add(waistBuilder.frontMesh, waistBuilder.backMesh);
    geometriesToDispose.push(waistBuilder.frontMesh.geometry, waistBuilder.backMesh.geometry);

    addHollowNeckInterior(0.44, 0.45, 0.24, 0.02, 0.01);

    const waistbandGeo = new THREE.TorusGeometry(0.46, isJoggers || isSweatpants ? 0.042 : 0.032, 12, 42);
    const waistband = new THREE.Mesh(
      waistbandGeo,
      isJoggers || isSweatpants ? contrastRibMat : bodyTrimMat,
    );
    waistband.position.y = 0.44;
    waistband.rotation.x = Math.PI / 2;
    waistband.scale.set(1, 0.55, 1);
    torsoRigPivot.add(waistband);
    geometriesToDispose.push(waistbandGeo);

    if (isJoggers || isSweatpants) {
      // Braided waist drawstrings + metal aglets
      ([-1, 1] as const).forEach((side) => {
        const cordCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.042, 0.42, 0.255),
          new THREE.Vector3(side * 0.068, 0.26, 0.278),
          new THREE.Vector3(side * 0.056, 0.11, 0.28),
        ]);
        const cordGeo = new THREE.TubeGeometry(cordCurve, 12, 0.0095, 8, false);
        const cord = new THREE.Mesh(cordGeo, buttonMat);
        torsoRigPivot.add(cord);
        geometriesToDispose.push(cordGeo);

        const agletGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.036, 10);
        const aglet = new THREE.Mesh(agletGeo, metalHardwareMat);
        aglet.position.set(side * 0.056, 0.092, 0.28);
        torsoRigPivot.add(aglet);
        geometriesToDispose.push(agletGeo);
      });
    } else {
      const loopGeo = new THREE.BoxGeometry(0.025, 0.095, 0.022);
      geometriesToDispose.push(loopGeo);
      [-0.36, -0.15, 0.15, 0.36].forEach((lx) => {
        const loop = new THREE.Mesh(loopGeo, bodyTrimMat);
        loop.position.set(lx, 0.42, 0.24);
        torsoRigPivot.add(loop);
      });

      const topBtnGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.015, 18);
      const topBtn = new THREE.Mesh(topBtnGeo, metalHardwareMat);
      topBtn.position.set(0, 0.42, 0.26);
      topBtn.rotation.x = Math.PI / 2;
      torsoRigPivot.add(topBtn);
      geometriesToDispose.push(topBtnGeo);
    }

    if (isJeans || isCargo) {
      // J-stitch front fly seam + jeans copper rivets & back pentagonal denim pockets
      const flyCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, 0.39, 0.26),
        new THREE.Vector3(0.02, 0.16, 0.276),
        new THREE.Vector3(-0.015, 0.10, 0.268),
      ]);
      const flyGeo = new THREE.TubeGeometry(flyCurve, 12, 0.0046, 6, false);
      const fly = new THREE.Mesh(flyGeo, seamPipingMat);
      torsoRigPivot.add(fly);
      geometriesToDispose.push(flyGeo);

      if (isJeans) {
        const rivetGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.01, 12);
        geometriesToDispose.push(rivetGeo);
        [-0.39, -0.22, 0.22, 0.39].forEach((rx) => {
          const rivet = new THREE.Mesh(rivetGeo, metalHardwareMat);
          rivet.position.set(rx, 0.28, 0.232);
          rivet.rotation.x = Math.PI / 2;
          torsoRigPivot.add(rivet);
        });

        // Twin rear pentagonal stitched denim patch pockets
        const backPocketShape = new THREE.Shape();
        backPocketShape.moveTo(-0.11, 0.10);
        backPocketShape.lineTo(0.11, 0.10);
        backPocketShape.lineTo(0.10, -0.08);
        backPocketShape.lineTo(0, -0.14);
        backPocketShape.lineTo(-0.10, -0.08);
        backPocketShape.closePath();
        const backPocketGeo = new THREE.ExtrudeGeometry(backPocketShape, {
          depth: 0.014,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.004,
          bevelSegments: 2,
        });
        geometriesToDispose.push(backPocketGeo);
        ([-1, 1] as const).forEach((side) => {
          const bp = new THREE.Mesh(backPocketGeo, bodyTrimMat);
          bp.position.set(side * 0.22, 0.11, -0.252);
          bp.rotation.y = Math.PI - side * 0.22;
          torsoRigPivot.add(bp);
        });
      }
    }

    const hipY = -0.14;
    leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.23, hipY, 0);
    rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.23, hipY, 0);
    bodyPivot.add(leftLegPivot, rightLegPivot);

    ([-1, 1] as const).forEach((side) => {
      const legPivot = side === -1 ? leftLegPivot! : rightLegPivot!;
      const hipOrigin = new THREE.Vector3(side * 0.23, hipY, 0);
      const legPts = (
        isShorts
          ? [
              new THREE.Vector3(side * 0.23, -0.14, 0),
              new THREE.Vector3(side * 0.24, -0.44, 0.008),
              new THREE.Vector3(side * 0.245, -0.76, 0.01),
            ]
          : [
              new THREE.Vector3(side * 0.23, -0.14, 0),
              new THREE.Vector3(side * 0.24, -0.62, 0.01),
              new THREE.Vector3(side * 0.25, -1.12, 0),
              new THREE.Vector3(side * 0.25, -1.56, 0.01),
            ]
      ).map((p) => p.sub(hipOrigin));

      const endRad = isShorts
        ? 0.215
        : isJoggers
          ? 0.122
          : isSweatpants
            ? 0.192
            : isCargo
              ? 0.184
              : 0.165;
      const { mesh: leg } = createSculptedTube(
        legPts,
        { startRx: legRx, startRz: hipZ * 0.82, endRx: endRad, endRz: endRad },
        bodyTrimMat,
        isShorts ? 14 : 24,
        26,
        isSweatpants || isJeans ? 0.012 : 0.008,
      );
      legPivot.add(leg);
      geometriesToDispose.push(leg.geometry);

      if (isCargo) {
        // Extruded 3D bellows thigh cargo pocket + bevelled flap + snap studs
        const cargoPocketGeo = new THREE.BoxGeometry(0.085, 0.34, 0.24);
        const cargoPocket = new THREE.Mesh(cargoPocketGeo, bodyTrimMat);
        cargoPocket.position.set(side * 0.228, -0.46, 0.018);
        cargoPocket.rotation.z = side * -0.025;
        cargoPocket.castShadow = true;
        legPivot.add(cargoPocket);
        geometriesToDispose.push(cargoPocketGeo);

        const flapGeo = new THREE.BoxGeometry(0.094, 0.082, 0.252);
        const flap = new THREE.Mesh(flapGeo, contrastRibMat);
        flap.position.set(side * 0.234, -0.32, 0.018);
        flap.rotation.z = side * -0.04;
        flap.castShadow = true;
        legPivot.add(flap);
        geometriesToDispose.push(flapGeo);
      }

      const cuffY = (isShorts ? -0.76 : -1.56) - hipY;
      const cuffX = (isShorts ? side * 0.245 : side * 0.25) - side * 0.23;
      const cuffGeo = new THREE.TorusGeometry(
        endRad,
        isJoggers ? 0.036 : 0.015,
        10,
        28,
      );
      const cuff = new THREE.Mesh(
        cuffGeo,
        isJoggers ? contrastRibMat : bodyTrimMat,
      );
      cuff.position.set(cuffX, cuffY, 0.01);
      cuff.rotation.x = Math.PI / 2;
      legPivot.add(cuff);
      geometriesToDispose.push(cuffGeo);

      const ankleTunnelGeo = new THREE.CylinderGeometry(endRad * 0.94, endRad * 0.92, 0.22, 24, 1, true);
      const ankleTunnel = new THREE.Mesh(ankleTunnelGeo, innerLiningMat);
      ankleTunnel.position.set(cuffX, cuffY + 0.11, 0.01);
      legPivot.add(ankleTunnel);
      geometriesToDispose.push(ankleTunnelGeo);
    });

    const thighProfiles: LoftProfile[] = isShorts
      ? [
          { y: -0.74 - hipY, rx: 0.244, rz: 0.244 },
          { y: -0.45 - hipY, rx: 0.252, rz: 0.252 },
          { y: -0.19 - hipY, rx: 0.262, rz: 0.262 },
        ]
      : [
          { y: -1.1 - hipY, rx: isSweatpants ? 0.222 : 0.208, rz: isSweatpants ? 0.222 : 0.208 },
          { y: -0.7 - hipY, rx: isSweatpants ? 0.238 : 0.228, rz: isSweatpants ? 0.238 : 0.228 },
          { y: -0.22 - hipY, rx: 0.248, rz: 0.248 },
        ];
    const thighPair = createFrontBackLoftPair(
      thighProfiles,
      { halfW: 0.24, yMin: (isShorts ? -0.72 : -1.06) - hipY, yMax: (isShorts ? -0.21 : -0.24) - hipY },
      frontMaterial,
      backMaterial,
      26,
      5,
      1.0,
    );
    thighPair.frontMesh.position.set(0.013, 0, 0.008);
    thighPair.backMesh.position.set(0.013, 0, 0.004);
    rightLegPivot.add(thighPair.frontMesh, thighPair.backMesh);
    frontPrintMeshes.push(thighPair.frontMesh);
    backPrintMeshes.push(thighPair.backMesh);
    geometriesToDispose.push(thighPair.frontMesh.geometry, thighPair.backMesh.geometry);

    group.scale.setScalar(0.92 * sizeScale);
    group.position.y = isShorts ? 0.32 : 0.48;
  } else if (garment === 'beanie') {
    // --- FISHERMAN RIBBED KNIT BEANIE ---
    const domeRx = 0.52;
    const domeRz = 0.56;
    const frontDomeGeo = new THREE.SphereGeometry(domeRx, 32, 20, 0, Math.PI, 0, Math.PI * 0.5);
    const frontDome = new THREE.Mesh(frontDomeGeo, frontMaterial);
    frontDome.position.set(0, 0.03, 0);
    frontDome.scale.set(1, 1.15, domeRz / domeRx);
    frontDome.userData.printableSide = 'front' satisfies DesignSide;
    frontDome.castShadow = true;
    torsoRigPivot.add(frontDome);
    frontPrintMeshes.push(frontDome);

    const backDomeGeo = new THREE.SphereGeometry(domeRx, 32, 20, Math.PI, Math.PI, 0, Math.PI * 0.5);
    const backDome = new THREE.Mesh(backDomeGeo, backMaterial);
    backDome.position.set(0, 0.03, 0);
    backDome.scale.set(1, 1.15, domeRz / domeRx);
    backDome.userData.printableSide = 'back' satisfies DesignSide;
    backDome.castShadow = true;
    torsoRigPivot.add(backDome);
    backPrintMeshes.push(backDome);

    const innerDomeGeo = new THREE.SphereGeometry(domeRx * 0.96, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const innerDome = new THREE.Mesh(innerDomeGeo, innerLiningMat);
    innerDome.position.set(0, 0.03, 0);
    innerDome.scale.set(1, 1.12, domeRz / domeRx);
    torsoRigPivot.add(innerDome);
    geometriesToDispose.push(frontDomeGeo, backDomeGeo, innerDomeGeo);

    const cuffBandGeo = new THREE.TorusGeometry(domeRx * 0.99, 0.084, 16, 40);
    const cuffBand = new THREE.Mesh(cuffBandGeo, contrastRibMat);
    cuffBand.position.set(0, -0.02, 0);
    cuffBand.rotation.x = Math.PI / 2;
    cuffBand.scale.set(1, domeRz / domeRx, 1.32);
    cuffBand.castShadow = true;
    torsoRigPivot.add(cuffBand);
    geometriesToDispose.push(cuffBandGeo);

    const pomGeo = new THREE.SphereGeometry(0.11, 18, 14);
    const pom = new THREE.Mesh(pomGeo, contrastRibMat);
    pom.position.set(0, 0.65, 0);
    pom.castShadow = true;
    torsoRigPivot.add(pom);
    geometriesToDispose.push(pomGeo);

    group.position.y = -0.18;
    group.scale.setScalar(1.06);
  } else if (garment === 'scarf') {
    // --- DRAPED WINTER WOOL SCARF ---
    const neckLoopGeo = new THREE.TorusGeometry(0.28, 0.11, 16, 36);
    const neckLoop = new THREE.Mesh(neckLoopGeo, contrastRibMat);
    neckLoop.position.set(0, 0.34, 0.01);
    neckLoop.rotation.x = Math.PI * 0.44;
    neckLoop.scale.set(1.05, 1.12, 1.28);
    neckLoop.castShadow = true;
    bodyPivot.add(neckLoop);
    geometriesToDispose.push(neckLoopGeo);

    const frontTailGroup = new THREE.Group();
    frontTailGroup.position.set(0.11, -0.1, 0.278);
    frontTailGroup.rotation.z = 0.07;
    frontTailGroup.rotation.x = 0.02;
    bodyPivot.add(frontTailGroup);

    const frontTailBodyGeo = new THREE.BoxGeometry(0.32, 0.88, 0.042);
    const frontTailBody = new THREE.Mesh(frontTailBodyGeo, bodyTrimMat);
    frontTailBody.castShadow = true;
    frontTailGroup.add(frontTailBody);

    const frontTailPrintGeo = new THREE.PlaneGeometry(0.31, 0.84, 8, 12);
    const frontTailPrint = new THREE.Mesh(frontTailPrintGeo, frontMaterial);
    frontTailPrint.position.set(0, 0, 0.025);
    frontTailPrint.userData.printableSide = 'front' satisfies DesignSide;
    frontTailGroup.add(frontTailPrint);
    frontPrintMeshes.push(frontTailPrint);
    geometriesToDispose.push(frontTailBodyGeo, frontTailPrintGeo);

    const backTailGroup = new THREE.Group();
    backTailGroup.position.set(-0.11, -0.04, -0.268);
    backTailGroup.rotation.z = -0.06;
    bodyPivot.add(backTailGroup);

    const backTailBodyGeo = new THREE.BoxGeometry(0.32, 0.78, 0.042);
    const backTailBody = new THREE.Mesh(backTailBodyGeo, bodyTrimMat);
    backTailBody.castShadow = true;
    backTailGroup.add(backTailBody);

    const backTailPrintGeo = new THREE.PlaneGeometry(0.31, 0.74, 8, 12);
    backTailPrintGeo.rotateY(Math.PI);
    const backTailPrint = new THREE.Mesh(backTailPrintGeo, backMaterial);
    backTailPrint.position.set(0, 0, -0.025);
    backTailPrint.userData.printableSide = 'back' satisfies DesignSide;
    backTailGroup.add(backTailPrint);
    backPrintMeshes.push(backTailPrint);
    geometriesToDispose.push(backTailBodyGeo, backTailPrintGeo);

    // Woven fringe tassels at tips
    const tasselGeo = new THREE.CylinderGeometry(0.01, 0.008, 0.12, 8);
    geometriesToDispose.push(tasselGeo);
    for (let i = -3; i <= 3; i++) {
      const ft = new THREE.Mesh(tasselGeo, contrastRibMat);
      ft.position.set(i * 0.042, -0.49, 0);
      frontTailGroup.add(ft);
      const bt = new THREE.Mesh(tasselGeo, contrastRibMat);
      bt.position.set(i * 0.042, -0.44, 0);
      backTailGroup.add(bt);
    }

    group.position.y = -0.06;
    group.scale.setScalar(1.04);
  } else if (garment === 'phone') {
    // --- PARAMETRIC 128-MODEL SMARTPHONE CASE (BAR / FLIP / FOLD) ---
    const phoneSpec = getPhoneCaseModel(extraAssets?.phoneModelId);
    const caseW = 0.72 * phoneSpec.widthScale;
    const caseH = 1.48 * phoneSpec.heightScale;
    const caseDepth = 0.095;
    const caseBevelZ = 0.018;
    const caseHalfZ = caseDepth * 0.5 + caseBevelZ;
    const radius = phoneSpec.cornerRadius;

    const lensGlassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#090C16'),
      roughness: 0.05,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    materialsToDispose.push(lensGlassMat);

    const addCameraLensAt = (
      lx: number,
      ly: number,
      lz: number,
      ringRadius = 0.048,
    ) => {
      const ringGeo = new THREE.TorusGeometry(ringRadius, ringRadius * 0.22, 12, 24);
      const glassGeo = new THREE.CylinderGeometry(
        ringRadius * 0.85,
        ringRadius * 0.85,
        0.018,
        22,
      );
      geometriesToDispose.push(ringGeo, glassGeo);

      const ring = new THREE.Mesh(ringGeo, metalHardwareMat);
      ring.position.set(lx, ly, lz);
      bodyPivot.add(ring);

      const glass = new THREE.Mesh(glassGeo, lensGlassMat);
      glass.rotation.x = Math.PI / 2;
      glass.position.set(lx, ly, lz - 0.002);
      bodyPivot.add(glass);
    };

    const addCameraModuleForLayout = (
      camCenterX: number,
      camCenterY: number,
      baseZ: number,
    ) => {
      if (phoneSpec.cameraLayout === 'visor_bar') {
        const barW = Math.min(caseW * 0.82, 0.58);
        const barH = 0.22;
        const barShape = createRoundedRectShape(barW, barH, 0.065);
        const barGeo = new THREE.ExtrudeGeometry(barShape, {
          depth: 0.032,
          bevelEnabled: true,
          bevelThickness: 0.008,
          bevelSize: 0.008,
          bevelSegments: 3,
        });
        const barMesh = new THREE.Mesh(barGeo, brushedSteelMat);
        barMesh.position.set(0, camCenterY, baseZ);
        barMesh.castShadow = true;
        bodyPivot.add(barMesh);
        geometriesToDispose.push(barGeo);

        const count = Math.max(1, Math.min(3, phoneSpec.lensCount));
        const spacing = barW * 0.25;
        const startX = -((count - 1) * spacing) * 0.5 - (count === 1 ? barW * 0.22 : 0.04);
        for (let i = 0; i < count; i++) {
          addCameraLensAt(startX + i * spacing, camCenterY, baseZ + 0.038, 0.042);
        }
      } else if (phoneSpec.cameraLayout === 'circle_halo') {
        const haloR = phoneSpec.formFactor === 'flip' ? 0.115 : 0.19;
        const haloCylGeo = new THREE.CylinderGeometry(haloR, haloR * 1.03, 0.034, 32);
        const haloRingGeo = new THREE.TorusGeometry(haloR * 0.96, 0.014, 14, 36);
        geometriesToDispose.push(haloCylGeo, haloRingGeo);

        const haloCyl = new THREE.Mesh(haloCylGeo, brushedSteelMat);
        haloCyl.rotation.x = Math.PI / 2;
        haloCyl.position.set(camCenterX, camCenterY, baseZ + 0.016);
        haloCyl.castShadow = true;
        bodyPivot.add(haloCyl);

        const haloRing = new THREE.Mesh(haloRingGeo, metalHardwareMat);
        haloRing.position.set(camCenterX, camCenterY, baseZ + 0.034);
        bodyPivot.add(haloRing);

        const rOff = haloR * 0.44;
        const lensPts: [number, number][] =
          phoneSpec.lensCount >= 4
            ? [
                [-rOff, rOff * 0.55],
                [rOff, rOff * 0.55],
                [-rOff, -rOff * 0.55],
                [rOff, -rOff * 0.55],
              ]
            : phoneSpec.lensCount === 3
              ? [
                  [0, rOff * 0.68],
                  [-rOff * 0.72, -rOff * 0.48],
                  [rOff * 0.72, -rOff * 0.48],
                ]
              : phoneSpec.lensCount === 2
                ? [
                    [-rOff * 0.65, 0],
                    [rOff * 0.65, 0],
                  ]
                : [[0, 0]];
        lensPts.forEach(([ox, oy]) => {
          addCameraLensAt(
            camCenterX + ox,
            camCenterY + oy,
            baseZ + 0.038,
            phoneSpec.formFactor === 'flip' ? 0.026 : 0.034,
          );
        });
      } else if (phoneSpec.cameraLayout === 'vertical_stack') {
        const count = Math.max(1, Math.min(4, phoneSpec.lensCount));
        const pillW = 0.145;
        const pillH = Math.max(0.16, count * 0.088 + 0.04);
        const pillShape = createRoundedRectShape(pillW, pillH, 0.068);
        const pillGeo = new THREE.ExtrudeGeometry(pillShape, {
          depth: 0.028,
          bevelEnabled: true,
          bevelThickness: 0.007,
          bevelSize: 0.007,
          bevelSegments: 3,
        });
        const pillMesh = new THREE.Mesh(pillGeo, brushedSteelMat);
        pillMesh.position.set(camCenterX, camCenterY, baseZ);
        pillMesh.castShadow = true;
        bodyPivot.add(pillMesh);
        geometriesToDispose.push(pillGeo);

        const stepY = pillH / (count + 0.6);
        const topY = camCenterY + ((count - 1) * stepY) * 0.5;
        for (let i = 0; i < count; i++) {
          addCameraLensAt(camCenterX, topY - i * stepY, baseZ + 0.034, 0.033);
        }
      } else {
        // iPhone Pro Triangle camera square
        const camBumpShape = createRoundedRectShape(0.30, 0.32, 0.055);
        const camBumpGeo = new THREE.ExtrudeGeometry(camBumpShape, {
          depth: 0.032,
          bevelEnabled: true,
          bevelThickness: 0.008,
          bevelSize: 0.008,
          bevelSegments: 3,
        });
        const camBump = new THREE.Mesh(camBumpGeo, brushedSteelMat);
        camBump.position.set(camCenterX, camCenterY, baseZ);
        camBump.castShadow = true;
        bodyPivot.add(camBump);
        geometriesToDispose.push(camBumpGeo);

        [
          [camCenterX - 0.068, camCenterY + 0.068],
          [camCenterX - 0.068, camCenterY - 0.068],
          [camCenterX + 0.068, camCenterY],
        ].forEach(([lx, ly]) => {
          addCameraLensAt(lx, ly, baseZ + 0.038, 0.046);
        });
      }
    };

    if (phoneSpec.formFactor === 'flip') {
      // Clamshell Hinged Flip Case (Z Flip / Razr / Mix Flip / Pocket 2 / N3 Flip)
      const halfH = caseH * 0.478;
      const gapY = caseH * 0.256;

      const topShape = createRoundedRectShape(caseW, halfH, radius);
      const topGeo = new THREE.ExtrudeGeometry(topShape, {
        depth: caseDepth,
        bevelEnabled: true,
        bevelThickness: caseBevelZ,
        bevelSize: 0.015,
        bevelSegments: 4,
        curveSegments: 16,
      });
      topGeo.center();
      const topShell = new THREE.Mesh(topGeo, bodyTrimMat);
      topShell.position.set(0, gapY, 0);
      topShell.castShadow = true;
      topShell.receiveShadow = true;
      bodyPivot.add(topShell);
      geometriesToDispose.push(topGeo);

      const botShape = createRoundedRectShape(caseW, halfH, radius);
      const botGeo = new THREE.ExtrudeGeometry(botShape, {
        depth: caseDepth,
        bevelEnabled: true,
        bevelThickness: caseBevelZ,
        bevelSize: 0.015,
        bevelSegments: 4,
        curveSegments: 16,
      });
      botGeo.center();
      const botShell = new THREE.Mesh(botGeo, bodyTrimMat);
      botShell.position.set(0, -gapY, 0);
      botShell.castShadow = true;
      botShell.receiveShadow = true;
      bodyPivot.add(botShell);
      geometriesToDispose.push(botGeo);

      // Center horizontal metallic barrel hinge
      const hingeGeo = new THREE.CylinderGeometry(0.032, 0.032, caseW + 0.03, 18);
      hingeGeo.rotateZ(Math.PI / 2);
      const hinge = new THREE.Mesh(hingeGeo, metalHardwareMat);
      hinge.position.set(0, 0, 0);
      hinge.castShadow = true;
      bodyPivot.add(hinge);
      geometriesToDispose.push(hingeGeo);

      // Cover screen glass window in top shell (+Z)
      const coverW = caseW * 0.84;
      const coverH = halfH * 0.78;
      const coverShape = createRoundedRectShape(coverW, coverH, 0.065);
      const coverGeo = new THREE.ExtrudeGeometry(coverShape, {
        depth: 0.008,
        bevelEnabled: false,
      });
      coverGeo.center();
      const coverScreen = new THREE.Mesh(coverGeo, lensGlassMat);
      coverScreen.position.set(0, gapY, caseHalfZ + 0.002);
      bodyPivot.add(coverScreen);
      geometriesToDispose.push(coverGeo);

      addCameraModuleForLayout(
        phoneSpec.cameraLayout === 'circle_halo' ? 0 : -caseW * 0.24,
        gapY + halfH * 0.14,
        caseDepth * 0.5 + 0.016,
      );

      // Exterior artwork print plate sits cleanly on the lower hinged half (+Z)
      const frontPlateGeo = new THREE.PlaneGeometry(caseW * 0.88, halfH * 0.86, 8, 8);
      const frontPlate = new THREE.Mesh(frontPlateGeo, frontMaterial);
      frontPlate.position.set(0, -gapY, caseHalfZ + 0.012);
      frontPlate.userData.printableSide = 'front' satisfies DesignSide;
      bodyPivot.add(frontPlate);
      frontPrintMeshes.push(frontPlate);
      geometriesToDispose.push(frontPlateGeo);
    } else if (phoneSpec.formFactor === 'fold') {
      // Book Fold / Tri-Fold Protective Chassis (Z Fold / Pixel Fold / Open / Mate XT)
      const shellShape = createRoundedRectShape(caseW, caseH, radius);
      const shellGeo = new THREE.ExtrudeGeometry(shellShape, {
        depth: caseDepth,
        bevelEnabled: true,
        bevelThickness: caseBevelZ,
        bevelSize: 0.016,
        bevelSegments: 4,
        curveSegments: 16,
      });
      shellGeo.center();
      const shell = new THREE.Mesh(shellGeo, bodyTrimMat);
      shell.castShadow = true;
      shell.receiveShadow = true;
      bodyPivot.add(shell);
      geometriesToDispose.push(shellGeo);

      // Vertical left metallic spine hinge barrel
      const spineGeo = new THREE.CylinderGeometry(0.036, 0.036, caseH * 0.94, 20);
      const spine = new THREE.Mesh(spineGeo, metalHardwareMat);
      spine.position.set(-(caseW * 0.5 + 0.02), 0, 0);
      spine.castShadow = true;
      bodyPivot.add(spine);
      geometriesToDispose.push(spineGeo);

      if (phoneSpec.isTriFold) {
        const triFoldSeamGeo = new THREE.BoxGeometry(0.018, caseH * 0.96, caseDepth + 0.042);
        const triFoldSeam = new THREE.Mesh(triFoldSeamGeo, metalHardwareMat);
        triFoldSeam.position.set(caseW * 0.16, 0, 0);
        bodyPivot.add(triFoldSeam);
        geometriesToDispose.push(triFoldSeamGeo);
      }

      const camX =
        phoneSpec.cameraLayout === 'circle_halo'
          ? 0
          : phoneSpec.cameraLayout === 'visor_bar'
            ? 0
            : -caseW * 0.28;
      addCameraModuleForLayout(camX, caseH * 0.29, caseDepth * 0.5 + 0.016);

      // Wide rear print canvas clearly below camera module
      const frontPlateGeo = new THREE.PlaneGeometry(caseW * 0.88, caseH * 0.58, 8, 8);
      const frontPlate = new THREE.Mesh(frontPlateGeo, frontMaterial);
      frontPlate.position.set(0, -caseH * 0.15, caseHalfZ + 0.012);
      frontPlate.userData.printableSide = 'front' satisfies DesignSide;
      bodyPivot.add(frontPlate);
      frontPrintMeshes.push(frontPlate);
      geometriesToDispose.push(frontPlateGeo);
    } else {
      // Standard Bar / Pro / Ultra Case
      const shellShape = createRoundedRectShape(caseW, caseH, radius);
      const shellGeo = new THREE.ExtrudeGeometry(shellShape, {
        depth: caseDepth,
        bevelEnabled: true,
        bevelThickness: caseBevelZ,
        bevelSize: 0.016,
        bevelSegments: 4,
        curveSegments: 16,
      });
      shellGeo.center();
      const shell = new THREE.Mesh(shellGeo, bodyTrimMat);
      shell.castShadow = true;
      shell.receiveShadow = true;
      bodyPivot.add(shell);
      geometriesToDispose.push(shellGeo);

      const camX =
        phoneSpec.cameraLayout === 'circle_halo' ||
        phoneSpec.cameraLayout === 'visor_bar'
          ? 0
          : phoneSpec.cameraLayout === 'vertical_stack'
            ? -caseW * 0.28
            : -caseW * 0.21;
      addCameraModuleForLayout(camX, caseH * 0.31, caseDepth * 0.5 + 0.016);

      // Exterior artwork print plate cleanly below camera module (+Z)
      const printW = caseW * 0.90;
      const printH = caseH * 0.62;
      const frontPlateGeo = new THREE.PlaneGeometry(printW, printH, 8, 8);
      const frontPlate = new THREE.Mesh(frontPlateGeo, frontMaterial);
      frontPlate.position.set(0, -caseH * 0.14, caseHalfZ + 0.012);
      frontPlate.userData.printableSide = 'front' satisfies DesignSide;
      bodyPivot.add(frontPlate);
      frontPrintMeshes.push(frontPlate);
      geometriesToDispose.push(frontPlateGeo);
    }

    // Subtle interior / screen bezel face (-Z) with printable tag zone
    const screenGlassGeo = new THREE.BoxGeometry(caseW * 0.9, caseH * 0.94, 0.012);
    const screenGlass = new THREE.Mesh(screenGlassGeo, deepShadowMat);
    screenGlass.position.set(0, 0, -(caseHalfZ + 0.004));
    bodyPivot.add(screenGlass);
    geometriesToDispose.push(screenGlassGeo);

    const innerTagGeo = new THREE.PlaneGeometry(caseW * 0.76, caseH * 0.76);
    innerTagGeo.rotateY(Math.PI);
    const innerTag = new THREE.Mesh(innerTagGeo, backMaterial);
    innerTag.position.set(0, 0, -(caseHalfZ + 0.014));
    innerTag.userData.printableSide = 'back' satisfies DesignSide;
    bodyPivot.add(innerTag);
    backPrintMeshes.push(innerTag);
    geometriesToDispose.push(innerTagGeo);

    // Side tactile metal buttons
    const btnSideGeo = new THREE.BoxGeometry(0.022, 0.14, 0.034);
    geometriesToDispose.push(btnSideGeo);
    const pwrBtn = new THREE.Mesh(btnSideGeo, metalHardwareMat);
    pwrBtn.position.set(caseW * 0.5 + 0.015, 0.18, 0);
    bodyPivot.add(pwrBtn);

    const volUp = new THREE.Mesh(btnSideGeo, metalHardwareMat);
    volUp.position.set(-(caseW * 0.5 + 0.015), 0.26, 0);
    bodyPivot.add(volUp);

    const volDn = new THREE.Mesh(btnSideGeo, metalHardwareMat);
    volDn.position.set(-(caseW * 0.5 + 0.015), 0.08, 0);
    bodyPivot.add(volDn);

    group.position.y = 0.02;
    group.scale.setScalar(phoneSpec.formFactor === 'fold' ? 0.92 : 1.04);
  } else if (garment === 'lighter') {
    // --- WINDPROOF BRUSHED STEEL FLIP-TOP LIGHTER ---
    const lw = 0.72;
    const baseH = 0.68;
    const lidH = 0.34;
    const ld = 0.24;

    // Lower chassis body
    const baseShape = createRoundedRectShape(lw, baseH, 0.065);
    const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: ld,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 4,
    });
    baseGeo.center();
    const baseMesh = new THREE.Mesh(baseGeo, brushedSteelMat);
    baseMesh.position.set(0, -0.17, 0);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    bodyPivot.add(baseMesh);
    geometriesToDispose.push(baseGeo);

    // Front & Back printable brushed-metal faces outside beveled chassis
    const lighterHalfZ = ld * 0.5 + 0.018; // 0.138
    const frontPlateGeo = new THREE.PlaneGeometry(lw * 0.9, baseH * 0.88, 8, 8);
    const frontFace = new THREE.Mesh(frontPlateGeo, frontMaterial);
    frontFace.position.set(0, -0.17, lighterHalfZ + 0.012);
    frontFace.userData.printableSide = 'front' satisfies DesignSide;
    bodyPivot.add(frontFace);
    frontPrintMeshes.push(frontFace);

    const backPlateGeo = new THREE.PlaneGeometry(lw * 0.9, baseH * 0.88, 8, 8);
    backPlateGeo.rotateY(Math.PI);
    const backFace = new THREE.Mesh(backPlateGeo, backMaterial);
    backFace.position.set(0, -0.17, -(lighterHalfZ + 0.012));
    backFace.userData.printableSide = 'back' satisfies DesignSide;
    bodyPivot.add(backFace);
    backPrintMeshes.push(backFace);
    geometriesToDispose.push(frontPlateGeo, backPlateGeo);

    // Chimney windguard + flint striker wheel + wick
    const chimneyGeo = new THREE.CylinderGeometry(0.085, 0.09, 0.24, 18, 1, false);
    const chimney = new THREE.Mesh(chimneyGeo, metalHardwareMat);
    chimney.position.set(0.04, 0.26, 0);
    chimney.scale.set(1.25, 1, 0.78);
    bodyPivot.add(chimney);
    geometriesToDispose.push(chimneyGeo);

    const wheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.042, 20);
    const wheel = new THREE.Mesh(wheelGeo, brushedSteelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(-0.14, 0.25, 0);
    bodyPivot.add(wheel);
    geometriesToDispose.push(wheelGeo);

    // Emissive teardrop flame mesh (toggled smoothly by lighterOpen && lighterFlame)
    const flameGeo = new THREE.ConeGeometry(0.068, 0.24, 18);
    flameGeo.translate(0, 0.12, 0);
    const flameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFBA42'),
      emissive: new THREE.Color('#FF6A00'),
      emissiveIntensity: 3.2,
      roughness: 0.2,
      transparent: true,
      opacity: 0.92,
    });
    materialsToDispose.push(flameMat);
    geometriesToDispose.push(flameGeo);
    lighterFlameMesh = new THREE.Mesh(flameGeo, flameMat);
    lighterFlameMesh.position.set(0.06, 0.36, 0);
    lighterFlameMesh.visible = false;
    bodyPivot.add(lighterFlameMesh);

    // Hinged flip-top lid pivot at left edge [-lw/2, 0.18, 0]
    lighterLidPivot = new THREE.Group();
    lighterLidPivot.position.set(-lw * 0.48, 0.18, 0);

    const hingeGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.14, 12);
    const hingePin = new THREE.Mesh(hingeGeo, metalHardwareMat);
    hingePin.rotation.x = Math.PI / 2;
    lighterLidPivot.add(hingePin);
    geometriesToDispose.push(hingeGeo);

    const lidShape = createRoundedRectShape(lw, lidH, 0.065);
    const lidGeo = new THREE.ExtrudeGeometry(lidShape, {
      depth: ld,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 4,
    });
    lidGeo.center();
    const lidMesh = new THREE.Mesh(lidGeo, brushedSteelMat);
    lidMesh.position.set(lw * 0.48, lidH * 0.5, 0);
    lidMesh.castShadow = true;
    lighterLidPivot.add(lidMesh);
    geometriesToDispose.push(lidGeo);

    bodyPivot.add(lighterLidPivot);

    group.scale.setScalar(1.25);
    group.position.y = -0.02;
  } else if (garment === 'purse') {
    const bagW = 0.72;
    const bagH = 0.54;
    const bagD = 0.24;
    const purseBevelZ = 0.032;
    const purseHalfZ = bagD * 1.9 * 0.5 + purseBevelZ; // 0.260

    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-bagW, -bagH);
    bodyShape.lineTo(bagW, -bagH);
    bodyShape.lineTo(bagW * 0.9, bagH);
    bodyShape.lineTo(-bagW * 0.9, bagH);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: bagD * 1.9,
      bevelEnabled: true,
      bevelThickness: purseBevelZ,
      bevelSize: 0.025,
      bevelSegments: 3,
    });
    bodyGeo.center();
    const bagBody = new THREE.Mesh(bodyGeo, leatherMat);
    bagBody.castShadow = true;
    bagBody.receiveShadow = true;
    bodyPivot.add(bagBody);
    geometriesToDispose.push(bodyGeo);

    const frontPanelGeo = new THREE.PlaneGeometry(bagW * 1.62, bagH * 1.62, 16, 16);
    const frontPanel = new THREE.Mesh(frontPanelGeo, frontMaterial);
    frontPanel.position.set(0, -0.02, purseHalfZ + 0.014);
    frontPanel.userData.printableSide = 'front' satisfies DesignSide;
    frontPanel.castShadow = true;
    bodyPivot.add(frontPanel);
    frontPrintMeshes.push(frontPanel);
    geometriesToDispose.push(frontPanelGeo);

    const backPanelGeo = new THREE.PlaneGeometry(bagW * 1.62, bagH * 1.62, 16, 16);
    backPanelGeo.rotateY(Math.PI);
    const backPanel = new THREE.Mesh(backPanelGeo, backMaterial);
    backPanel.position.set(0, -0.02, -(purseHalfZ + 0.014));
    backPanel.userData.printableSide = 'back' satisfies DesignSide;
    backPanel.castShadow = true;
    bodyPivot.add(backPanel);
    backPrintMeshes.push(backPanel);
    geometriesToDispose.push(backPanelGeo);

    // Top clasp lock bar kept clear of centered print artwork
    const lockPlateGeo = new THREE.BoxGeometry(0.16, 0.09, 0.04);
    const lockPlate = new THREE.Mesh(lockPlateGeo, metalHardwareMat);
    lockPlate.position.set(0, bagH * 0.84, purseHalfZ + 0.02);
    bodyPivot.add(lockPlate);
    geometriesToDispose.push(lockPlateGeo);

    [-bagD * 0.56, bagD * 0.56].forEach((hz) => {
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.34, bagH * 0.9, hz),
        new THREE.Vector3(-0.28, bagH * 1.48, hz),
        new THREE.Vector3(0, bagH * 1.62, hz),
        new THREE.Vector3(0.28, bagH * 1.48, hz),
        new THREE.Vector3(0.34, bagH * 0.9, hz),
      ]);
      const handleGeo = new THREE.TubeGeometry(handleCurve, 24, 0.032, 12, false);
      const handle = new THREE.Mesh(handleGeo, leatherMat);
      handle.castShadow = true;
      bodyPivot.add(handle);
      geometriesToDispose.push(handleGeo);
    });

    group.position.y = -0.14;
    group.scale.setScalar(0.95);
  } else if (garment === 'tote') {
    // --- HEAVYWEIGHT 16OZ CANVAS TOTE BAG ---
    const tw = 0.68;
    const th = 0.74;
    const td = 0.18;
    const toteBevelZ = 0.024;
    const toteHalfZ = td + toteBevelZ; // 0.204

    const toteShape = new THREE.Shape();
    toteShape.moveTo(-tw * 0.9, -th);
    toteShape.lineTo(tw * 0.9, -th);
    toteShape.lineTo(tw, th);
    toteShape.lineTo(-tw, th);
    toteShape.closePath();

    const toteGeo = new THREE.ExtrudeGeometry(toteShape, {
      depth: td * 2,
      bevelEnabled: true,
      bevelThickness: toteBevelZ,
      bevelSize: 0.02,
      bevelSegments: 3,
    });
    toteGeo.center();
    const toteBody = new THREE.Mesh(toteGeo, bodyTrimMat);
    toteBody.castShadow = true;
    toteBody.receiveShadow = true;
    bodyPivot.add(toteBody);
    geometriesToDispose.push(toteGeo);

    // Top inner recess shadow strip
    const topRecessGeo = new THREE.BoxGeometry(tw * 1.88, 0.04, td * 1.75);
    const topRecess = new THREE.Mesh(topRecessGeo, deepShadowMat);
    topRecess.position.set(0, th - 0.015, 0);
    bodyPivot.add(topRecess);
    geometriesToDispose.push(topRecessGeo);

    // Printable front & back canvas panels strictly outside beveled body
    const frontPanelGeo = new THREE.PlaneGeometry(tw * 1.66, th * 1.68, 12, 12);
    const frontPanel = new THREE.Mesh(frontPanelGeo, frontMaterial);
    frontPanel.position.set(0, -0.02, toteHalfZ + 0.016);
    frontPanel.userData.printableSide = 'front' satisfies DesignSide;
    bodyPivot.add(frontPanel);
    frontPrintMeshes.push(frontPanel);

    const backPanelGeo = new THREE.PlaneGeometry(tw * 1.66, th * 1.68, 12, 12);
    backPanelGeo.rotateY(Math.PI);
    const backPanel = new THREE.Mesh(backPanelGeo, backMaterial);
    backPanel.position.set(0, -0.02, -(toteHalfZ + 0.016));
    backPanel.userData.printableSide = 'back' satisfies DesignSide;
    bodyPivot.add(backPanel);
    backPrintMeshes.push(backPanel);
    geometriesToDispose.push(frontPanelGeo, backPanelGeo);

    // Long shoulder woven webbing straps
    ([-1, 1] as const).forEach((hzSign) => {
      const hz = hzSign * (td * 0.72);
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.34, th * 0.88, hz),
        new THREE.Vector3(-0.32, th * 1.56, hz),
        new THREE.Vector3(0, th * 1.78, hz),
        new THREE.Vector3(0.32, th * 1.56, hz),
        new THREE.Vector3(0.34, th * 0.88, hz),
      ]);
      const strapGeo = new THREE.TubeGeometry(strapCurve, 28, 0.028, 10, false);
      const strap = new THREE.Mesh(strapGeo, bodyTrimMat);
      strap.castShadow = true;
      bodyPivot.add(strap);
      geometriesToDispose.push(strapGeo);
    });

    group.position.y = -0.18;
    group.scale.setScalar(0.92);
  } else if (garment === 'mug' || garment === 'coffee_cup') {
    const isEspressoCup = garment === 'coffee_cup';
    const lathePts = isEspressoCup
      ? [
          new THREE.Vector2(0, -0.36),
          new THREE.Vector2(0.32, -0.36),
          new THREE.Vector2(0.46, -0.14),
          new THREE.Vector2(0.51, 0.34),
          new THREE.Vector2(0.49, 0.39),
          new THREE.Vector2(0.43, 0.39),
          new THREE.Vector2(0.38, -0.12),
          new THREE.Vector2(0.26, -0.26),
          new THREE.Vector2(0, -0.26),
        ]
      : [
          new THREE.Vector2(0, -0.58),
          new THREE.Vector2(0.46, -0.58),
          new THREE.Vector2(0.51, -0.51),
          new THREE.Vector2(0.52, 0.56),
          new THREE.Vector2(0.50, 0.62),
          new THREE.Vector2(0.44, 0.62),
          new THREE.Vector2(0.43, -0.46),
          new THREE.Vector2(0, -0.46),
        ];
    const mugGeo = new THREE.LatheGeometry(lathePts, 48);
    const mugBody = new THREE.Mesh(mugGeo, ceramicBodyMat);
    mugBody.castShadow = true;
    mugBody.receiveShadow = true;
    bodyPivot.add(mugBody);
    geometriesToDispose.push(mugGeo);

    if (isEspressoCup) {
      // Sculpted matching porcelain espresso saucer
      const saucerPts = [
        new THREE.Vector2(0, -0.44),
        new THREE.Vector2(0.36, -0.44),
        new THREE.Vector2(0.76, -0.36),
        new THREE.Vector2(0.84, -0.31),
        new THREE.Vector2(0.79, -0.28),
        new THREE.Vector2(0.34, -0.37),
        new THREE.Vector2(0, -0.37),
      ];
      const saucerGeo = new THREE.LatheGeometry(saucerPts, 48);
      const saucer = new THREE.Mesh(saucerGeo, ceramicBodyMat);
      saucer.castShadow = true;
      saucer.receiveShadow = true;
      bodyPivot.add(saucer);
      geometriesToDispose.push(saucerGeo);
    }

    const coffeeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(isEspressoCup ? '#3E2212' : '#23160E'),
      roughness: 0.14,
      clearcoat: 0.9,
    });
    materialsToDispose.push(coffeeMat);
    const coffeeGeo = new THREE.CircleGeometry(isEspressoCup ? 0.42 : 0.428, 32);
    const coffee = new THREE.Mesh(coffeeGeo, coffeeMat);
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = isEspressoCup ? 0.25 : 0.44;
    bodyPivot.add(coffee);
    geometriesToDispose.push(coffeeGeo);

    const handleCurve = isEspressoCup
      ? new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.48, 0.25, 0),
          new THREE.Vector3(0.72, 0.22, 0),
          new THREE.Vector3(0.75, 0.02, 0),
          new THREE.Vector3(0.64, -0.14, 0),
          new THREE.Vector3(0.44, -0.16, 0),
        ])
      : new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.49, 0.38, 0),
          new THREE.Vector3(0.76, 0.34, 0),
          new THREE.Vector3(0.84, 0.02, 0),
          new THREE.Vector3(0.76, -0.32, 0),
          new THREE.Vector3(0.49, -0.36, 0),
        ]);
    const handleGeo = new THREE.TubeGeometry(handleCurve, 26, isEspressoCup ? 0.056 : 0.068, 16, false);
    const mugHandle = new THREE.Mesh(handleGeo, ceramicBodyMat);
    mugHandle.scale.set(1, 1, 0.72);
    mugHandle.castShadow = true;
    bodyPivot.add(mugHandle);
    geometriesToDispose.push(handleGeo);

    const cupDecalWall = isEspressoCup
      ? [
          { r: 0.32, y: -0.36 },
          { r: 0.46, y: -0.14 },
          { r: 0.51, y: 0.34 },
        ]
      : [
          { r: 0.46, y: -0.58 },
          { r: 0.51, y: -0.51 },
          { r: 0.52, y: 0.56 },
        ];
    const decalYMin = isEspressoCup ? -0.13 : -0.45;
    const decalYMax = isEspressoCup ? 0.33 : 0.50;

    const frontArcGeo = createCurvedLatheDecalGeometry(
      cupDecalWall,
      decalYMin,
      decalYMax,
      0.015,
      -Math.PI * 0.37,
      Math.PI * 0.74,
    );
    const frontArc = new THREE.Mesh(frontArcGeo, frontMaterial);
    frontArc.userData.printableSide = 'front' satisfies DesignSide;
    bodyPivot.add(frontArc);
    frontPrintMeshes.push(frontArc);

    const backArcGeo = createCurvedLatheDecalGeometry(
      cupDecalWall,
      decalYMin,
      decalYMax,
      0.015,
      Math.PI - Math.PI * 0.37,
      Math.PI * 0.74,
    );
    const backArc = new THREE.Mesh(backArcGeo, backMaterial);
    backArc.userData.printableSide = 'back' satisfies DesignSide;
    bodyPivot.add(backArc);
    backPrintMeshes.push(backArc);
    geometriesToDispose.push(frontArcGeo, backArcGeo);

    group.position.y = isEspressoCup ? 0.06 : -0.02;
    group.scale.setScalar(1.06);
  } else if (garment === 'glass_tumbler' || garment === 'iced_glass') {
    // --- CRYSTAL GLASS TUMBLER OR BOROSILICATE ICED COFFEE GLASS ---
    const isIced = garment === 'iced_glass';
    const vesselPts = isIced
      ? [
          new THREE.Vector2(0, -0.72),
          new THREE.Vector2(0.36, -0.72),
          new THREE.Vector2(0.42, -0.62),
          new THREE.Vector2(0.49, 0.72),
          new THREE.Vector2(0.46, 0.74),
          new THREE.Vector2(0.44, 0.72),
          new THREE.Vector2(0.37, -0.56),
          new THREE.Vector2(0, -0.56),
        ]
      : [
          new THREE.Vector2(0, -0.58),
          new THREE.Vector2(0.41, -0.58),
          new THREE.Vector2(0.45, -0.5),
          new THREE.Vector2(0.51, 0.56),
          new THREE.Vector2(0.48, 0.58),
          new THREE.Vector2(0.45, 0.56),
          new THREE.Vector2(0.39, -0.42),
          new THREE.Vector2(0, -0.42),
        ];

    const vesselGeo = new THREE.LatheGeometry(vesselPts, 48);
    const vesselMesh = new THREE.Mesh(vesselGeo, glassMat);
    vesselMesh.castShadow = true;
    vesselMesh.renderOrder = isIced ? 2 : 1;
    bodyPivot.add(vesselMesh);
    geometriesToDispose.push(vesselGeo);

    if (isIced) {
      // Translucent iced latte liquid + floating ice cubes + stainless steel straw
      const drinkMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#9A6238'),
        roughness: 0.14,
        transparent: true,
        opacity: 0.78,
        clearcoat: 0.85,
      });
      materialsToDispose.push(drinkMat);
      const drinkGeo = new THREE.CylinderGeometry(0.42, 0.35, 1.06, 32);
      const drink = new THREE.Mesh(drinkGeo, drinkMat);
      drink.position.y = -0.02;
      drink.renderOrder = 0;
      bodyPivot.add(drink);
      geometriesToDispose.push(drinkGeo);

      const iceGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
      geometriesToDispose.push(iceGeo);
      [
        [-0.12, 0.34, 0.06, 0.4],
        [0.14, 0.38, -0.05, -0.5],
        [0.02, 0.24, 0.12, 0.7],
      ].forEach(([ix, iy, iz, rot]) => {
        const ice = new THREE.Mesh(iceGeo, glassMat);
        ice.position.set(ix, iy, iz);
        ice.rotation.set(rot, rot * 0.7, 0.2);
        ice.renderOrder = 1;
        bodyPivot.add(ice);
      });

      const strawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, -0.46, 0),
        new THREE.Vector3(0.06, 0.78, 0.02),
        new THREE.Vector3(0.24, 1.02, 0.04),
      ]);
      const strawGeo = new THREE.TubeGeometry(strawCurve, 20, 0.024, 12, false);
      const straw = new THREE.Mesh(strawGeo, metalHardwareMat);
      straw.castShadow = true;
      bodyPivot.add(straw);
      geometriesToDispose.push(strawGeo);
    }

    const glassOuterWall = isIced
      ? [
          { r: 0.42, y: -0.62 },
          { r: 0.49, y: 0.72 },
        ]
      : [
          { r: 0.45, y: -0.5 },
          { r: 0.51, y: 0.56 },
        ];
    const gYMin = isIced ? -0.52 : -0.42;
    const gYMax = isIced ? 0.62 : 0.5;

    const frontArcGeo = createCurvedLatheDecalGeometry(
      glassOuterWall,
      gYMin,
      gYMax,
      0.016,
      -Math.PI * 0.4,
      Math.PI * 0.8,
    );
    const frontArc = new THREE.Mesh(frontArcGeo, frontMaterial);
    frontArc.userData.printableSide = 'front' satisfies DesignSide;
    frontArc.renderOrder = isIced ? 4 : 3;
    bodyPivot.add(frontArc);
    frontPrintMeshes.push(frontArc);

    const backArcGeo = createCurvedLatheDecalGeometry(
      glassOuterWall,
      gYMin,
      gYMax,
      0.016,
      Math.PI - Math.PI * 0.4,
      Math.PI * 0.8,
    );
    const backArc = new THREE.Mesh(backArcGeo, backMaterial);
    backArc.userData.printableSide = 'back' satisfies DesignSide;
    backArc.renderOrder = isIced ? 4 : 3;
    bodyPivot.add(backArc);
    backPrintMeshes.push(backArc);
    geometriesToDispose.push(frontArcGeo, backArcGeo);

    group.position.y = isIced ? -0.08 : -0.02;
    group.scale.setScalar(1.05);
  } else if (garment === 'thermo_cup') {
    // --- INSULATED STAINLESS TRAVEL THERMO CUP ---
    const cupPts = [
      new THREE.Vector2(0, -0.74),
      new THREE.Vector2(0.36, -0.74),
      new THREE.Vector2(0.39, -0.68),
      new THREE.Vector2(0.47, 0.58),
      new THREE.Vector2(0.47, 0.68),
      new THREE.Vector2(0.44, 0.72),
      new THREE.Vector2(0, 0.72),
    ];
    const cupGeo = new THREE.LatheGeometry(cupPts, 48);
    const cupMesh = new THREE.Mesh(cupGeo, bodyTrimMat);
    cupMesh.castShadow = true;
    cupMesh.receiveShadow = true;
    bodyPivot.add(cupMesh);
    geometriesToDispose.push(cupGeo);

    const rimGeo = new THREE.CylinderGeometry(0.476, 0.468, 0.14, 40);
    const rim = new THREE.Mesh(rimGeo, brushedSteelMat);
    rim.position.y = 0.68;
    bodyPivot.add(rim);
    geometriesToDispose.push(rimGeo);

    const sipperGeo = new THREE.BoxGeometry(0.14, 0.06, 0.08);
    const sipper = new THREE.Mesh(sipperGeo, deepShadowMat);
    sipper.position.set(0, 0.76, 0.28);
    bodyPivot.add(sipper);
    geometriesToDispose.push(sipperGeo);

    const thermoWall = [
      { r: 0.39, y: -0.68 },
      { r: 0.47, y: 0.58 },
    ];
    const frontArcGeo = createCurvedLatheDecalGeometry(
      thermoWall,
      -0.56,
      0.52,
      0.016,
      -Math.PI * 0.4,
      Math.PI * 0.8,
    );
    const frontArc = new THREE.Mesh(frontArcGeo, frontMaterial);
    frontArc.userData.printableSide = 'front' satisfies DesignSide;
    bodyPivot.add(frontArc);
    frontPrintMeshes.push(frontArc);

    const backArcGeo = createCurvedLatheDecalGeometry(
      thermoWall,
      -0.56,
      0.52,
      0.016,
      Math.PI - Math.PI * 0.4,
      Math.PI * 0.8,
    );
    const backArc = new THREE.Mesh(backArcGeo, backMaterial);
    backArc.userData.printableSide = 'back' satisfies DesignSide;
    bodyPivot.add(backArc);
    backPrintMeshes.push(backArc);
    geometriesToDispose.push(frontArcGeo, backArcGeo);

    group.position.y = -0.04;
    group.scale.setScalar(1.04);
  } else if (garment === 'wine_glass') {
    // --- BLOWN CRYSTAL GOBLET WINE GLASS ---
    const bowlPts = [
      new THREE.Vector2(0.05, -0.04),
      new THREE.Vector2(0.24, 0.04),
      new THREE.Vector2(0.44, 0.28),
      new THREE.Vector2(0.46, 0.56),
      new THREE.Vector2(0.39, 0.84),
      new THREE.Vector2(0.36, 0.84),
      new THREE.Vector2(0.43, 0.56),
      new THREE.Vector2(0.41, 0.28),
      new THREE.Vector2(0.21, 0.07),
      new THREE.Vector2(0, 0.03),
    ];
    const bowlGeo = new THREE.LatheGeometry(bowlPts, 48);
    const bowlMesh = new THREE.Mesh(bowlGeo, glassMat);
    bowlMesh.castShadow = true;
    bowlMesh.renderOrder = 1;
    bodyPivot.add(bowlMesh);
    geometriesToDispose.push(bowlGeo);

    const stemPts = [
      new THREE.Vector2(0, -0.78),
      new THREE.Vector2(0.38, -0.78),
      new THREE.Vector2(0.38, -0.75),
      new THREE.Vector2(0.08, -0.71),
      new THREE.Vector2(0.042, -0.58),
      new THREE.Vector2(0.042, -0.04),
      new THREE.Vector2(0, -0.04),
    ];
    const stemGeo = new THREE.LatheGeometry(stemPts, 40);
    const stemMesh = new THREE.Mesh(stemGeo, glassMat);
    stemMesh.castShadow = true;
    stemMesh.renderOrder = 1;
    bodyPivot.add(stemMesh);
    geometriesToDispose.push(stemGeo);

    const wineOuterWall = [
      { r: 0.24, y: 0.04 },
      { r: 0.44, y: 0.28 },
      { r: 0.46, y: 0.56 },
      { r: 0.39, y: 0.84 },
    ];
    const frontBowlGeo = createCurvedLatheDecalGeometry(
      wineOuterWall,
      0.24,
      0.72,
      0.016,
      -Math.PI * 0.39,
      Math.PI * 0.78,
    );
    const frontBowl = new THREE.Mesh(frontBowlGeo, frontMaterial);
    frontBowl.userData.printableSide = 'front' satisfies DesignSide;
    frontBowl.renderOrder = 3;
    bodyPivot.add(frontBowl);
    frontPrintMeshes.push(frontBowl);

    const backBowlGeo = createCurvedLatheDecalGeometry(
      wineOuterWall,
      0.24,
      0.72,
      0.016,
      Math.PI - Math.PI * 0.39,
      Math.PI * 0.78,
    );
    const backBowl = new THREE.Mesh(backBowlGeo, backMaterial);
    backBowl.userData.printableSide = 'back' satisfies DesignSide;
    backBowl.renderOrder = 3;
    bodyPivot.add(backBowl);
    backPrintMeshes.push(backBowl);
    geometriesToDispose.push(frontBowlGeo, backBowlGeo);

    group.position.y = -0.04;
    group.scale.setScalar(1.06);
  } else {
    // --- 6-PANEL STRUCTURED CURVED VISOR CAP ---
    const crownRx = 0.56;
    const crownRz = 0.62;

    const frontCrownGeo = new THREE.SphereGeometry(
      crownRx,
      32,
      20,
      0,
      Math.PI,
      0,
      Math.PI * 0.5,
    );
    const frontCrown = new THREE.Mesh(frontCrownGeo, frontMaterial);
    frontCrown.scale.set(1, 1, crownRz / crownRx);
    frontCrown.userData.printableSide = 'front' satisfies DesignSide;
    frontCrown.castShadow = true;
    torsoRigPivot.add(frontCrown);
    frontPrintMeshes.push(frontCrown);
    geometriesToDispose.push(frontCrownGeo);

    const backCrownGeo = new THREE.SphereGeometry(
      crownRx,
      32,
      20,
      Math.PI,
      Math.PI,
      0,
      Math.PI * 0.5,
    );
    const backCrown = new THREE.Mesh(backCrownGeo, backMaterial);
    backCrown.scale.set(1, 1, crownRz / crownRx);
    backCrown.userData.printableSide = 'back' satisfies DesignSide;
    backCrown.castShadow = true;
    torsoRigPivot.add(backCrown);
    backPrintMeshes.push(backCrown);
    geometriesToDispose.push(backCrownGeo);

    const innerCapGeo = new THREE.SphereGeometry(
      crownRx * 0.96,
      24,
      14,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.48,
    );
    const innerCap = new THREE.Mesh(innerCapGeo, innerLiningMat);
    innerCap.scale.set(1, 0.96, crownRz / crownRx);
    torsoRigPivot.add(innerCap);
    geometriesToDispose.push(innerCapGeo);

    const sweatbandGeo = new THREE.CylinderGeometry(crownRx * 0.86, crownRx * 0.93, 0.15, 32, 1, true);
    const sweatband = new THREE.Mesh(sweatbandGeo, innerLiningMat);
    sweatband.position.set(0, 0.075, 0);
    sweatband.scale.set(1, 1, crownRz / crownRx);
    torsoRigPivot.add(sweatband);
    geometriesToDispose.push(sweatbandGeo);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const ridgeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.sin(a) * crownRx * 0.98, -0.02, Math.cos(a) * crownRz * 0.98),
        new THREE.Vector3(Math.sin(a) * crownRx * 0.83, 0.32, Math.cos(a) * crownRz * 0.83),
        new THREE.Vector3(0, 0.57, 0),
      ]);
      const ridgeGeo = new THREE.TubeGeometry(ridgeCurve, 12, 0.007, 6, false);
      const ridge = new THREE.Mesh(ridgeGeo, seamPipingMat);
      torsoRigPivot.add(ridge);
      geometriesToDispose.push(ridgeGeo);
    }

    const topBtnGeo = new THREE.SphereGeometry(0.052, 16, 12);
    const topBtn = new THREE.Mesh(topBtnGeo, bodyTrimMat);
    topBtn.position.set(0, 0.58, 0);
    topBtn.scale.set(1, 0.45, 1);
    torsoRigPivot.add(topBtn);
    geometriesToDispose.push(topBtnGeo);

    const brimShape = new THREE.Shape();
    brimShape.moveTo(-0.5, 0);
    brimShape.quadraticCurveTo(-0.52, 0.34, -0.34, 0.54);
    brimShape.quadraticCurveTo(0, 0.68, 0.34, 0.54);
    brimShape.quadraticCurveTo(0.52, 0.34, 0.5, 0);
    brimShape.quadraticCurveTo(0, 0.14, -0.5, 0);

    const brimGeo = new THREE.ExtrudeGeometry(brimShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 24,
    });
    const posAttr = brimGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const bend = -Math.pow(x * 0.9, 2) * 0.28 - y * 0.08;
      posAttr.setZ(i, posAttr.getZ(i) + bend);
    }
    brimGeo.computeVertexNormals();

    const brim = new THREE.Mesh(brimGeo, bodyTrimMat);
    brim.rotation.x = Math.PI / 2 + 0.08;
    brim.position.set(0, -0.01, crownRz * 0.72);
    brim.castShadow = true;
    torsoRigPivot.add(brim);
    geometriesToDispose.push(brimGeo);

    const claspGeo = new THREE.BoxGeometry(0.11, 0.065, 0.035);
    const clasp = new THREE.Mesh(claspGeo, metalHardwareMat);
    clasp.position.set(0, 0, -crownRz * 1.02);
    torsoRigPivot.add(clasp);
    geometriesToDispose.push(claspGeo);

    group.position.y = -0.18;
    group.scale.setScalar(1.05);
  }

  const setBodyInside = (inside: boolean) => {
    interiorShadowCaps.forEach((cap) => {
      cap.visible = !inside;
    });
  };
  setBodyInside(Boolean(extraAssets?.hasHumanBody));

  return {
    group,
    bodyPivot,
    torsoRigPivot,
    leftSleevePivot,
    rightSleevePivot,
    leftLegPivot,
    rightLegPivot,
    setBodyInside,
    frontPrintMeshes,
    backPrintMeshes,
    leftSleevePrintMeshes,
    rightSleevePrintMeshes,
    lighterLidPivot,
    lighterFlameMesh,
    dispose: () => {
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
    },
  };
}
