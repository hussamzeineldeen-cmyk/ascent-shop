import * as THREE from 'three';
import {
  type BodyPoseMode,
  type BodyProfile,
  type BodyScanProportions,
  type FaceLandmarks,
  type GarmentSize,
  type GarmentType,
} from '../types/studio';
import { attachSkinSubsurfaceShader } from './clothShader';
import {
  createDermalSkinNormalTexture,
  createHairStrandNormalTexture,
  SculptedHeadTextureController,
} from './fabricTextures';

export interface BodyPoseKinematics {
  leftArmRotX: number;
  rightArmRotX: number;
  leftArmRotZ: number;
  rightArmRotZ: number;
  leftLegRotX: number;
  leftLegRotZ: number;
  rightLegRotX: number;
  rightLegRotZ: number;
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  torsoBobY: number;
  headPitch: number;
  headYaw: number;
  strideVelocity: number;
}

export interface BuiltHumanBody {
  group: THREE.Group;
  updateProfile: (profile: BodyProfile) => void;
  applyPose: (
    pose: BodyPoseMode,
    elapsedTime: number,
    dt: number,
  ) => BodyPoseKinematics;
  dispose: () => void;
}

/**
 * Shared shoulder pivot anchor coordinates synchronized identically between
 * the articulated human arms and garment sleeves so poses never decouple.
 */
export function getShoulderAnchorForGarment(
  garment: GarmentType,
  bodyScan?: BodyScanProportions | null,
): {
  shoulderX: number;
  shoulderY: number;
  pivotX: number;
  pivotY: number;
} {
  const shRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.shoulderWidthRatio, 0.86, 1.18) : 1.0;
  const lenRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.torsoLengthRatio, 0.9, 1.12) : 1.0;
  const shoulderY = 0.52 * (0.5 + lenRatio * 0.5);
  const baseShoulderX =
    garment === 'puffer_jacket'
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
                : garment === 'dress'
                  ? 0.51
                  : 0.55;
  const shoulderX = baseShoulderX * shRatio;
  return {
    shoulderX,
    shoulderY,
    pivotX: shoulderX * 0.88,
    pivotY: shoulderY + 0.015,
  };
}

/**
 * Builds an anatomically sculpted 3D head mesh whose vertex relief (orbital brow ridge,
 * eyelid recess, nasal bridge + alae, cheekbones, philtrum, sculpted upper/lower lips,
 * and mandible chin taper) subtly adapts to FaceLandmarks, with clean equirectangular UVs
 * centered directly on the nose & eyes at u=0.5.
 */
function createSculptedHeadGeometry(
  landmarks: FaceLandmarks | null,
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.165, 56, 44);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  const jawScale = landmarks?.jawWidth ?? 0.96;
  const noseDepth = landmarks?.noseDepth ?? 0.55;
  const cheekProm = landmarks?.cheekProminence ?? 0.5;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const r = Math.hypot(x, y, z) || 1;
    const ny = y / r;
    const nx = x / r;
    const nz = z / r;

    // Vertical human cranium proportions (natural oval crown + crisp mandible jaw taper)
    y *= 1.19;
    if (ny < 0) {
      const chinT = Math.min(1, Math.abs(ny));
      x *= 1 - chinT * (0.29 + (1 - jawScale) * 0.12);
      z *= 1 - chinT * 0.13;
      // Subtle jaw angle & chin prominence
      if (nz > 0.25 && ny < -0.22) {
        z += 0.02 * Math.exp(-Math.pow(nx * 2.9, 2)) * (1 - Math.abs(ny + 0.55));
      }
      if (nz > -0.1 && nz < 0.35 && ny < -0.18 && ny > -0.56) {
        const jawAngle = Math.exp(-((Math.abs(nx) - 0.58) ** 2 / 0.025));
        x += Math.sign(nx) * jawAngle * 0.004;
      }
    }

    if (nz < -0.1) {
      z *= 1.09;
    }

    if (nz > 0.2) {
      // Orbital socket depth & gentle eyelid bulge
      const eyeL = Math.exp(-((nx + 0.29) ** 2 / 0.017 + (ny - 0.05) ** 2 / 0.011));
      const eyeR = Math.exp(-((nx - 0.29) ** 2 / 0.017 + (ny - 0.05) ** 2 / 0.011));
      z -= (eyeL + eyeR) * 0.0135;

      const eyeballL = Math.exp(-((nx + 0.29) ** 2 / 0.0045 + (ny - 0.05) ** 2 / 0.0035));
      const eyeballR = Math.exp(-((nx - 0.29) ** 2 / 0.0045 + (ny - 0.05) ** 2 / 0.0035));
      z += (eyeballL + eyeballR) * 0.0045;

      // Supraorbital brow arch
      const brow =
        Math.exp(-((ny - 0.215) ** 2 / 0.007)) * Math.exp(-(nx ** 2 / 0.20));
      z += brow * 0.011;

      // Sculpted nasal bridge, tip & subtle alar wings
      const noseWidthFactor = Math.exp(-(nx ** 2 / 0.0075));
      const noseVert = Math.exp(-((ny + 0.05) ** 2 / 0.024));
      const noseTip =
        Math.exp(-((ny + 0.145) ** 2 / 0.0055)) * Math.exp(-(nx ** 2 / 0.0065));
      const alae =
        (Math.exp(-((nx + 0.115) ** 2 / 0.0022)) + Math.exp(-((nx - 0.115) ** 2 / 0.0022))) *
        Math.exp(-((ny + 0.175) ** 2 / 0.0035));
      z +=
        (noseWidthFactor * noseVert * 0.03 + noseTip * 0.016 + alae * 0.0055) *
        (0.72 + noseDepth * 0.55);

      // Zygomatic cheekbones & subtle hollow under-cheek taper
      const cheekL = Math.exp(-((nx + 0.44) ** 2 / 0.03 + (ny + 0.13) ** 2 / 0.022));
      const cheekR = Math.exp(-((nx - 0.44) ** 2 / 0.03 + (ny + 0.13) ** 2 / 0.022));
      z += (cheekL + cheekR) * (0.009 + cheekProm * 0.011);

      // Philtrum groove + distinct upper and lower lip pillows
      const philtrum = Math.exp(-(nx ** 2 / 0.0018)) * Math.exp(-((ny + 0.255) ** 2 / 0.0022));
      z -= philtrum * 0.0035;

      const upperLip = Math.exp(-(nx ** 2 / 0.018)) * Math.exp(-((ny + 0.318) ** 2 / 0.0018));
      const lowerLip = Math.exp(-(nx ** 2 / 0.015)) * Math.exp(-((ny + 0.362) ** 2 / 0.0022));
      z += upperLip * 0.009 + lowerLip * 0.0105;
    }

    pos.setXYZ(i, x, y, z);

    const theta = Math.atan2(x, z);
    const u = 0.5 + theta / (Math.PI * 2);
    const v = THREE.MathUtils.clamp((ny + 1) * 0.5, 0.01, 0.99);
    uv.setXY(i, u, v);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a continuous solid anatomical torso core from neck base (y=0.80)
 * through trapezius, sculpted clavicles, pectoral chest relief, ribcage, abdomen,
 * and hips (y=-0.92), sized safely inside garment shells so neck & hem stay solid.
 */
function createContinuousTorsoGeometry(
  garment: GarmentType,
  bodyScan?: BodyScanProportions | null,
): THREE.BufferGeometry {
  const isTailored =
    garment === 'shirt' ||
    garment === 'polo' ||
    garment === 'longsleeve' ||
    garment === 'tshirt' ||
    garment === 'dress';
  const shRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.shoulderWidthRatio, 0.86, 1.18) : 1.0;
  const chRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.chestDepthRatio, 0.86, 1.2) : 1.0;
  const waRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.waistRatio, 0.82, 1.18) : 1.0;
  const lenRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.torsoLengthRatio, 0.9, 1.12) : 1.0;
  const neckRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.neckThicknessRatio, 0.88, 1.18) : 1.0;
  const chestWidth = (shRatio * 0.55 + chRatio * 0.45);
  const yScale = 0.5 + lenRatio * 0.5;

  const rings: { y: number; rx: number; rz: number; zOff: number }[] = [
    { y: -0.92 * yScale, rx: 0.38 * (0.4 + waRatio * 0.6), rz: 0.182 * (0.5 + waRatio * 0.5), zOff: 0.0 },
    { y: -0.74 * yScale, rx: 0.388 * waRatio, rz: 0.178 * (0.4 + waRatio * 0.6), zOff: 0.0 },
    { y: -0.50 * yScale, rx: 0.398 * waRatio, rz: 0.174 * (0.4 + waRatio * 0.6), zOff: 0.002 },
    { y: -0.24 * yScale, rx: (isTailored ? 0.412 : 0.422) * (waRatio * 0.6 + chestWidth * 0.4), rz: 0.18 * (waRatio * 0.45 + chRatio * 0.55), zOff: 0.004 },
    { y: 0.04 * yScale, rx: 0.442 * chestWidth, rz: 0.194 * chRatio, zOff: 0.008 },
    { y: 0.30 * yScale, rx: 0.472 * shRatio, rz: 0.202 * chRatio, zOff: 0.01 },
    { y: 0.52 * yScale, rx: 0.46 * shRatio, rz: 0.174 * (0.5 + chRatio * 0.5), zOff: 0.004 },
    { y: 0.67 * yScale, rx: 0.328 * (0.5 + shRatio * 0.5), rz: 0.135 * neckRatio, zOff: 0.0 },
    { y: 0.79 * yScale, rx: 0.118 * neckRatio, rz: 0.105 * neckRatio, zOff: 0.0 },
  ];

  const radSegs = 36;
  const rows = rings.length;
  const cols = radSegs + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const ring = rings[r];
    for (let c = 0; c < cols; c++) {
      const a = (c / radSegs) * Math.PI * 2;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const backScale = cosA < 0 ? 0.9 : 1.0;

      // Subtle anatomical clavicle ridge, sternum hollow & pectoral contour
      let sculptZ = 0;
      if (cosA > 0.25) {
        const pecSwell =
          Math.exp(-((ring.y - 0.26) ** 2 / 0.025)) *
          Math.exp(-((Math.abs(sinA) - 0.36) ** 2 / 0.06)) *
          0.012;
        const sternumDip =
          Math.exp(-((ring.y - 0.34) ** 2 / 0.04)) *
          Math.exp(-(sinA ** 2 / 0.018)) *
          0.009;
        const clavicleRidge =
          Math.exp(-((ring.y - 0.64) ** 2 / 0.0045)) *
          Math.exp(-((Math.abs(sinA) - 0.42) ** 2 / 0.07)) *
          0.008;
        const suprasternalNotch =
          Math.exp(-((ring.y - 0.675) ** 2 / 0.003)) *
          Math.exp(-(sinA ** 2 / 0.02)) *
          0.009;
        sculptZ = pecSwell - sternumDip + clavicleRidge - suprasternalNotch;
      } else if (cosA < -0.35) {
        // Spine groove & subtle scapula blades
        const spineDip = Math.exp(-(sinA ** 2 / 0.016)) * 0.007;
        sculptZ = -spineDip;
      }

      const idx = r * cols + c;
      positions[idx * 3] = sinA * ring.rx;
      positions[idx * 3 + 1] = ring.y;
      positions[idx * 3 + 2] = cosA * ring.rz * backScale + ring.zOff + sculptZ;
      uvs[idx * 2] = c / radSegs;
      uvs[idx * 2 + 1] = r / (rows - 1);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an articulated anatomical arm + forearm muscle taper + sculpted palm,
 * dorsal knuckles, two-segment curled phalanges, nail caps, and opposing thumb,
 * anchored at the shared shoulder pivot so sleeves and hands move seamlessly together.
 */
function buildSculptedArmPivot(
  side: -1 | 1,
  shoulderX: number,
  shoulderY: number,
  isCoveredSleeve: boolean,
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  geos: THREE.BufferGeometry[],
  armLengthRatio = 1.0,
): THREE.Group {
  const pivotX = shoulderX * 0.88;
  const pivotY = shoulderY + 0.015;
  const armPivot = new THREE.Group();
  armPivot.position.set(side * pivotX, pivotY, 0);

  // Deltoid bridge sphere filling armhole interior seamlessly
  const deltoidGeo = new THREE.SphereGeometry(isCoveredSleeve ? 0.092 : 0.096, 18, 14);
  geos.push(deltoidGeo);
  const deltoid = new THREE.Mesh(deltoidGeo, skinMat);
  deltoid.position.set(-side * 0.045, -0.008, 0);
  deltoid.scale.set(1.08, 1.14, 0.96);
  deltoid.castShadow = true;
  armPivot.add(deltoid);

  const lenScale = THREE.MathUtils.clamp(armLengthRatio, 0.9, 1.12);
  const relOffset = shoulderX * 0.12;
  const wristX = side * (relOffset + 0.24);
  const wristY = -0.915 * lenScale;
  const wristZ = 0.055;

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.035, 0.004, 0.0),
    new THREE.Vector3(side * (relOffset + 0.15), -0.255 * lenScale, 0.015),
    new THREE.Vector3(side * (relOffset + 0.21), -0.595 * lenScale, 0.035),
    new THREE.Vector3(wristX, wristY, wristZ),
  ]);

  const segs = 24;
  const radSegs = 20;
  const frames = armCurve.computeFrenetFrames(segs, false);
  const rows = segs + 1;
  const cols = radSegs + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const vPos = new THREE.Vector3();

  // Strictly tapered inside tailored long sleeves & shirt cuffs (max cuff rx ~0.098)
  const rShoulder = isCoveredSleeve ? 0.076 : 0.088;
  const rBicep = isCoveredSleeve ? 0.068 : 0.08;
  const rElbow = isCoveredSleeve ? 0.056 : 0.068;
  const rForearm = isCoveredSleeve ? 0.058 : 0.066;
  const rWrist = isCoveredSleeve ? 0.041 : 0.045;

  for (let r = 0; r < rows; r++) {
    const t = r / segs;
    armCurve.getPointAt(t, P);
    const N = frames.normals[r];
    const B = frames.binormals[r];

    let radius: number;
    if (t < 0.26) {
      radius = THREE.MathUtils.lerp(rShoulder, rBicep, t / 0.26);
    } else if (t < 0.50) {
      radius = THREE.MathUtils.lerp(rBicep, rElbow, (t - 0.26) / 0.24);
    } else if (t < 0.66) {
      // Natural brachioradialis forearm swell below elbow
      radius = THREE.MathUtils.lerp(rElbow, rForearm, (t - 0.50) / 0.16);
    } else {
      radius = THREE.MathUtils.lerp(rForearm, rWrist, (t - 0.66) / 0.34);
    }

    for (let c = 0; c < cols; c++) {
      const a = (c / radSegs) * Math.PI * 2;
      vPos
        .copy(P)
        .addScaledVector(N, Math.cos(a) * radius)
        .addScaledVector(B, Math.sin(a) * radius * 0.91);
      const idx = r * cols + c;
      positions[idx * 3] = vPos.x;
      positions[idx * 3 + 1] = vPos.y;
      positions[idx * 3 + 2] = vPos.z;
      uvs[idx * 2] = c / radSegs;
      uvs[idx * 2 + 1] = t;
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  const armGeo = new THREE.BufferGeometry();
  armGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  armGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  armGeo.setIndex(indices);
  armGeo.computeVertexNormals();
  geos.push(armGeo);

  const armMesh = new THREE.Mesh(armGeo, skinMat);
  armMesh.castShadow = true;
  armMesh.receiveShadow = true;
  armPivot.add(armMesh);

  // --- Sculpted Anatomical Hand Rig centered at wrist end ---
  const handGroup = new THREE.Group();
  handGroup.position.set(wristX, wristY, wristZ);
  handGroup.rotation.z = side * -0.05;
  armPivot.add(handGroup);

  // Sculpted metacarpal palm body + subtle thenar mound on thumb side
  const palmGeo = new THREE.CapsuleGeometry(0.036, 0.068, 8, 16);
  geos.push(palmGeo);
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.position.set(side * 0.008, -0.062, 0.008);
  palm.scale.set(0.64, 1.0, 1.16);
  palm.castShadow = true;
  handGroup.add(palm);

  const thenarGeo = new THREE.SphereGeometry(0.022, 12, 10);
  geos.push(thenarGeo);
  const thenar = new THREE.Mesh(thenarGeo, skinMat);
  thenar.position.set(side * 0.002, -0.052, 0.026);
  thenar.scale.set(0.75, 1.35, 0.85);
  handGroup.add(thenar);

  // 4 individually proportioned 2-segment curled phalanges with knuckles & nails
  const fingerWidths = [0.0096, 0.0102, 0.0096, 0.0082];
  const proxLengths = [0.031, 0.035, 0.032, 0.025];
  const distLengths = [0.024, 0.027, 0.025, 0.019];
  const fingerOffsetsZ = [0.027, 0.01, -0.007, -0.022];
  const knuckleYOffsets = [-0.098, -0.102, -0.099, -0.093];

  for (let f = 0; f < 4; f++) {
    const fBase = new THREE.Group();
    fBase.position.set(side * 0.012, knuckleYOffsets[f], 0.008 + fingerOffsetsZ[f]);
    fBase.rotation.z = side * -(0.07 + f * 0.014);
    handGroup.add(fBase);

    // Subtle dorsal knuckle dome
    const knuckleGeo = new THREE.SphereGeometry(fingerWidths[f] * 1.12, 8, 8);
    geos.push(knuckleGeo);
    const knuckle = new THREE.Mesh(knuckleGeo, skinMat);
    fBase.add(knuckle);

    // Proximal phalanx
    const pLen = proxLengths[f];
    const pGeo = new THREE.CapsuleGeometry(fingerWidths[f], pLen, 5, 10);
    geos.push(pGeo);
    const pMesh = new THREE.Mesh(pGeo, skinMat);
    pMesh.position.y = -pLen * 0.5;
    pMesh.castShadow = true;
    fBase.add(pMesh);

    // Distal phalanx slightly curved inward naturally
    const distJoint = new THREE.Group();
    distJoint.position.y = -pLen;
    distJoint.rotation.z = side * -0.18;
    fBase.add(distJoint);

    const dLen = distLengths[f];
    const dGeo = new THREE.CapsuleGeometry(fingerWidths[f] * 0.88, dLen, 5, 10);
    geos.push(dGeo);
    const dMesh = new THREE.Mesh(dGeo, skinMat);
    dMesh.position.y = -dLen * 0.5;
    dMesh.castShadow = true;
    distJoint.add(dMesh);

    // Subtle matte-gloss fingernail cap on outer tip
    const nailGeo = new THREE.SphereGeometry(fingerWidths[f] * 0.66, 8, 6);
    geos.push(nailGeo);
    const nail = new THREE.Mesh(nailGeo, nailMat);
    nail.position.set(side * (fingerWidths[f] * 0.42), -dLen * 0.85, 0);
    nail.scale.set(0.38, 0.92, 0.72);
    distJoint.add(nail);
  }

  // 2-segment opposing thumb with nail
  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(-side * 0.008, -0.044, 0.036);
  thumbPivot.rotation.z = side * 0.42;
  thumbPivot.rotation.x = 0.28;
  handGroup.add(thumbPivot);

  const thumbProxGeo = new THREE.CapsuleGeometry(0.012, 0.028, 5, 10);
  geos.push(thumbProxGeo);
  const thumbProx = new THREE.Mesh(thumbProxGeo, skinMat);
  thumbProx.position.y = -0.014;
  thumbProx.castShadow = true;
  thumbPivot.add(thumbProx);

  const thumbDistGeo = new THREE.CapsuleGeometry(0.0102, 0.022, 5, 10);
  geos.push(thumbDistGeo);
  const thumbDist = new THREE.Mesh(thumbDistGeo, skinMat);
  thumbDist.position.set(side * 0.003, -0.036, 0.004);
  thumbDist.rotation.z = side * -0.16;
  thumbDist.castShadow = true;
  thumbPivot.add(thumbDist);

  const thumbNailGeo = new THREE.SphereGeometry(0.007, 8, 6);
  geos.push(thumbNailGeo);
  const thumbNail = new THREE.Mesh(thumbNailGeo, nailMat);
  thumbNail.position.set(side * 0.008, -0.045, 0.008);
  thumbNail.scale.set(0.35, 0.9, 0.72);
  thumbPivot.add(thumbNail);

  return armPivot;
}

export function buildHumanBodyGroup(params: {
  garment: GarmentType;
  size: GarmentSize;
  bodyProfile: BodyProfile;
  skinNormalMap?: THREE.Texture;
  hairNormalMap?: THREE.Texture;
  onFaceReady?: () => void;
}): BuiltHumanBody {
  // Note: parent builtGarment.group already applies sizeScale cleanly,
  // so human body builds in unscaled studio garment coordinates (no double-scaling).
  void params.size;

  const group = new THREE.Group();
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];
  const ownTexturesToDispose: THREE.Texture[] = [];

  const dermalNormal = params.skinNormalMap ?? (() => {
    const tex = createDermalSkinNormalTexture();
    ownTexturesToDispose.push(tex);
    return tex;
  })();
  const hairNormal = params.hairNormalMap ?? (() => {
    const tex = createHairStrandNormalTexture();
    ownTexturesToDispose.push(tex);
    return tex;
  })();

  const headTextureCtrl = new SculptedHeadTextureController(params.onFaceReady);
  headTextureCtrl.update(
    params.bodyProfile.skinToneHex,
    params.bodyProfile.facePhotoDataUrl,
    params.bodyProfile.faceLandmarks,
    params.bodyProfile.sketchStyle ?? 'pencil',
  );

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(params.bodyProfile.skinToneHex),
    normalMap: dermalNormal,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: 0.54,
    metalness: 0.0,
    sheen: 0.32,
    sheenRoughness: 0.74,
    sheenColor: new THREE.Color('#EB9476'),
    clearcoat: 0.045,
    clearcoatRoughness: 0.62,
  });
  attachSkinSubsurfaceShader(skinMat);
  materialsToDispose.push(skinMat);

  const headMat = new THREE.MeshPhysicalMaterial({
    map: headTextureCtrl.texture,
    bumpMap: headTextureCtrl.bumpTexture,
    bumpScale: 0.014,
    normalMap: dermalNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    color: new THREE.Color('#FFFFFF'),
    roughness: 0.52,
    metalness: 0.0,
    sheen: 0.3,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#EB9476'),
    clearcoat: 0.04,
    clearcoatRoughness: 0.65,
  });
  attachSkinSubsurfaceShader(headMat);
  materialsToDispose.push(headMat);

  const nailMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(params.bodyProfile.skinToneHex).lerp(new THREE.Color('#F3E8E2'), 0.65),
    roughness: 0.26,
    metalness: 0.0,
    clearcoat: 0.55,
    clearcoatRoughness: 0.25,
  });
  materialsToDispose.push(nailMat);

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(
      params.bodyProfile.hairToneHex ||
        params.bodyProfile.faceLandmarks?.hairToneHex ||
        '#1C1918',
    ),
    normalMap: hairNormal,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughness: 0.48,
    metalness: 0.04,
    anisotropy: 0.68,
    anisotropyRotation: Math.PI * 0.5,
    sheen: 0.34,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color('#6F6A68'),
  });
  materialsToDispose.push(hairMat);

  const sneakerMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#191B22'),
    roughness: 0.58,
    metalness: 0.05,
    sheen: 0.18,
  });
  materialsToDispose.push(sneakerMat);

  const soleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#EDEBE3'),
    roughness: 0.72,
    metalness: 0.02,
  });
  materialsToDispose.push(soleMat);

  let headMesh: THREE.Mesh | null = null;
  let lastLandmarkSig = JSON.stringify(params.bodyProfile.faceLandmarks ?? null);

  let torsoPivot: THREE.Group | null = null;
  let headGroupRef: THREE.Group | null = null;
  let leftArmPivot: THREE.Group | null = null;
  let rightArmPivot: THREE.Group | null = null;
  let leftLegPivot: THREE.Group | null = null;
  let rightLegPivot: THREE.Group | null = null;

  if (
    params.garment === 'pant' ||
    params.garment === 'shorts' ||
    params.garment === 'jeans' ||
    params.garment === 'cargo_pants' ||
    params.garment === 'joggers' ||
    params.garment === 'sweatpants' ||
    params.garment === 'skirt'
  ) {
    const isShorts = params.garment === 'shorts';
    const isSkirt = params.garment === 'skirt';
    const pivotOriginY = -0.14;
    const pivotOriginX = isSkirt ? 0.19 : 0.23;

    // Solid inner pelvis core so waistband top & fly never appear hollow
    const innerWaistGeo = new THREE.CylinderGeometry(0.41, 0.42, 0.56, 28);
    geometriesToDispose.push(innerWaistGeo);
    const innerWaist = new THREE.Mesh(innerWaistGeo, skinMat);
    innerWaist.position.set(0, 0.16, 0);
    innerWaist.scale.set(1, 1, 0.54);
    group.add(innerWaist);

    ([-1, 1] as const).forEach((side) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * pivotOriginX, pivotOriginY, 0);

      if (isShorts || isSkirt) {
        // Complete thigh-to-ankle natural leg column inside shorts or pleated skirt hem
        const legColGeo = new THREE.CylinderGeometry(
          isSkirt ? 0.145 : 0.165,
          0.064,
          1.54,
          24,
        );
        geometriesToDispose.push(legColGeo);
        const legCol = new THREE.Mesh(legColGeo, skinMat);
        legCol.position.set(side * 0.016, -0.77, 0.008);
        legCol.castShadow = true;
        legPivot.add(legCol);
      } else {
        // Inner trouser core + ankle column so pants/jeans/joggers look filled from waist through cuff
        const legCoreGeo = new THREE.CylinderGeometry(0.165, 0.064, 1.54, 22);
        geometriesToDispose.push(legCoreGeo);
        const legCore = new THREE.Mesh(legCoreGeo, skinMat);
        legCore.position.set(side * 0.016, -0.77, 0.008);
        legCore.castShadow = true;
        legPivot.add(legCore);
      }

      const shoeUpperGeo = new THREE.CapsuleGeometry(0.088, 0.18, 8, 18);
      geometriesToDispose.push(shoeUpperGeo);
      const shoeUpper = new THREE.Mesh(shoeUpperGeo, sneakerMat);
      shoeUpper.rotation.x = Math.PI / 2;
      shoeUpper.position.set(side * 0.02, -1.52, 0.085);
      shoeUpper.scale.set(0.95, 1.05, 0.66);
      shoeUpper.castShadow = true;
      legPivot.add(shoeUpper);

      const soleGeo = new THREE.BoxGeometry(0.17, 0.044, 0.34);
      geometriesToDispose.push(soleGeo);
      const sole = new THREE.Mesh(soleGeo, soleMat);
      sole.position.set(side * 0.02, -1.565, 0.085);
      legPivot.add(sole);

      group.add(legPivot);
      if (side === -1) leftLegPivot = legPivot;
      else rightLegPivot = legPivot;
    });
  } else {
    const bodyScan = params.bodyProfile.bodyScan ?? null;
    const lenRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.torsoLengthRatio, 0.9, 1.12) : 1.0;
    const yScale = 0.5 + lenRatio * 0.5;
    const neckRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.neckThicknessRatio, 0.88, 1.18) : 1.0;
    const armLenRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.armLengthRatio, 0.9, 1.12) : 1.0;

    const isHeadwear = params.garment === 'cap' || params.garment === 'beanie';
    const isScarf = params.garment === 'scarf';
    const isHeadOrNeckFocus = isHeadwear || isScarf;
    const headY = isHeadwear ? 0.18 : isScarf ? 0.64 : 1.08 * yScale;
    const neckY = isHeadwear ? -0.08 : isScarf ? 0.38 : 0.85 * yScale;

    torsoPivot = new THREE.Group();
    group.add(torsoPivot);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, headY, isHeadwear ? 0.02 : 0.018);
    headGroupRef = headGroup;

    const headGeo = createSculptedHeadGeometry(params.bodyProfile.faceLandmarks);
    geometriesToDispose.push(headGeo);
    headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headGroup.add(headMesh);

    // Sculpted anatomical ears (outer helix rim + ear lobe + inner concha)
    ([-1, 1] as const).forEach((side) => {
      const earGroup = new THREE.Group();
      earGroup.position.set(side * 0.16, -0.012, -0.01);
      earGroup.rotation.z = side * -0.14;
      earGroup.rotation.y = side * -0.18;

      const earBodyGeo = new THREE.SphereGeometry(0.036, 14, 12);
      geometriesToDispose.push(earBodyGeo);
      const earBody = new THREE.Mesh(earBodyGeo, skinMat);
      earBody.scale.set(0.34, 0.94, 0.56);
      earBody.castShadow = true;
      earGroup.add(earBody);

      const helixGeo = new THREE.TorusGeometry(0.024, 0.006, 8, 16, Math.PI * 1.45);
      geometriesToDispose.push(helixGeo);
      const helix = new THREE.Mesh(helixGeo, skinMat);
      helix.position.set(side * 0.002, 0.003, -0.002);
      helix.rotation.y = Math.PI * 0.5;
      helix.rotation.x = 0.2;
      earGroup.add(helix);

      const lobeGeo = new THREE.SphereGeometry(0.014, 10, 8);
      geometriesToDispose.push(lobeGeo);
      const lobe = new THREE.Mesh(lobeGeo, skinMat);
      lobe.position.set(0, -0.025, 0.003);
      lobe.scale.set(0.62, 0.92, 0.72);
      earGroup.add(lobe);

      headGroup.add(earGroup);
    });

    if (!isHeadwear) {
      // Multi-layer editorial hair silhouette: crown volume + sculpted side locks + swept front wave + nape taper
      const hairCapGeo = new THREE.SphereGeometry(
        0.173,
        32,
        22,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.50,
      );
      geometriesToDispose.push(hairCapGeo);
      const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
      hairCap.position.set(0, 0.03, -0.016);
      hairCap.rotation.x = -0.22;
      hairCap.scale.set(1.0, 1.09, 1.05);
      hairCap.castShadow = true;
      headGroup.add(hairCap);

      // Swept editorial front hairline lock layer
      const frontHairCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.145, 0.068, 0.052),
        new THREE.Vector3(-0.07, 0.125, 0.128),
        new THREE.Vector3(0.015, 0.132, 0.136),
        new THREE.Vector3(0.11, 0.112, 0.106),
        new THREE.Vector3(0.15, 0.066, 0.048),
      ]);
      const frontHairGeo = new THREE.TubeGeometry(frontHairCurve, 26, 0.026, 10, false);
      geometriesToDispose.push(frontHairGeo);
      const frontHair = new THREE.Mesh(frontHairGeo, hairMat);
      frontHair.scale.set(1, 0.85, 0.85);
      frontHair.castShadow = true;
      headGroup.add(frontHair);

      // Back nape hair fullness
      const napeGeo = new THREE.SphereGeometry(0.164, 24, 16, Math.PI * 0.65, Math.PI * 0.7, Math.PI * 0.25, Math.PI * 0.55);
      geometriesToDispose.push(napeGeo);
      const nape = new THREE.Mesh(napeGeo, hairMat);
      nape.position.set(0, 0.012, -0.022);
      nape.castShadow = true;
      headGroup.add(nape);

      // Tapered temple sideburns framing upper ears cleanly
      ([-1, 1] as const).forEach((side) => {
        const templeGeo = new THREE.CapsuleGeometry(0.013, 0.048, 4, 8);
        geometriesToDispose.push(templeGeo);
        const temple = new THREE.Mesh(templeGeo, hairMat);
        temple.position.set(side * 0.148, 0.035, 0.032);
        temple.rotation.z = side * 0.16;
        temple.rotation.x = 0.22;
        temple.scale.set(0.55, 1, 0.88);
        headGroup.add(temple);
      });
    }

    torsoPivot.add(headGroup);

    // Sculpted neck column seated seamlessly inside collar, shirt stand, hoodie, or scarf
    const neckGeo = new THREE.CylinderGeometry(
      0.083 * neckRatio,
      0.106 * neckRatio,
      0.30,
      28,
    );
    geometriesToDispose.push(neckGeo);
    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.set(0, neckY, 0.0);
    neck.castShadow = true;
    torsoPivot.add(neck);

    if (isScarf) {
      const shoulderBustGeo = new THREE.CylinderGeometry(0.14, 0.36, 0.34, 28);
      geometriesToDispose.push(shoulderBustGeo);
      const bust = new THREE.Mesh(shoulderBustGeo, sneakerMat);
      bust.position.set(0, 0.16, 0);
      bust.scale.set(1.25, 1, 0.54);
      torsoPivot.add(bust);
    }

    if (!isHeadOrNeckFocus) {
      // Continuous anatomical torso core proportioned dynamically to body scan
      const torsoGeo = createContinuousTorsoGeometry(params.garment, bodyScan);
      geometriesToDispose.push(torsoGeo);
      const torsoCore = new THREE.Mesh(torsoGeo, skinMat);
      torsoCore.castShadow = true;
      torsoCore.receiveShadow = true;
      torsoPivot.add(torsoCore);

      const { shoulderX, shoulderY } = getShoulderAnchorForGarment(
        params.garment,
        bodyScan,
      );
      const isCoveredSleeve =
        params.garment !== 'tshirt' &&
        params.garment !== 'polo' &&
        params.garment !== 'dress';

      leftArmPivot = buildSculptedArmPivot(
        -1,
        shoulderX,
        shoulderY,
        isCoveredSleeve,
        skinMat,
        nailMat,
        geometriesToDispose,
        armLenRatio,
      );
      rightArmPivot = buildSculptedArmPivot(
        1,
        shoulderX,
        shoulderY,
        isCoveredSleeve,
        skinMat,
        nailMat,
        geometriesToDispose,
        armLenRatio,
      );
      torsoPivot.add(leftArmPivot, rightArmPivot);

      // Lower body pelvis + articulated runway-ready trousers (or natural bare legs under dress) + sneakers
      const waRatio = bodyScan ? THREE.MathUtils.clamp(bodyScan.waistRatio, 0.82, 1.18) : 1.0;
      const isDressWear = params.garment === 'dress';
      const pelvisGeo = new THREE.CylinderGeometry(0.40 * waRatio, 0.41 * waRatio, 0.34, 28);
      geometriesToDispose.push(pelvisGeo);
      const pelvis = new THREE.Mesh(pelvisGeo, isDressWear ? skinMat : sneakerMat);
      pelvis.position.set(0, -0.92 * yScale, 0);
      pelvis.scale.set(1, 1, 0.55);
      group.add(pelvis);

      ([-1, 1] as const).forEach((side) => {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.20 * (0.4 + waRatio * 0.6), -0.86 * yScale, 0);

        const legGeo = new THREE.CylinderGeometry(
          isDressWear ? 0.132 : 0.148,
          isDressWear ? 0.068 : 0.10,
          0.72,
          22,
        );
        geometriesToDispose.push(legGeo);
        const leg = new THREE.Mesh(legGeo, isDressWear ? skinMat : sneakerMat);
        leg.position.set(0, -0.40, 0.01);
        leg.castShadow = true;
        legPivot.add(leg);

        const soleGeo = new THREE.BoxGeometry(0.155, 0.04, 0.29);
        geometriesToDispose.push(soleGeo);
        const sole = new THREE.Mesh(soleGeo, soleMat);
        sole.position.set(0, -0.78, 0.072);
        legPivot.add(sole);

        const shoeGeo = new THREE.CapsuleGeometry(0.078, 0.14, 6, 14);
        geometriesToDispose.push(shoeGeo);
        const shoe = new THREE.Mesh(shoeGeo, sneakerMat);
        shoe.rotation.x = Math.PI / 2;
        shoe.position.set(0, -0.745, 0.072);
        shoe.scale.set(0.94, 1.04, 0.64);
        shoe.castShadow = true;
        legPivot.add(shoe);

        group.add(legPivot);
        if (side === -1) leftLegPivot = legPivot;
        else rightLegPivot = legPivot;
      });
    }
  }

  // Persistent pose kinematics state (zero GC in useFrame)
  const currentKinematics: BodyPoseKinematics = {
    leftArmRotX: 0,
    rightArmRotX: 0,
    leftArmRotZ: -0.032,
    rightArmRotZ: 0.032,
    leftLegRotX: 0,
    leftLegRotZ: 0,
    rightLegRotX: 0,
    rightLegRotZ: 0,
    torsoPitch: 0,
    torsoYaw: 0,
    torsoRoll: 0,
    torsoBobY: 0,
    headPitch: 0,
    headYaw: 0,
    strideVelocity: 0,
  };
  let prevLeftArmX = 0;

  const applyPose = (
    pose: BodyPoseMode,
    elapsedTime: number,
    dt: number,
  ): BodyPoseKinematics => {
    let targetLeftArmX = 0;
    let targetRightArmX = 0;
    let targetLeftArmZ = -0.032;
    let targetRightArmZ = 0.032;
    let targetLeftLegX = 0;
    let targetLeftLegZ = 0;
    let targetRightLegX = 0;
    let targetRightLegZ = 0;
    let targetTorsoPitch = 0;
    let targetTorsoYaw = 0;
    let targetTorsoRoll = 0;
    let targetTorsoBobY = 0;
    let targetHeadPitch = 0;
    let targetHeadYaw = 0;

    if (pose === 'runway') {
      const phase = elapsedTime * 5.2;
      const swing = Math.sin(phase);
      const doubleBob = Math.abs(Math.cos(phase));
      targetLeftArmX = swing * 0.28;
      targetRightArmX = -swing * 0.28;
      targetLeftArmZ = -0.052;
      targetRightArmZ = 0.052;
      targetLeftLegX = -swing * 0.24;
      targetRightLegX = swing * 0.24;
      targetLeftLegZ = 0.014;
      targetRightLegZ = -0.014;
      targetTorsoPitch = 0.025;
      targetTorsoYaw = -swing * 0.06;
      targetTorsoRoll = swing * 0.024;
      targetTorsoBobY = (doubleBob - 0.5) * 0.024;
      targetHeadPitch = -0.02;
      targetHeadYaw = swing * 0.038;
    } else if (pose === 'editorial') {
      const breath = Math.sin(elapsedTime * 1.4);
      targetLeftArmX = 0.14;
      targetRightArmX = -0.10;
      targetLeftArmZ = -0.08;
      targetRightArmZ = 0.05;
      targetLeftLegX = -0.09;
      targetRightLegX = 0.08;
      targetLeftLegZ = -0.022;
      targetRightLegZ = 0.026;
      targetTorsoPitch = -0.02 + breath * 0.005;
      targetTorsoYaw = -0.12;
      targetTorsoRoll = -0.02;
      targetTorsoBobY = breath * 0.004;
      targetHeadPitch = 0.025;
      targetHeadYaw = 0.15;
    } else if (pose === 'stance') {
      const breath = Math.sin(elapsedTime * 1.6);
      targetLeftArmX = -0.06;
      targetRightArmX = -0.06;
      targetLeftArmZ = -0.12;
      targetRightArmZ = 0.12;
      targetLeftLegX = -0.06;
      targetRightLegX = 0.06;
      targetLeftLegZ = -0.05;
      targetRightLegZ = 0.05;
      targetTorsoPitch = -0.035 + breath * 0.006;
      targetTorsoYaw = 0.04;
      targetTorsoRoll = 0.008;
      targetTorsoBobY = breath * 0.004;
      targetHeadPitch = -0.02;
      targetHeadYaw = -0.03;
    } else {
      const breath = Math.sin(elapsedTime * 1.5);
      targetLeftArmX = breath * 0.012;
      targetRightArmX = -breath * 0.012;
      targetLeftArmZ = -0.032;
      targetRightArmZ = 0.032;
      targetTorsoBobY = breath * 0.004;
    }

    const dampLambda = 9.5;
    currentKinematics.leftArmRotX = THREE.MathUtils.damp(
      currentKinematics.leftArmRotX,
      targetLeftArmX,
      dampLambda,
      dt,
    );
    currentKinematics.rightArmRotX = THREE.MathUtils.damp(
      currentKinematics.rightArmRotX,
      targetRightArmX,
      dampLambda,
      dt,
    );
    currentKinematics.leftArmRotZ = THREE.MathUtils.damp(
      currentKinematics.leftArmRotZ,
      targetLeftArmZ,
      dampLambda,
      dt,
    );
    currentKinematics.rightArmRotZ = THREE.MathUtils.damp(
      currentKinematics.rightArmRotZ,
      targetRightArmZ,
      dampLambda,
      dt,
    );
    currentKinematics.leftLegRotX = THREE.MathUtils.damp(
      currentKinematics.leftLegRotX,
      targetLeftLegX,
      dampLambda,
      dt,
    );
    currentKinematics.leftLegRotZ = THREE.MathUtils.damp(
      currentKinematics.leftLegRotZ,
      targetLeftLegZ,
      dampLambda,
      dt,
    );
    currentKinematics.rightLegRotX = THREE.MathUtils.damp(
      currentKinematics.rightLegRotX,
      targetRightLegX,
      dampLambda,
      dt,
    );
    currentKinematics.rightLegRotZ = THREE.MathUtils.damp(
      currentKinematics.rightLegRotZ,
      targetRightLegZ,
      dampLambda,
      dt,
    );
    currentKinematics.torsoPitch = THREE.MathUtils.damp(
      currentKinematics.torsoPitch,
      targetTorsoPitch,
      dampLambda,
      dt,
    );
    currentKinematics.torsoYaw = THREE.MathUtils.damp(
      currentKinematics.torsoYaw,
      targetTorsoYaw,
      dampLambda,
      dt,
    );
    currentKinematics.torsoRoll = THREE.MathUtils.damp(
      currentKinematics.torsoRoll,
      targetTorsoRoll,
      dampLambda,
      dt,
    );
    currentKinematics.torsoBobY = THREE.MathUtils.damp(
      currentKinematics.torsoBobY,
      targetTorsoBobY,
      dampLambda,
      dt,
    );
    currentKinematics.headPitch = THREE.MathUtils.damp(
      currentKinematics.headPitch,
      targetHeadPitch,
      dampLambda,
      dt,
    );
    currentKinematics.headYaw = THREE.MathUtils.damp(
      currentKinematics.headYaw,
      targetHeadYaw,
      dampLambda,
      dt,
    );

    const velRaw = (currentKinematics.leftArmRotX - prevLeftArmX) / Math.max(0.004, dt);
    prevLeftArmX = currentKinematics.leftArmRotX;
    currentKinematics.strideVelocity = THREE.MathUtils.clamp(velRaw, -2.5, 2.5);

    if (torsoPivot) {
      torsoPivot.position.y = currentKinematics.torsoBobY;
      torsoPivot.rotation.set(
        currentKinematics.torsoPitch,
        currentKinematics.torsoYaw,
        currentKinematics.torsoRoll,
      );
    }
    if (headGroupRef) {
      headGroupRef.rotation.set(
        currentKinematics.headPitch,
        currentKinematics.headYaw,
        0,
      );
    }
    if (leftArmPivot) {
      leftArmPivot.rotation.set(
        currentKinematics.leftArmRotX,
        0,
        currentKinematics.leftArmRotZ,
      );
    }
    if (rightArmPivot) {
      rightArmPivot.rotation.set(
        currentKinematics.rightArmRotX,
        0,
        currentKinematics.rightArmRotZ,
      );
    }
    if (leftLegPivot) {
      leftLegPivot.rotation.set(
        currentKinematics.leftLegRotX,
        0,
        currentKinematics.leftLegRotZ,
      );
    }
    if (rightLegPivot) {
      rightLegPivot.rotation.set(
        currentKinematics.rightLegRotX,
        0,
        currentKinematics.rightLegRotZ,
      );
    }

    return currentKinematics;
  };

  const updateProfile = (next: BodyProfile) => {
    skinMat.color.set(next.skinToneHex);
    nailMat.color.set(next.skinToneHex).lerp(new THREE.Color('#F3E8E2'), 0.65);
    hairMat.color.set(
      next.hairToneHex || next.faceLandmarks?.hairToneHex || '#1C1918',
    );
    headTextureCtrl.update(
      next.skinToneHex,
      next.facePhotoDataUrl,
      next.faceLandmarks,
      next.sketchStyle ?? 'pencil',
    );

    const nextSig = JSON.stringify(next.faceLandmarks ?? null);
    if (headMesh && nextSig !== lastLandmarkSig) {
      lastLandmarkSig = nextSig;
      const oldGeo = headMesh.geometry;
      const nextGeo = createSculptedHeadGeometry(next.faceLandmarks);
      headMesh.geometry = nextGeo;
      geometriesToDispose.push(nextGeo);
      oldGeo.dispose();
    }
  };

  return {
    group,
    updateProfile,
    applyPose,
    dispose: () => {
      headTextureCtrl.dispose();
      ownTexturesToDispose.forEach((t) => t.dispose());
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
    },
  };
}
