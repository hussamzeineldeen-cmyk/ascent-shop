import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Environment,
  Lightformer,
  OrbitControls,
} from '@react-three/drei';
import { Eraser, Minus, Plus, RotateCw, Trash2 } from 'lucide-react';
import {
  getFabricStiffness,
  useClothPhysics,
  type ClothPhysicsController,
} from '../hooks/useClothPhysics';
import {
  isWearableGarment,
  type BodyPoseMode,
  type BodyProfile,
  type DesignSide,
  type GarmentColor,
  type GarmentSize,
  type GarmentType,
  type InteractionMode,
  type PlacedDesign,
  type RealGarmentState,
  type StageLightingMood,
  type WindMode,
} from '../types/studio';
import {
  attachClothSwayShader,
  createClothSwayUniforms,
} from '../three/clothShader';
import {
  createBrushedMetalNormalTexture,
  createCeramicNormalTexture,
  createContactShadowTexture,
  createCottonNormalTexture,
  createDenimTwillNormalTexture,
  createDermalSkinNormalTexture,
  createFleeceNormalTexture,
  createHairStrandNormalTexture,
  createLeatherNormalTexture,
  createPiqueNormalTexture,
  createPoplinNormalTexture,
  createRibKnitNormalTexture,
  createRipstopNormalTexture,
  createWoolNormalTexture,
  hitTestLayerAtUv,
  SidePrintCanvas,
  type PrintSurfaceMode,
} from '../three/fabricTextures';
import { buildGarmentModel, type BuiltGarment } from '../three/garmentBuilder';
import { buildRealGarmentShowcaseModel } from '../three/realGarmentBuilder';
import {
  buildHumanBodyGroup,
  type BuiltHumanBody,
} from '../three/humanBodyBuilder';
import {
  SIZE_SPECS,
  type GarmentSize as StudioGarmentSize,
} from '../types/studio';
import {
  ArPoseTrackerService,
  computeCoverCrop,
  type ArPoseFrame,
  type ScreenArmTrack,
} from '../lib/arPoseTracker';
import { ArOcclusionRenderer } from '../lib/arOcclusionRenderer';

export type GarmentCameraPreset = DesignSide | 'collar';

export interface GarmentViewportHandle {
  focusSide: (side: DesignSide) => void;
  focusPreset: (preset: GarmentCameraPreset) => void;
  resetCamera: () => void;
  triggerShake: (strength?: number) => void;
  captureSnapshot: () => string | null;
}

export type StageTheme = 'studio' | 'obsidian';

interface GarmentViewport3DProps {
  garment: GarmentType;
  color: GarmentColor;
  size: GarmentSize;
  activeSide: DesignSide;
  layers: PlacedDesign[];
  selectedLayerId: string | null;
  showHumanBody: boolean;
  poseMode?: BodyPoseMode;
  bodyProfile: BodyProfile;
  lighterOpen?: boolean;
  lighterFlame?: boolean;
  lighterColorHex?: string;
  fabricToneHex?: string;
  phoneModelId?: string;
  interactionMode: InteractionMode;
  autoSpin: boolean;
  autoSpinSpeed?: number;
  readOnlyPreview?: boolean;
  showHandles?: boolean;
  stageTheme?: StageTheme;
  lightingMood?: StageLightingMood;
  windMode?: WindMode;
  clothPhysics?: ClothPhysicsController;
  arMirrorActive?: boolean;
  arCameraStream?: MediaStream | null;
  arFacingMode?: 'user' | 'environment';
  arScale?: number;
  arOffsetY?: number;
  realGarment?: RealGarmentState | null;
  onArTrackingStateChange?: (state: {
    status: 'loading' | 'searching' | 'locked' | 'error';
    armsOccluding: boolean;
    hasHips: boolean;
    errorMessage?: string;
  }) => void;
  onSelectLayer: (layerId: string | null) => void;
  onDesignMove: (layerId: string, x: number, y: number) => void;
  onDesignTransform?: (layerId: string, patch: Partial<PlacedDesign>) => void;
  onDeleteLayer?: (layerId: string) => void;
  onToggleLighterOpen?: () => void;
  onActiveSideAutoSelect?: (side: DesignSide) => void;
  onStageTap?: () => void;
}

interface SceneApi {
  focusSide: (side: DesignSide) => void;
  focusPreset: (preset: GarmentCameraPreset) => void;
  resetCamera: () => void;
  triggerShake: (strength?: number) => void;
  captureSnapshot: () => string | null;
}

interface ProjectedFrameState {
  visible: boolean;
  layerId: string | null;
  cx: number;
  cy: number;
  nw: [number, number];
  ne: [number, number];
  se: [number, number];
  sw: [number, number];
  rotKnob: [number, number];
  topMid: [number, number];
  side: DesignSide;
}

interface HandleDomRefs {
  container: HTMLDivElement | null;
  svgPolygon: SVGPolygonElement | null;
  svgRotLine: SVGLineElement | null;
  nw: HTMLButtonElement | null;
  ne: HTMLButtonElement | null;
  se: HTMLButtonElement | null;
  sw: HTMLButtonElement | null;
  rotKnob: HTMLButtonElement | null;
  actionBar: HTMLDivElement | null;
}

interface UvTriangle {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  u2: number;
  v2: number;
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  p2: THREE.Vector3;
  normal: THREE.Vector3;
}

interface CachedDesignAnchors {
  layerId: string;
  mesh: THREE.Mesh;
  side: DesignSide;
  center: THREE.Vector3;
  nw: THREE.Vector3;
  ne: THREE.Vector3;
  se: THREE.Vector3;
  sw: THREE.Vector3;
  normal: THREE.Vector3;
}

const _vec2 = new THREE.Vector2();
const _spherical = new THREE.Spherical();
const _offsetVec = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _projVec = new THREE.Vector3();
const _worldNorm = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _worldCenter = new THREE.Vector3();
const _mat3 = new THREE.Matrix3();
const _arQuatFlip = new THREE.Quaternion();
const _arQuatTilt = new THREE.Quaternion();
const _arQuatTorsoTarget = new THREE.Quaternion();
const _arEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _arVecA = new THREE.Vector3();
const _arVecB = new THREE.Vector3();
const _arVecC = new THREE.Vector3();
const _arSleeveQuat = new THREE.Quaternion();
const _arIdentityQuat = new THREE.Quaternion();
const _arAxisY = new THREE.Vector3(0, 1, 0);

interface ArGarmentFitMetrics {
  kind: 'top' | 'bottom' | 'head' | 'scarf' | 'other';
  shoulderSpanLocal: number;
  shoulderAnchorLocalY: number;
  torsoLengthLocal: number;
  hipAnchorLocalY: number;
  hipSpanLocal: number;
  sizeScale: number;
  groupPosY: number;
  isShortSleeve: boolean;
}

function getArGarmentFitMetrics(
  garment: GarmentType,
  size: StudioGarmentSize,
  isRealGarmentPreview: boolean,
): ArGarmentFitMetrics {
  const sizeScale = SIZE_SPECS[size]?.scale ?? 1.0;

  if (isRealGarmentPreview) {
    return {
      kind: 'top',
      shoulderSpanLocal: 1.02,
      shoulderAnchorLocalY: 0.48,
      torsoLengthLocal: 1.24,
      hipAnchorLocalY: -0.68,
      hipSpanLocal: 0.96,
      sizeScale: 1.0,
      groupPosY: 0,
      isShortSleeve: garment === 'tshirt',
    };
  }

  if (
    garment === 'pant' ||
    garment === 'shorts' ||
    garment === 'jeans' ||
    garment === 'cargo_pants' ||
    garment === 'joggers' ||
    garment === 'sweatpants' ||
    garment === 'skirt'
  ) {
    const isShortBottom = garment === 'shorts';
    const isSkirt = garment === 'skirt';
    const gScale = (isSkirt ? 0.95 : 0.92) * sizeScale;
    const gPosY = isShortBottom ? 0.32 : isSkirt ? 0.34 : 0.48;
    return {
      kind: 'bottom',
      shoulderSpanLocal: 0.96,
      shoulderAnchorLocalY: 0.34 * gScale + gPosY,
      torsoLengthLocal: 1.1,
      hipAnchorLocalY: 0.32 * gScale + gPosY,
      hipSpanLocal: 0.94 * gScale,
      sizeScale: gScale,
      groupPosY: gPosY,
      isShortSleeve: false,
    };
  }

  if (garment === 'cap' || garment === 'beanie') {
    const gScale = garment === 'beanie' ? 1.06 : 1.05;
    return {
      kind: 'head',
      shoulderSpanLocal: 0.96,
      shoulderAnchorLocalY: 0.16 * gScale - 0.18,
      torsoLengthLocal: 0.65,
      hipAnchorLocalY: 0,
      hipSpanLocal: 0.92,
      sizeScale: gScale,
      groupPosY: -0.18,
      isShortSleeve: false,
    };
  }

  if (garment === 'scarf') {
    return {
      kind: 'scarf',
      shoulderSpanLocal: 0.96,
      shoulderAnchorLocalY: 0.34 * 1.04 - 0.06,
      torsoLengthLocal: 1.0,
      hipAnchorLocalY: 0,
      hipSpanLocal: 0.92,
      sizeScale: 1.04,
      groupPosY: -0.06,
      isShortSleeve: false,
    };
  }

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
    garment === 'overcoat' ||
    garment === 'dress'
  ) {
    const shoulderX =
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
    const groupPosY = garment === 'overcoat' ? 0.14 : garment === 'dress' ? 0.22 : 0.02;
    const shoulderPivotY = 0.535;
    const torsoSpan = garment === 'overcoat' || garment === 'dress' ? 1.66 : 1.28;
    return {
      kind: 'top',
      shoulderSpanLocal: shoulderX * 0.88 * 2 * sizeScale,
      shoulderAnchorLocalY: shoulderPivotY * sizeScale + groupPosY,
      torsoLengthLocal: torsoSpan * sizeScale,
      hipAnchorLocalY: -0.74 * sizeScale + groupPosY,
      hipSpanLocal: 1.05 * sizeScale,
      sizeScale,
      groupPosY,
      isShortSleeve: garment === 'tshirt' || garment === 'polo' || garment === 'dress',
    };
  }

  return {
    kind: 'other',
    shoulderSpanLocal: 1.0,
    shoulderAnchorLocalY: 0.25,
    torsoLengthLocal: 1.1,
    hipAnchorLocalY: -0.5,
    hipSpanLocal: 0.95,
    sizeScale: 1.0,
    groupPosY: 0,
    isShortSleeve: true,
  };
}

function solveSleeveQuaternion(params: {
  arm: ScreenArmTrack;
  side: -1 | 1;
  isShortSleeve: boolean;
  invTorsoQuat: THREE.Quaternion;
  arScaleVec: THREE.Vector3;
  outQuat: THREE.Quaternion;
}): boolean {
  const { arm, side, isShortSleeve, invTorsoQuat, arScaleVec, outQuat } = params;
  if (!arm.elbowVisible) {
    outQuat.identity();
    return false;
  }

  // Rest sleeve direction in unscaled torsoRigPivot local coordinates
  const restDir = _arVecA
    .set(
      side * 0.30,
      isShortSleeve ? -0.355 : -0.915,
      isShortSleeve ? 0.025 : 0.055,
    )
    .normalize();

  // Upper arm world vector
  const upperDir = _arVecB.subVectors(arm.elbow.world, arm.shoulder.world);
  if (upperDir.lengthSq() < 1e-5) {
    outQuat.identity();
    return false;
  }
  upperDir.normalize();

  if (!isShortSleeve && arm.wristVisible) {
    const foreDir = _arVecC.subVectors(arm.wrist.world, arm.elbow.world);
    if (foreDir.lengthSq() > 1e-5) {
      foreDir.normalize();
      upperDir.multiplyScalar(0.65).addScaledVector(foreDir, 0.35).normalize();
    }
  }

  // Remove non-uniform AR garment scaling before rotating into torso local space
  upperDir.set(
    upperDir.x / Math.max(0.25, arScaleVec.x),
    upperDir.y / Math.max(0.25, arScaleVec.y),
    upperDir.z / Math.max(0.25, arScaleVec.z),
  );
  upperDir.applyQuaternion(invTorsoQuat).normalize();

  outQuat.setFromUnitVectors(restDir, upperDir);

  // Clamp excessive shoulder rotation (> 118 deg) caused by noisy landmarks
  const wClamped = THREE.MathUtils.clamp(outQuat.w, -1, 1);
  const angle = 2 * Math.acos(Math.abs(wClamped));
  const maxAngle = 2.06;
  if (angle > maxAngle) {
    outQuat.slerp(_arIdentityQuat, 1 - maxAngle / angle);
  }
  return true;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getSurfaceModeForGarment(garment: GarmentType): PrintSurfaceMode {
  if (garment === 'purse') return 'leather';
  if (garment === 'lighter' || garment === 'thermo_cup') return 'metal';
  if (garment === 'mug' || garment === 'coffee_cup') return 'ceramic';
  if (garment === 'glass_tumbler' || garment === 'iced_glass' || garment === 'wine_glass') {
    return 'glass';
  }
  if (garment === 'phone') return 'polycarbonate';
  if (garment === 'shirt') return 'poplin';
  if (garment === 'polo') return 'pique';
  if (garment === 'jeans') return 'denim';
  if (garment === 'cargo_pants') return 'twill_cargo';
  if (garment === 'dress' || garment === 'skirt') return 'poly_drape';
  if (garment === 'jacket' || garment === 'puffer_jacket') return 'ripstop';
  if (garment === 'overcoat' || garment === 'scarf' || garment === 'varsity_jacket') return 'wool';
  if (
    garment === 'hoodie' ||
    garment === 'zip_hoodie' ||
    garment === 'sweatshirt' ||
    garment === 'sweater' ||
    garment === 'fleece' ||
    garment === 'pant' ||
    garment === 'shorts' ||
    garment === 'joggers' ||
    garment === 'sweatpants' ||
    garment === 'beanie'
  ) {
    return 'fleece';
  }
  return 'cotton';
}

function getCameraDistanceForGarment(
  garment: GarmentType,
  showHumanBody: boolean,
  aspect = 1.4,
): number {
  let base = 3.35;
  switch (garment) {
    case 'cap':
    case 'beanie':
      base = showHumanBody ? 2.85 : 2.55;
      break;
    case 'scarf':
      base = showHumanBody ? 3.15 : 2.8;
      break;
    case 'phone':
      base = 2.85;
      break;
    case 'lighter':
      base = 2.65;
      break;
    case 'mug':
    case 'coffee_cup':
    case 'glass_tumbler':
    case 'iced_glass':
    case 'thermo_cup':
    case 'wine_glass':
      base = 2.85;
      break;
    case 'purse':
    case 'tote':
      base = 3.0;
      break;
    case 'pant':
    case 'shorts':
    case 'jeans':
    case 'cargo_pants':
    case 'joggers':
    case 'sweatpants':
    case 'skirt':
    case 'dress':
    case 'overcoat':
      base = 3.95;
      break;
    default:
      base = showHumanBody && isWearableGarment(garment) ? 3.95 : 3.35;
      break;
  }
  if (aspect < 0.85) {
    return base / Math.max(0.64, aspect * 1.15);
  }
  return base;
}

function getShadowPlaneY(garment: GarmentType, showHumanBody: boolean): number {
  if (garment === 'cap' || garment === 'beanie') return showHumanBody ? -0.95 : -0.78;
  if (garment === 'scarf') return showHumanBody ? -0.95 : -0.82;
  if (garment === 'purse' || garment === 'tote') return -1.1;
  if (
    garment === 'phone' ||
    garment === 'lighter' ||
    garment === 'mug' ||
    garment === 'coffee_cup' ||
    garment === 'glass_tumbler' ||
    garment === 'iced_glass' ||
    garment === 'thermo_cup' ||
    garment === 'wine_glass'
  ) {
    return -0.95;
  }
  if (showHumanBody && isWearableGarment(garment)) return -1.65;
  if (garment === 'overcoat' || garment === 'dress') return -1.42;
  return -1.25;
}

function getOrbitTargetY(garment: GarmentType, showHumanBody: boolean): number {
  if (garment === 'cap' || garment === 'beanie') return showHumanBody ? 0.05 : -0.02;
  if (garment === 'scarf') return showHumanBody ? 0.16 : 0.0;
  if (garment === 'purse' || garment === 'tote') return -0.06;
  if (
    garment === 'phone' ||
    garment === 'lighter' ||
    garment === 'mug' ||
    garment === 'coffee_cup' ||
    garment === 'glass_tumbler' ||
    garment === 'iced_glass' ||
    garment === 'thermo_cup' ||
    garment === 'wine_glass'
  ) {
    return 0.0;
  }
  if (showHumanBody && isWearableGarment(garment)) return 0.05;
  return -0.04;
}

function getAzimuthForSide(side: DesignSide): number {
  switch (side) {
    case 'front':
      return 0;
    case 'back':
      return Math.PI;
    case 'left_sleeve':
      return -Math.PI * 0.5;
    case 'right_sleeve':
      return Math.PI * 0.5;
  }
}

function getCollarFocusPose(garment: GarmentType): {
  targetY: number;
  radius: number;
  polar: number;
  azimuth: number;
} {
  switch (garment) {
    case 'cap':
    case 'beanie':
      return { targetY: 0.04, radius: 1.65, polar: Math.PI * 0.42, azimuth: 0.28 };
    case 'scarf':
      return { targetY: 0.22, radius: 1.65, polar: Math.PI * 0.4, azimuth: 0.24 };
    case 'purse':
    case 'tote':
      return { targetY: 0.14, radius: 1.75, polar: Math.PI * 0.44, azimuth: 0.22 };
    case 'phone':
      return { targetY: 0.34, radius: 1.6, polar: Math.PI * 0.42, azimuth: 0.22 };
    case 'lighter':
      return { targetY: 0.22, radius: 1.5, polar: Math.PI * 0.4, azimuth: 0.28 };
    case 'mug':
    case 'coffee_cup':
    case 'glass_tumbler':
    case 'iced_glass':
    case 'thermo_cup':
    case 'wine_glass':
      return { targetY: 0.34, radius: 1.65, polar: Math.PI * 0.38, azimuth: 0.3 };
    case 'pant':
    case 'shorts':
    case 'jeans':
    case 'cargo_pants':
    case 'joggers':
    case 'sweatpants':
    case 'skirt':
      return { targetY: 0.62, radius: 1.85, polar: Math.PI * 0.39, azimuth: 0.2 };
    case 'hoodie':
    case 'zip_hoodie':
    case 'sweatshirt':
    case 'jacket':
    case 'varsity_jacket':
    case 'puffer_jacket':
    case 'fleece':
    case 'overcoat':
      return { targetY: 0.68, radius: 1.65, polar: Math.PI * 0.36, azimuth: 0.22 };
    default:
      return { targetY: 0.72, radius: 1.52, polar: Math.PI * 0.35, azimuth: 0.18 };
  }
}

function buildUvTriangles(mesh: THREE.Mesh): UvTriangle[] {
  const geo = mesh.geometry;
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  if (!posAttr || !uvAttr) return [];

  const index = geo.getIndex();
  const tris: UvTriangle[] = [];
  const count = index ? index.count : posAttr.count;
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();

  for (let i = 0; i < count; i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;

    const p0 = new THREE.Vector3().fromBufferAttribute(posAttr, a);
    const p1 = new THREE.Vector3().fromBufferAttribute(posAttr, b);
    const p2 = new THREE.Vector3().fromBufferAttribute(posAttr, c);

    e1.subVectors(p1, p0);
    e2.subVectors(p2, p0);
    const normal = new THREE.Vector3().crossVectors(e1, e2).normalize();

    tris.push({
      u0: uvAttr.getX(a),
      v0: uvAttr.getY(a),
      u1: uvAttr.getX(b),
      v1: uvAttr.getY(b),
      u2: uvAttr.getX(c),
      v2: uvAttr.getY(c),
      p0,
      p1,
      p2,
      normal,
    });
  }
  return tris;
}

function sampleMeshAtUv(
  tris: UvTriangle[],
  u: number,
  v: number,
  outPos: THREE.Vector3,
  outNorm?: THREE.Vector3,
): boolean {
  if (tris.length === 0) return false;

  let bestTri: UvTriangle | null = null;
  let bestDistSq = Infinity;
  let bestL0 = 0.33;
  let bestL1 = 0.33;
  let bestL2 = 0.34;

  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    const det = (t.v1 - t.v2) * (t.u0 - t.u2) + (t.u2 - t.u1) * (t.v0 - t.v2);
    if (Math.abs(det) < 1e-8) continue;

    const l0 = ((t.v1 - t.v2) * (u - t.u2) + (t.u2 - t.u1) * (v - t.v2)) / det;
    const l1 = ((t.v2 - t.v0) * (u - t.u2) + (t.u0 - t.u2) * (v - t.v2)) / det;
    const l2 = 1 - l0 - l1;

    if (l0 >= -0.02 && l1 >= -0.02 && l2 >= -0.02) {
      outPos
        .set(0, 0, 0)
        .addScaledVector(t.p0, l0)
        .addScaledVector(t.p1, l1)
        .addScaledVector(t.p2, l2);
      if (outNorm) outNorm.copy(t.normal);
      return true;
    }

    const cu = (t.u0 + t.u1 + t.u2) / 3;
    const cv = (t.v0 + t.v1 + t.v2) / 3;
    const dSq = (cu - u) * (cu - u) + (cv - v) * (cv - v);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestTri = t;
      bestL0 = Math.max(0, Math.min(1, l0));
      bestL1 = Math.max(0, Math.min(1, l1));
      bestL2 = 1 - bestL0 - bestL1;
    }
  }

  if (!bestTri) return false;
  outPos
    .set(0, 0, 0)
    .addScaledVector(bestTri.p0, bestL0)
    .addScaledVector(bestTri.p1, bestL1)
    .addScaledVector(bestTri.p2, bestL2);
  if (outNorm) outNorm.copy(bestTri.normal);
  return true;
}

function wrapDegrees(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (Math.abs(d) < 3) d = 0;
  else if (Math.abs(d - 90) < 3) d = 90;
  else if (Math.abs(d + 90) < 3) d = -90;
  else if (Math.abs(Math.abs(d) - 180) < 3) d = 180;
  return Math.round(d);
}

interface GarmentStageSceneProps extends GarmentViewport3DProps {
  isSoftwareGl: boolean;
  sceneApiRef: MutableRefObject<SceneApi | null>;
  handleDomRefs: MutableRefObject<HandleDomRefs>;
  projectedFrameRef: MutableRefObject<ProjectedFrameState>;
  controlsLockRef: MutableRefObject<(locked: boolean) => void>;
  arVideoElRef: MutableRefObject<HTMLVideoElement | null>;
  arOcclusionCanvasRef: MutableRefObject<HTMLCanvasElement | null>;
  arPoseFrameRef: MutableRefObject<ArPoseFrame | null>;
  arLastLockedMsRef: MutableRefObject<number>;
  onHoverChange: (hovering: boolean) => void;
  onGestureStatus: (status: string | null) => void;
}

function GarmentStageScene({
  garment,
  color,
  size,
  activeSide,
  layers,
  selectedLayerId,
  showHumanBody,
  poseMode = 'stand',
  bodyProfile,
  lighterOpen = false,
  lighterFlame = false,
  lighterColorHex,
  fabricToneHex,
  phoneModelId,
  interactionMode,
  autoSpin,
  autoSpinSpeed = 1.15,
  readOnlyPreview = false,
  showHandles = true,
  stageTheme = 'obsidian',
  lightingMood,
  windMode = 'breeze',
  clothPhysics,
  arMirrorActive = false,
  arFacingMode = 'user',
  arScale = 1,
  arOffsetY = 0,
  realGarment = null,
  onSelectLayer,
  onDesignMove,
  onDesignTransform,
  onToggleLighterOpen,
  onActiveSideAutoSelect,
  onStageTap,
  isSoftwareGl,
  sceneApiRef,
  handleDomRefs,
  projectedFrameRef,
  controlsLockRef,
  arVideoElRef,
  arOcclusionCanvasRef,
  arPoseFrameRef,
  arLastLockedMsRef,
  onHoverChange,
  onGestureStatus,
}: GarmentStageSceneProps) {
  const { camera, gl, scene, size: viewportSize, invalidate } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const arPivotRef = useRef<THREE.Group | null>(null);
  const clothPivotRef = useRef<THREE.Group | null>(null);
  const [builtGarment, setBuiltGarment] = useState<BuiltGarment | null>(null);
  const builtRef = useRef<BuiltGarment | null>(null);
  const builtBodyRef = useRef<BuiltHumanBody | null>(null);
  const prewarmedRef = useRef(false);
  const isDraggingGraphicRef = useRef(false);
  const isOrbitingRef = useRef(false);
  const uvCacheRef = useRef<
    Record<DesignSide, { mesh: THREE.Mesh; tris: UvTriangle[] } | null>
  >({
    front: null,
    back: null,
    left_sleeve: null,
    right_sleeve: null,
  });
  const anchorsRef = useRef<CachedDesignAnchors | null>(null);

  const resolvedMood: StageLightingMood =
    lightingMood ?? (stageTheme === 'studio' ? 'gallery_daylight' : 'obsidian_rim');

  const fallbackPhysics = useClothPhysics({
    garment,
    enabled: !clothPhysics,
    windMode,
  });
  const activePhysics = clothPhysics ?? fallbackPhysics;
  const activePhysicsRef = useRef(activePhysics);
  activePhysicsRef.current = activePhysics;

  const isRealGarmentPreview = Boolean(
    realGarment?.frontImageDataUrl && realGarment.previewIn3D,
  );
  const realGarmentSig =
    isRealGarmentPreview && realGarment
      ? `${realGarment.frontImageDataUrl.length}:${realGarment.frontImageDataUrl.slice(-24)}|${realGarment.backImageDataUrl?.length ?? 0}:${realGarment.backImageDataUrl?.slice(-24) ?? ''}|${realGarment.keepBackground ? '1' : '0'}|${realGarment.edgeTolerance}|${realGarment.spec.title}`
      : '';

  const bodyScanSig = bodyProfile.bodyScan ? JSON.stringify(bodyProfile.bodyScan) : '';
  const effectiveShowBody = Boolean(
    !isRealGarmentPreview &&
      showHumanBody &&
      !arMirrorActive &&
      bodyProfile.bodyScan &&
      isWearableGarment(garment),
  );

  const propsRef = useRef({
    garment,
    color,
    size,
    activeSide,
    layers,
    selectedLayerId,
    showHumanBody: effectiveShowBody,
    poseMode,
    bodyProfile,
    lighterOpen,
    lighterFlame,
    lighterColorHex,
    fabricToneHex,
    interactionMode,
    autoSpin,
    readOnlyPreview,
    showHandles,
    arMirrorActive,
    arFacingMode,
    arScale,
    arOffsetY,
    isRealGarmentPreview,
    onSelectLayer,
    onDesignMove,
    onDesignTransform,
    onToggleLighterOpen,
    onActiveSideAutoSelect,
    onStageTap,
  });
  propsRef.current = {
    garment,
    color,
    size,
    activeSide,
    layers,
    selectedLayerId,
    showHumanBody: effectiveShowBody,
    poseMode,
    bodyProfile,
    lighterOpen,
    lighterFlame,
    lighterColorHex,
    fabricToneHex,
    interactionMode,
    autoSpin,
    readOnlyPreview,
    showHandles,
    arMirrorActive,
    arFacingMode,
    arScale,
    arOffsetY,
    isRealGarmentPreview,
    onSelectLayer,
    onDesignMove,
    onDesignTransform,
    onToggleLighterOpen,
    onActiveSideAutoSelect,
    onStageTap,
  };

  useEffect(() => {
    controlsLockRef.current = (locked: boolean) => {
      if (controlsRef.current) {
        controlsRef.current.enabled = !locked;
      }
      if (locked) {
        camAnimRef.current.active = false;
      }
    };
  }, [controlsLockRef]);

  const stageResources = useMemo(() => {
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    const cottonNormalMap = createCottonNormalTexture();
    const poplinNormalMap = createPoplinNormalTexture();
    const fleeceNormalMap = createFleeceNormalTexture();
    const ripstopNormalMap = createRipstopNormalTexture();
    const woolNormalMap = createWoolNormalTexture();
    const ribNormalMap = createRibKnitNormalTexture();
    const denimNormalMap = createDenimTwillNormalTexture();
    const piqueNormalMap = createPiqueNormalTexture();
    const leatherNormalMap = createLeatherNormalTexture();
    const metalNormalMap = createBrushedMetalNormalTexture();
    const ceramicNormalMap = createCeramicNormalTexture();
    const skinNormalMap = createDermalSkinNormalTexture();
    const hairNormalMap = createHairStrandNormalTexture();
    const groundShadowTex = createContactShadowTexture();
    const clothUniforms = createClothSwayUniforms();

    // Build seamless curved photographic infinity cyclorama sweep geometry once
    const cycPoints: THREE.Vector2[] = [];
    // Flat floor leading forward to x=0..6.5
    cycPoints.push(new THREE.Vector2(6.5, 0));
    cycPoints.push(new THREE.Vector2(1.2, 0));
    // Smooth architectural quarter-ellipse cove curving up into studio wall
    const coveSteps = 16;
    for (let i = 0; i <= coveSteps; i++) {
      const a = (i / coveSteps) * (Math.PI * 0.5);
      const z = -2.4 - Math.sin(a) * 3.1;
      const y = (1 - Math.cos(a)) * 3.1;
      cycPoints.push(new THREE.Vector2(-z, y));
    }
    cycPoints.push(new THREE.Vector2(5.5, 8.6));

    const cycWidth = 22;
    const cycSegs = 28;
    const cycCols = cycSegs + 1;
    const cycRows = cycPoints.length;
    const cycPos = new Float32Array(cycRows * cycCols * 3);
    const cycIdx: number[] = [];
    for (let r = 0; r < cycRows; r++) {
      const pt = cycPoints[r];
      // pt.x stores forward-to-back distance along -Z, pt.y stores height Y
      const zPos = r <= 1 ? 6.5 - r * 7.7 : -pt.x;
      for (let c = 0; c < cycCols; c++) {
        const u = c / cycSegs - 0.5;
        const x = u * cycWidth;
        // Subtle wrap curve in X along the back wall so edges never show hard corners
        const backCurveZ = r > 1 ? Math.pow(Math.abs(u) * 2, 2) * 2.2 : 0;
        const vIdx = r * cycCols + c;
        cycPos[vIdx * 3] = x;
        cycPos[vIdx * 3 + 1] = pt.y;
        cycPos[vIdx * 3 + 2] = zPos + backCurveZ;
      }
    }
    for (let r = 0; r < cycRows - 1; r++) {
      for (let c = 0; c < cycCols - 1; c++) {
        const a = r * cycCols + c;
        const b = a + 1;
        const d = (r + 1) * cycCols + c;
        const e = d + 1;
        cycIdx.push(a, d, b, b, d, e);
      }
    }
    const cycloramaGeo = new THREE.BufferGeometry();
    cycloramaGeo.setAttribute('position', new THREE.BufferAttribute(cycPos, 3));
    cycloramaGeo.setIndex(cycIdx);
    cycloramaGeo.computeVertexNormals();

    const frontCanvas = new SidePrintCanvas(maxAniso, () => invalidate());
    const backCanvas = new SidePrintCanvas(maxAniso, () => invalidate());
    const leftSleeveCanvas = new SidePrintCanvas(maxAniso, () => invalidate());
    const rightSleeveCanvas = new SidePrintCanvas(maxAniso, () => invalidate());

    const createPrintMaterial = (canvas: SidePrintCanvas) => {
      const mat = new THREE.MeshPhysicalMaterial({
        map: canvas.texture,
        roughnessMap: canvas.roughnessTexture,
        bumpMap: canvas.bumpTexture,
        bumpScale: 0.024,
        normalMap: cottonNormalMap,
        normalScale: new THREE.Vector2(0.56, 0.56),
        roughness: 1.0,
        metalness: 0.02,
        sheen: 0.64,
        sheenRoughness: 0.76,
        sheenColor: new THREE.Color(0xffffff),
        clearcoat: 0,
        clearcoatRoughness: 0.34,
        side: THREE.FrontSide,
      });
      attachClothSwayShader(mat, clothUniforms);
      return mat;
    };

    const frontMaterial = createPrintMaterial(frontCanvas);
    const backMaterial = createPrintMaterial(backCanvas);
    const leftSleeveMaterial = createPrintMaterial(leftSleeveCanvas);
    const rightSleeveMaterial = createPrintMaterial(rightSleeveCanvas);

    return {
      cottonNormalMap,
      poplinNormalMap,
      fleeceNormalMap,
      ripstopNormalMap,
      woolNormalMap,
      ribNormalMap,
      denimNormalMap,
      piqueNormalMap,
      leatherNormalMap,
      metalNormalMap,
      ceramicNormalMap,
      skinNormalMap,
      hairNormalMap,
      groundShadowTex,
      cycloramaGeo,
      clothUniforms,
      frontCanvas,
      backCanvas,
      leftSleeveCanvas,
      rightSleeveCanvas,
      frontMaterial,
      backMaterial,
      leftSleeveMaterial,
      rightSleeveMaterial,
    };
  }, [gl, invalidate]);

  useEffect(() => {
    return () => {
      builtBodyRef.current?.dispose();
      builtBodyRef.current = null;
      builtRef.current?.dispose();
      builtRef.current = null;
      stageResources.frontCanvas.dispose();
      stageResources.backCanvas.dispose();
      stageResources.leftSleeveCanvas.dispose();
      stageResources.rightSleeveCanvas.dispose();
      stageResources.frontMaterial.dispose();
      stageResources.backMaterial.dispose();
      stageResources.leftSleeveMaterial.dispose();
      stageResources.rightSleeveMaterial.dispose();
      stageResources.cottonNormalMap.dispose();
      stageResources.poplinNormalMap.dispose();
      stageResources.fleeceNormalMap.dispose();
      stageResources.ripstopNormalMap.dispose();
      stageResources.woolNormalMap.dispose();
      stageResources.ribNormalMap.dispose();
      stageResources.denimNormalMap.dispose();
      stageResources.piqueNormalMap.dispose();
      stageResources.leatherNormalMap.dispose();
      stageResources.metalNormalMap.dispose();
      stageResources.ceramicNormalMap.dispose();
      stageResources.skinNormalMap.dispose();
      stageResources.hairNormalMap.dispose();
      stageResources.groundShadowTex.dispose();
      stageResources.cycloramaGeo.dispose();
    };
  }, [stageResources]);

  const camAnimRef = useRef({
    active: false,
    targetAzimuth: 0,
    targetPolar: Math.PI * 0.47,
    targetRadius: 3.35,
    targetY: -0.04,
  });

  // Rebuild procedural product mesh (or True-Image Real Garment 3D showcase)
  useEffect(() => {
    if (builtBodyRef.current) {
      builtBodyRef.current.dispose();
      builtBodyRef.current = null;
    }
    if (builtRef.current) {
      builtRef.current.dispose();
      builtRef.current = null;
    }

    if (isRealGarmentPreview && realGarment) {
      stageResources.clothUniforms.uFabricStiffness.value = 0.52;
      stageResources.clothUniforms.uClothFlex.value = 1.0;
      stageResources.clothUniforms.uFuzzStrength.value = 0.16;

      const builtReal = buildRealGarmentShowcaseModel({
        realGarment,
        clothNormalMap: stageResources.cottonNormalMap,
        clothUniforms: stageResources.clothUniforms,
        maxAnisotropy: gl.capabilities.getMaxAnisotropy(),
        onTextureUpdated: () => invalidate(),
      });

      builtRef.current = builtReal;
      uvCacheRef.current = {
        front: null,
        back: null,
        left_sleeve: null,
        right_sleeve: null,
      };
      anchorsRef.current = null;
      setBuiltGarment(builtReal);

      const aspect =
        viewportSize.height > 0 ? viewportSize.width / viewportSize.height : 1.4;
      const dist = aspect < 0.85 ? 3.2 : 2.75;
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0, 0);
        controlsRef.current.update();
      }
      camAnimRef.current.targetRadius = dist;
      camAnimRef.current.targetY = 0;
      camAnimRef.current.active = true;
      activePhysicsRef.current.triggerSettle();
      invalidate();
      return;
    }

    const surfaceMode = getSurfaceModeForGarment(garment);
    const isLeather = surfaceMode === 'leather';
    const isMetal = surfaceMode === 'metal';
    const isCeramic = surfaceMode === 'ceramic';
    const isGlass = surfaceMode === 'glass';
    const isPoly = surfaceMode === 'polycarbonate';
    const isPoplin = surfaceMode === 'poplin';
    const isPique = surfaceMode === 'pique';
    const isDenim = surfaceMode === 'denim';
    const isCargoTwill = surfaceMode === 'twill_cargo';
    const isPolyDrape = surfaceMode === 'poly_drape';
    const isRipstop = surfaceMode === 'ripstop';
    const isWool = surfaceMode === 'wool';
    const isFleece = surfaceMode === 'fleece';

    const activeNormal = isGlass
      ? null
      : isMetal
        ? stageResources.metalNormalMap
        : isCeramic
          ? stageResources.ceramicNormalMap
          : isLeather
            ? stageResources.leatherNormalMap
            : isDenim
              ? stageResources.denimNormalMap
              : isPique
                ? stageResources.piqueNormalMap
                : isPoplin
                  ? stageResources.poplinNormalMap
                  : isRipstop || isCargoTwill
                    ? stageResources.ripstopNormalMap
                    : isWool
                      ? stageResources.woolNormalMap
                      : isFleece
                        ? stageResources.fleeceNormalMap
                        : stageResources.cottonNormalMap;

    const normalStrength = isGlass
      ? 0
      : isMetal
        ? 0.25
        : isCeramic
          ? 0.16
          : isPoly
            ? 0.04
            : isLeather
              ? 0.62
              : isDenim || isCargoTwill
                ? 0.68
                : isPique
                  ? 0.64
                  : isPoplin || isPolyDrape
                    ? 0.50
                    : isRipstop
                      ? 0.44
                      : isWool || isFleece
                        ? 0.74
                        : 0.58;
    const bumpScale = isGlass || isMetal || isPoly || isCeramic ? 0.008 : isLeather ? 0.012 : 0.026;
    const clearcoat = isGlass
      ? 0.88
      : isCeramic
        ? 0.48
        : isMetal
          ? 0.26
          : isLeather
            ? 0.22
            : isRipstop
              ? 0.14
              : isPoly
                ? 0.16
                : 0;
    const sheen =
      isGlass || isMetal || isCeramic
        ? 0
        : isPoly
          ? 0.08
          : isLeather
            ? 0.16
            : isRipstop
              ? 0.34
              : isDenim || isCargoTwill
                ? 0.38
                : isWool
                  ? 0.86
                  : isFleece
                    ? 0.80
                    : isPolyDrape
                      ? 0.68
                      : isPique
                        ? 0.56
                        : isPoplin
                          ? 0.46
                          : 0.64;
    const metalness = isMetal ? 0.72 : isRipstop ? 0.05 : isPoly ? 0.05 : isGlass ? 0.0 : 0.01;

    const allPrintCanvases = [
      { mat: stageResources.frontMaterial, canvas: stageResources.frontCanvas },
      { mat: stageResources.backMaterial, canvas: stageResources.backCanvas },
      { mat: stageResources.leftSleeveMaterial, canvas: stageResources.leftSleeveCanvas },
      { mat: stageResources.rightSleeveMaterial, canvas: stageResources.rightSleeveCanvas },
    ];
    allPrintCanvases.forEach(({ mat, canvas }) => {
      mat.normalMap = activeNormal;
      mat.normalScale.set(normalStrength, normalStrength);
      mat.bumpScale = bumpScale;
      mat.clearcoat = clearcoat;
      mat.sheen = sheen;
      mat.sheenRoughness =
        isWool || isFleece
          ? 0.84
          : isPolyDrape
            ? 0.56
            : isPoplin
              ? 0.64
              : 0.75;
      mat.metalness = metalness;
      mat.side = THREE.FrontSide;
      mat.transparent = isGlass;
      mat.alphaTest = isGlass ? 0.04 : 0;
      mat.depthWrite = !isGlass;
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -2;
      mat.polygonOffsetUnits = -2;
      mat.roughnessMap = isGlass ? null : canvas.roughnessTexture;
      mat.roughness = isGlass ? 0.16 : 1.0;
      mat.needsUpdate = true;
    });

    stageResources.clothUniforms.uFabricStiffness.value = getFabricStiffness(garment);
    const isClothWearable =
      garment !== 'phone' &&
      garment !== 'lighter' &&
      garment !== 'mug' &&
      garment !== 'coffee_cup' &&
      garment !== 'glass_tumbler' &&
      garment !== 'iced_glass' &&
      garment !== 'thermo_cup' &&
      garment !== 'wine_glass' &&
      garment !== 'purse' &&
      garment !== 'tote' &&
      garment !== 'cap' &&
      garment !== 'beanie';
    stageResources.clothUniforms.uClothFlex.value = isClothWearable ? 1.0 : 0.0;
    stageResources.clothUniforms.uFuzzStrength.value =
      isGlass || isMetal || isCeramic || isPoly
        ? 0.0
        : isRipstop || isPolyDrape
          ? 0.28
          : isWool || isFleece
            ? 0.85
            : isPoplin || isPique || isDenim || isCargoTwill
              ? 0.44
              : 0.62;
    stageResources.clothUniforms.uFuzzColor.value.set(
      color === 'black' ? '#8B92A4' : '#FFFDF8',
    );

    const built = buildGarmentModel(
      garment,
      color,
      size,
      stageResources.frontMaterial,
      stageResources.backMaterial,
      stageResources.cottonNormalMap,
      stageResources.leatherNormalMap,
      stageResources.clothUniforms,
      {
        leftSleeveMat: stageResources.leftSleeveMaterial,
        rightSleeveMat: stageResources.rightSleeveMaterial,
        fleeceNormalMap: stageResources.fleeceNormalMap,
        poplinNormalMap: stageResources.poplinNormalMap,
        ripstopNormalMap: stageResources.ripstopNormalMap,
        woolNormalMap: stageResources.woolNormalMap,
        ribNormalMap: stageResources.ribNormalMap,
        denimNormalMap: stageResources.denimNormalMap,
        piqueNormalMap: stageResources.piqueNormalMap,
        metalNormalMap: stageResources.metalNormalMap,
        ceramicNormalMap: stageResources.ceramicNormalMap,
        lighterColorHex: garment === 'lighter' ? lighterColorHex : undefined,
        fabricToneHex,
        phoneModelId: garment === 'phone' ? phoneModelId : undefined,
        isSoftwareGl,
        hasHumanBody: Boolean(
          propsRef.current.showHumanBody &&
            propsRef.current.bodyProfile.bodyScan &&
            isWearableGarment(garment),
        ),
        bodyScan: propsRef.current.bodyProfile.bodyScan ?? null,
      },
    );

    builtRef.current = built;
    uvCacheRef.current = {
      front: built.frontPrintMeshes[0]
        ? { mesh: built.frontPrintMeshes[0], tris: buildUvTriangles(built.frontPrintMeshes[0]) }
        : null,
      back: built.backPrintMeshes[0]
        ? { mesh: built.backPrintMeshes[0], tris: buildUvTriangles(built.backPrintMeshes[0]) }
        : null,
      left_sleeve: built.leftSleevePrintMeshes[0]
        ? {
            mesh: built.leftSleevePrintMeshes[0],
            tris: buildUvTriangles(built.leftSleevePrintMeshes[0]),
          }
        : null,
      right_sleeve: built.rightSleevePrintMeshes[0]
        ? {
            mesh: built.rightSleevePrintMeshes[0],
            tris: buildUvTriangles(built.rightSleevePrintMeshes[0]),
          }
        : null,
    };
    setBuiltGarment(built);

    const aspect =
      viewportSize.height > 0 ? viewportSize.width / viewportSize.height : 1.4;
    const dist = getCameraDistanceForGarment(garment, propsRef.current.showHumanBody, aspect);
    const targetY = getOrbitTargetY(garment, propsRef.current.showHumanBody);

    if (controlsRef.current) {
      controlsRef.current.target.set(0, targetY, 0);
      controlsRef.current.update();
    }

    camAnimRef.current.targetRadius = dist;
    camAnimRef.current.targetY = targetY;
    if (aspect < 0.85) {
      camAnimRef.current.active = true;
    }

    activePhysicsRef.current.triggerSettle();
  }, [
    garment,
    color,
    size,
    lighterColorHex,
    fabricToneHex,
    phoneModelId,
    isSoftwareGl,
    stageResources,
    viewportSize.width,
    viewportSize.height,
    bodyScanSig,
    effectiveShowBody,
    isRealGarmentPreview,
    realGarmentSig,
    gl,
    invalidate,
  ]);

  // Mount/unmount Sculpted 3D Scanned Avatar inside garment bodyPivot when a body scan exists
  useEffect(() => {
    if (builtBodyRef.current) {
      builtGarment?.bodyPivot.remove(builtBodyRef.current.group);
      builtBodyRef.current.dispose();
      builtBodyRef.current = null;
    }

    const bodyVisible = Boolean(builtGarment && effectiveShowBody);
    builtGarment?.setBodyInside?.(bodyVisible);

    if (!builtGarment || !bodyVisible) {
      invalidate();
      return;
    }

    const builtBody = buildHumanBodyGroup({
      garment,
      size,
      bodyProfile: propsRef.current.bodyProfile,
      skinNormalMap: stageResources.skinNormalMap,
      hairNormalMap: stageResources.hairNormalMap,
      onFaceReady: () => invalidate(),
    });
    builtBodyRef.current = builtBody;
    builtGarment.bodyPivot.add(builtBody.group);
    invalidate();

    return () => {
      if (builtBodyRef.current === builtBody) {
        builtGarment.bodyPivot.remove(builtBody.group);
        builtBody.dispose();
        builtBodyRef.current = null;
      }
    };
  }, [builtGarment, garment, size, effectiveShowBody, bodyScanSig, stageResources, invalidate]);

  // Adjust framing smoothly when toggling Scanned Body / AR Mirror
  useEffect(() => {
    if (arMirrorActive) {
      camAnimRef.current.active = false;
      camera.position.set(0, 0, 3.6);
      camera.lookAt(0, 0, 0);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0, 0);
        controlsRef.current.enabled = false;
        controlsRef.current.update();
      }
      invalidate();
      return;
    }

    if (controlsRef.current) {
      controlsRef.current.enabled = true;
    }
    const aspect =
      viewportSize.height > 0 ? viewportSize.width / viewportSize.height : 1.4;
    camAnimRef.current.targetRadius = getCameraDistanceForGarment(
      garment,
      effectiveShowBody,
      aspect,
    );
    camAnimRef.current.targetY = getOrbitTargetY(garment, effectiveShowBody);
    camAnimRef.current.active = true;
  }, [
    arMirrorActive,
    camera,
    effectiveShowBody,
    garment,
    invalidate,
    viewportSize.width,
    viewportSize.height,
  ]);

  // Live Skin Tone + Face Texture/Deformation updates without rebuilding garment geometry
  useEffect(() => {
    if (builtBodyRef.current) {
      builtBodyRef.current.updateProfile(bodyProfile);
      invalidate();
    }
  }, [bodyProfile, invalidate]);

  // Pre-compile WebGL shaders once on GPU-accelerated devices
  useEffect(() => {
    if (!builtGarment || prewarmedRef.current || isSoftwareGl) return;
    prewarmedRef.current = true;
    try {
      gl.compile(scene, camera);
    } catch {
      // Ignore prewarm compile errors
    }
  }, [builtGarment, camera, gl, isSoftwareGl, scene]);

  // Refresh all 4 multi-layer PBR canvas textures & compute projected box anchors for selectedLayer
  useEffect(() => {
    const surfaceMode = getSurfaceModeForGarment(garment);
    const frontLayers = layers.filter((l) => l.side === 'front');
    const backLayers = layers.filter((l) => l.side === 'back');
    const leftLayers = layers.filter((l) => l.side === 'left_sleeve');
    const rightLayers = layers.filter((l) => l.side === 'right_sleeve');
    const toneOverride =
      garment === 'lighter'
        ? lighterColorHex
        : fabricToneHex || (garment === 'jeans' ? (color === 'black' ? '#1E2D45' : '#A9BDD8') : undefined);

    stageResources.frontCanvas.update(color, frontLayers, surfaceMode, toneOverride);
    stageResources.backCanvas.update(color, backLayers, surfaceMode, toneOverride);
    stageResources.leftSleeveCanvas.update(color, leftLayers, surfaceMode, toneOverride);
    stageResources.rightSleeveCanvas.update(color, rightLayers, surfaceMode, toneOverride);
    invalidate();

    const selected =
      (selectedLayerId ? layers.find((l) => l.id === selectedLayerId) : null) ??
      layers.find((l) => l.side === activeSide) ??
      null;
    const cache = selected ? uvCacheRef.current[selected.side] : null;
    if (!selected || !cache) {
      anchorsRef.current = null;
      return;
    }

    const cu = 0.5 + selected.x * 0.28;
    const cv = 0.5 + selected.y * 0.28;
    const half = 0.185 * selected.scale;
    const rad = (-selected.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const uvPt = (lx: number, ly: number): [number, number] => [
      THREE.MathUtils.clamp(cu + lx * cos - ly * sin, 0.02, 0.98),
      THREE.MathUtils.clamp(cv + lx * sin + ly * cos, 0.02, 0.98),
    ];

    const center = new THREE.Vector3();
    const defaultNormalX =
      selected.side === 'left_sleeve' ? -1 : selected.side === 'right_sleeve' ? 1 : 0;
    const defaultNormalZ =
      selected.side === 'front' ? 1 : selected.side === 'back' ? -1 : 0;
    const normal = new THREE.Vector3(defaultNormalX, 0, defaultNormalZ);
    const nw = new THREE.Vector3();
    const ne = new THREE.Vector3();
    const se = new THREE.Vector3();
    const sw = new THREE.Vector3();

    const okCenter = sampleMeshAtUv(cache.tris, cu, cv, center, normal);
    if (!okCenter) {
      anchorsRef.current = null;
      return;
    }

    const [nwu, nwv] = uvPt(-half, half);
    const [neu, nev] = uvPt(half, half);
    const [seu, sev] = uvPt(half, -half);
    const [swu, swv] = uvPt(-half, -half);

    sampleMeshAtUv(cache.tris, nwu, nwv, nw);
    sampleMeshAtUv(cache.tris, neu, nev, ne);
    sampleMeshAtUv(cache.tris, seu, sev, se);
    sampleMeshAtUv(cache.tris, swu, swv, sw);

    anchorsRef.current = {
      layerId: selected.id,
      mesh: cache.mesh,
      side: selected.side,
      center,
      nw,
      ne,
      se,
      sw,
      normal,
    };
  }, [
    color,
    garment,
    lighterColorHex,
    fabricToneHex,
    layers,
    selectedLayerId,
    activeSide,
    builtGarment,
    stageResources,
    invalidate,
  ]);

  // Expose focusSide / focusPreset / resetCamera / triggerShake / captureSnapshot
  useEffect(() => {
    const refreshTextures = () => {
      const p = propsRef.current;
      const surfaceMode = getSurfaceModeForGarment(p.garment);
      const toneOverride =
        p.garment === 'lighter'
          ? p.lighterColorHex
          : p.fabricToneHex || (p.garment === 'jeans' ? (p.color === 'black' ? '#1E2D45' : '#A9BDD8') : undefined);
      stageResources.frontCanvas.update(
        p.color,
        p.layers.filter((l) => l.side === 'front'),
        surfaceMode,
        toneOverride,
      );
      stageResources.backCanvas.update(
        p.color,
        p.layers.filter((l) => l.side === 'back'),
        surfaceMode,
        toneOverride,
      );
      stageResources.leftSleeveCanvas.update(
        p.color,
        p.layers.filter((l) => l.side === 'left_sleeve'),
        surfaceMode,
        toneOverride,
      );
      stageResources.rightSleeveCanvas.update(
        p.color,
        p.layers.filter((l) => l.side === 'right_sleeve'),
        surfaceMode,
        toneOverride,
      );
    };

    const focusPresetImpl = (preset: GarmentCameraPreset) => {
      const p = propsRef.current;
      if (p.arMirrorActive) {
        activePhysicsRef.current.triggerShake(0.7, preset === 'back' ? 1 : -1);
        return;
      }
      const aspect =
        viewportSize.height > 0 ? viewportSize.width / viewportSize.height : 1.4;
      if (preset === 'collar') {
        const pose = getCollarFocusPose(p.garment);
        camAnimRef.current = {
          active: true,
          targetAzimuth: pose.azimuth,
          targetPolar: pose.polar,
          targetRadius: aspect < 0.85 ? pose.radius * 1.15 : pose.radius,
          targetY: pose.targetY,
        };
        activePhysicsRef.current.triggerShake(0.45, 1);
        return;
      }

      camAnimRef.current = {
        active: true,
        targetAzimuth: getAzimuthForSide(preset),
        targetPolar: p.garment === 'cap' ? Math.PI * 0.44 : Math.PI * 0.47,
        targetRadius: getCameraDistanceForGarment(p.garment, p.showHumanBody, aspect),
        targetY: getOrbitTargetY(p.garment, p.showHumanBody),
      };
      activePhysicsRef.current.triggerShake(0.85, preset === 'back' ? 1 : -1);
    };

    sceneApiRef.current = {
      focusSide: (side: DesignSide) => focusPresetImpl(side),
      focusPreset: focusPresetImpl,
      resetCamera: () => {
        const p = propsRef.current;
        if (p.arMirrorActive) return;
        const aspect =
          viewportSize.height > 0 ? viewportSize.width / viewportSize.height : 1.4;
        camAnimRef.current = {
          active: true,
          targetAzimuth: getAzimuthForSide(p.activeSide) + 0.18,
          targetPolar: p.garment === 'cap' ? Math.PI * 0.44 : Math.PI * 0.47,
          targetRadius: getCameraDistanceForGarment(p.garment, p.showHumanBody, aspect),
          targetY: getOrbitTargetY(p.garment, p.showHumanBody),
        };
        activePhysicsRef.current.triggerShake(0.7, 1);
      },
      triggerShake: (strength = 1.2) => {
        activePhysicsRef.current.triggerShake(strength, 1);
      },
      captureSnapshot: () => {
        refreshTextures();
        gl.render(scene, camera);
        try {
          const p = propsRef.current;
          const vid = arVideoElRef.current;
          if (p.arMirrorActive && vid && vid.videoWidth > 0 && vid.videoHeight > 0) {
            const w = gl.domElement.width;
            const h = gl.domElement.height;
            const comp = document.createElement('canvas');
            comp.width = w;
            comp.height = h;
            const ctx = comp.getContext('2d');
            if (ctx) {
              const crop = computeCoverCrop(vid.videoWidth, vid.videoHeight, w, h);
              const mirrored = (p.arFacingMode ?? 'user') === 'user';
              // Layer 1: Live camera feed cropped identically to object-cover viewport
              ctx.save();
              if (mirrored) {
                ctx.translate(w, 0);
                ctx.scale(-1, 1);
              }
              ctx.drawImage(
                vid,
                crop.sx,
                crop.sy,
                crop.sw,
                crop.sh,
                0,
                0,
                w,
                h,
              );
              ctx.restore();

              // Layer 2: Skeleton-fitted 3D garment WebGL canvas
              ctx.drawImage(gl.domElement, 0, 0, w, h);

              // Layer 3: Foreground depth-gated arm/hand/head occlusion layer
              const occCanvas = arOcclusionCanvasRef.current;
              if (occCanvas && occCanvas.width > 0 && occCanvas.height > 0) {
                ctx.drawImage(occCanvas, 0, 0, w, h);
              }
              return comp.toDataURL('image/png');
            }
          }
          return gl.domElement.toDataURL('image/png');
        } catch {
          return null;
        }
      },
    };

    return () => {
      sceneApiRef.current = null;
    };
  }, [
    arOcclusionCanvasRef,
    arVideoElRef,
    camera,
    gl,
    scene,
    sceneApiRef,
    stageResources,
    viewportSize.width,
    viewportSize.height,
  ]);

  // Direct 3D Press-by-Hand Layer Selection + Surface Drag + Two-Finger Pinch/Twist + Shift+Wheel
  useEffect(() => {
    if (readOnlyPreview) {
      onHoverChange(false);
      return;
    }
    const dom = gl.domElement;
    let dragLayerId: string | null = null;
    let dragSide: DesignSide = 'front';
    let dragOffsetX = 0;
    let dragOffsetY = 0;
    let lastHoverCheck = 0;
    let downX = 0;
    let downY = 0;

    const activePointers = new Map<number, { x: number; y: number }>();
    let pinchSession: {
      layerId: string;
      startDist: number;
      startAngle: number;
      startScale: number;
      startRot: number;
    } | null = null;

    const updateNDC = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      _vec2.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _vec2.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const raycastPrintable = (sideFilter?: DesignSide) => {
      const built = builtRef.current;
      if (!built) return null;
      _raycaster.setFromCamera(_vec2, camera);
      const targets =
        sideFilter === 'front'
          ? built.frontPrintMeshes
          : sideFilter === 'back'
            ? built.backPrintMeshes
            : sideFilter === 'left_sleeve'
              ? built.leftSleevePrintMeshes
              : sideFilter === 'right_sleeve'
                ? built.rightSleevePrintMeshes
                : [
                    ...built.frontPrintMeshes,
                    ...built.backPrintMeshes,
                    ...built.leftSleevePrintMeshes,
                    ...built.rightSleevePrintMeshes,
                  ];
      if (targets.length === 0) return null;
      const hits = _raycaster.intersectObjects(targets, false);
      return hits.length > 0 ? hits[0] : null;
    };

    const getSelectedLayer = () => {
      const p = propsRef.current;
      if (p.selectedLayerId) {
        const found = p.layers.find((l) => l.id === p.selectedLayerId);
        if (found) return found;
      }
      return p.layers.find((l) => l.side === p.activeSide) ?? null;
    };

    const beginPinchIfReady = () => {
      if (activePointers.size !== 2) return;
      const placed = getSelectedLayer();
      if (!placed) return;

      const pts = Array.from(activePointers.values());
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) return;

      isDraggingGraphicRef.current = false;
      pinchSession = {
        layerId: placed.id,
        startDist: dist,
        startAngle: Math.atan2(dy, dx),
        startScale: placed.scale,
        startRot: placed.rotation,
      };
      if (controlsRef.current) {
        controlsRef.current.enabled = false;
      }
      camAnimRef.current.active = false;
      onGestureStatus(`${Math.round(placed.scale * 100)}% · ${Math.round(placed.rotation)}°`);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!builtRef.current) return;

      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      downX = e.clientX;
      downY = e.clientY;

      if (activePointers.size === 2) {
        beginPinchIfReady();
        return;
      }

      if (activePointers.size > 1) return;

      updateNDC(e.clientX, e.clientY);
      const hit = raycastPrintable();
      if (!hit || !hit.uv) return;

      const hitSide = (hit.object.userData.printableSide as DesignSide) || 'front';
      const p = propsRef.current;
      const sideLayers = p.layers.filter((l) => l.side === hitSide);
      const directHitLayer = hitTestLayerAtUv(sideLayers, hit.uv.x, hit.uv.y);

      const isMoveMode = p.interactionMode === 'move';
      const targetLayer =
        directHitLayer ??
        (isMoveMode
          ? (sideLayers.find((l) => l.id === p.selectedLayerId) ??
            sideLayers[sideLayers.length - 1] ??
            null)
          : null);

      if (targetLayer) {
        p.onSelectLayer(targetLayer.id);
        isDraggingGraphicRef.current = true;
        dragLayerId = targetLayer.id;
        dragSide = hitSide;
        if (controlsRef.current) {
          controlsRef.current.enabled = false;
        }
        camAnimRef.current.active = false;

        if (hitSide !== p.activeSide) {
          p.onActiveSideAutoSelect?.(hitSide);
        }

        const hitX = (hit.uv.x - 0.5) / 0.28;
        const hitY = (hit.uv.y - 0.5) / 0.28;
        dragOffsetX = targetLayer.x - hitX;
        dragOffsetY = targetLayer.y - hitY;

        dom.setPointerCapture(e.pointerId);
        onGestureStatus('Drag to position');
      }
    };

    let pendingDragRaf: number | null = null;
    let queuedDragUpdate: { layerId: string; x: number; y: number } | null = null;
    let queuedPinchUpdate: { layerId: string; scale: number; rotation: number } | null = null;

    const flushQueuedDrag = () => {
      pendingDragRaf = null;
      if (queuedPinchUpdate) {
        const q = queuedPinchUpdate;
        queuedPinchUpdate = null;
        propsRef.current.onDesignTransform?.(q.layerId, {
          scale: q.scale,
          rotation: q.rotation,
        });
        onGestureStatus(`${Math.round(q.scale * 100)}% · ${q.rotation}°`);
      }
      if (queuedDragUpdate) {
        const d = queuedDragUpdate;
        queuedDragUpdate = null;
        propsRef.current.onDesignMove(d.layerId, d.x, d.y);
      }
    };

    const scheduleDragFlush = () => {
      if (pendingDragRaf === null) {
        pendingDragRaf = window.requestAnimationFrame(flushQueuedDrag);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (pinchSession && activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dx = pts[1].x - pts[0].x;
        const dy = pts[1].y - pts[0].y;
        const curDist = Math.hypot(dx, dy);
        const curAngle = Math.atan2(dy, dx);

        const nextScale = Number(
          THREE.MathUtils.clamp(
            pinchSession.startScale * (curDist / Math.max(10, pinchSession.startDist)),
            0.25,
            1.65,
          ).toFixed(2),
        );
        const deltaDeg = ((curAngle - pinchSession.startAngle) * 180) / Math.PI;
        const nextRot = wrapDegrees(pinchSession.startRot + deltaDeg);

        queuedPinchUpdate = {
          layerId: pinchSession.layerId,
          scale: nextScale,
          rotation: nextRot,
        };
        scheduleDragFlush();
        return;
      }

      updateNDC(e.clientX, e.clientY);

      if (isDraggingGraphicRef.current && dragLayerId) {
        const hit = raycastPrintable(dragSide);
        if (hit && hit.uv) {
          const rawX = (hit.uv.x - 0.5) / 0.28 + dragOffsetX;
          const rawY = (hit.uv.y - 0.5) / 0.28 + dragOffsetY;
          const clampedX = Number(THREE.MathUtils.clamp(rawX, -1.05, 1.05).toFixed(3));
          const clampedY = Number(THREE.MathUtils.clamp(rawY, -1.05, 1.05).toFixed(3));
          queuedDragUpdate = { layerId: dragLayerId, x: clampedX, y: clampedY };
          scheduleDragFlush();
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      const hit = raycastPrintable();
      if (hit && hit.uv) {
        const hitSide = (hit.object.userData.printableSide as DesignSide) || 'front';
        const p = propsRef.current;
        const sideLayers = p.layers.filter((l) => l.side === hitSide);
        const hitLayer = hitTestLayerAtUv(sideLayers, hit.uv.x, hit.uv.y);
        const canMove =
          Boolean(hitLayer) || (p.interactionMode === 'move' && sideLayers.length > 0);
        onHoverChange(canMove);
      } else {
        onHoverChange(false);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (pendingDragRaf !== null) {
        window.cancelAnimationFrame(pendingDragRaf);
        flushQueuedDrag();
      }

      const movedDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const wasTap = !isDraggingGraphicRef.current && !pinchSession && movedDist < 7;

      if (pinchSession && activePointers.size < 2) {
        pinchSession = null;
        if (controlsRef.current) {
          controlsRef.current.enabled = true;
        }
        onGestureStatus(null);
      }

      if (isDraggingGraphicRef.current) {
        isDraggingGraphicRef.current = false;
        dragLayerId = null;
        if (controlsRef.current) {
          controlsRef.current.enabled = true;
        }
        try {
          dom.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        onGestureStatus(null);
      } else if (wasTap) {
        // Check if user tapped the flip-top lid of the lighter
        const built = builtRef.current;
        if (built?.lighterLidPivot && propsRef.current.garment === 'lighter') {
          updateNDC(e.clientX, e.clientY);
          _raycaster.setFromCamera(_vec2, camera);
          const lidHits = _raycaster.intersectObject(built.lighterLidPivot, true);
          if (lidHits.length > 0) {
            propsRef.current.onToggleLighterOpen?.();
            return;
          }
        }
        propsRef.current.onStageTap?.();
      }
    };

    // Shift + Mouse Wheel scales selected graphic cleanly without zooming camera
    const onWheel = (e: WheelEvent) => {
      if (!e.shiftKey) return;
      const placed = getSelectedLayer();
      const p = propsRef.current;
      if (!placed || !p.onDesignTransform) return;

      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.05 : -0.05;
      const nextScale = Number(
        THREE.MathUtils.clamp(placed.scale + delta, 0.25, 1.65).toFixed(2),
      );
      p.onDesignTransform(placed.id, { scale: nextScale });
      onGestureStatus(`${Math.round(nextScale * 100)}%`);
      window.setTimeout(() => onGestureStatus(null), 650);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false, capture: true });

    return () => {
      if (pendingDragRaf !== null) {
        window.cancelAnimationFrame(pendingDragRaf);
      }
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel, { capture: true });
    };
  }, [camera, gl, invalidate, onGestureStatus, onHoverChange, readOnlyPreview, stageResources]);

  // Per-frame camera transition + spring physics + lighter lid/flame + 2D selection overlay projection
  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDelta));
    const controls = controlsRef.current;

    if (controls) {
      const anim = camAnimRef.current;
      if (anim.active) {
        const lambda = 9.0;
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          anim.targetY,
          lambda,
          dt,
        );

        _offsetVec.copy(camera.position).sub(controls.target);
        _spherical.setFromVector3(_offsetVec);

        let deltaTheta = anim.targetAzimuth - _spherical.theta;
        while (deltaTheta > Math.PI) deltaTheta -= Math.PI * 2;
        while (deltaTheta < -Math.PI) deltaTheta += Math.PI * 2;

        const nextTheta = THREE.MathUtils.damp(
          _spherical.theta,
          _spherical.theta + deltaTheta,
          lambda,
          dt,
        );
        const nextPhi = THREE.MathUtils.damp(_spherical.phi, anim.targetPolar, lambda, dt);
        const nextR = THREE.MathUtils.damp(_spherical.radius, anim.targetRadius, lambda, dt);

        _spherical.theta = nextTheta;
        _spherical.phi = nextPhi;
        _spherical.radius = nextR;
        _offsetVec.setFromSpherical(_spherical);
        camera.position.copy(controls.target).add(_offsetVec);
        camera.lookAt(controls.target);
        controls.update();

        const done =
          Math.abs(deltaTheta) < 0.004 &&
          Math.abs(anim.targetPolar - nextPhi) < 0.004 &&
          Math.abs(anim.targetRadius - nextR) < 0.01 &&
          Math.abs(anim.targetY - controls.target.y) < 0.004;
        if (done) anim.active = false;
      }
    }

    // Animate lighter hinged flip-top lid & flickering emissive flame
    const built = builtRef.current;
    if (built?.lighterLidPivot) {
      const targetAngle = propsRef.current.lighterOpen ? Math.PI * 0.62 : 0;
      built.lighterLidPivot.rotation.z = THREE.MathUtils.damp(
        built.lighterLidPivot.rotation.z,
        targetAngle,
        11,
        dt,
      );
    }
    if (built?.lighterFlameMesh) {
      const showFlame = Boolean(
        propsRef.current.lighterOpen && propsRef.current.lighterFlame,
      );
      built.lighterFlameMesh.visible = showFlame;
      if (showFlame) {
        const flicker = 1 + Math.sin(state.clock.elapsedTime * 19) * 0.08;
        built.lighterFlameMesh.scale.set(
          1 + Math.cos(state.clock.elapsedTime * 13) * 0.05,
          flicker,
          1,
        );
      }
    }

    const p = propsRef.current;
    const isArActive = Boolean(p.arMirrorActive);
    const currentPoseMode = p.poseMode ?? 'stand';
    const currentGarment = p.garment;
    const poseState = !isArActive
      ? (builtBodyRef.current?.applyPose(
          currentPoseMode,
          state.clock.elapsedTime,
          dt,
        ) ?? null)
      : null;

    if (built && !isArActive) {
      if (poseState) {
        if (built.torsoRigPivot) {
          built.torsoRigPivot.position.y = poseState.torsoBobY;
          if (currentGarment === 'cap' || currentGarment === 'beanie') {
            built.torsoRigPivot.rotation.set(
              poseState.torsoPitch + poseState.headPitch,
              poseState.torsoYaw + poseState.headYaw,
              poseState.torsoRoll,
            );
          } else if (
            currentGarment === 'pant' ||
            currentGarment === 'shorts' ||
            currentGarment === 'jeans' ||
            currentGarment === 'cargo_pants' ||
            currentGarment === 'joggers' ||
            currentGarment === 'sweatpants' ||
            currentGarment === 'skirt'
          ) {
            built.torsoRigPivot.rotation.set(
              poseState.torsoPitch * 0.4,
              poseState.torsoYaw * 0.55,
              poseState.torsoRoll * 0.5,
            );
          } else {
            built.torsoRigPivot.rotation.set(
              poseState.torsoPitch,
              poseState.torsoYaw,
              poseState.torsoRoll,
            );
          }
        }
        if (built.leftSleevePivot) {
          built.leftSleevePivot.rotation.set(
            poseState.leftArmRotX,
            0,
            poseState.leftArmRotZ,
          );
        }
        if (built.rightSleevePivot) {
          built.rightSleevePivot.rotation.set(
            poseState.rightArmRotX,
            0,
            poseState.rightArmRotZ,
          );
        }
        if (built.leftLegPivot) {
          built.leftLegPivot.rotation.set(
            poseState.leftLegRotX,
            0,
            poseState.leftLegRotZ,
          );
        }
        if (built.rightLegPivot) {
          built.rightLegPivot.rotation.set(
            poseState.rightLegRotX,
            0,
            poseState.rightLegRotZ,
          );
        }
      } else {
        if (built.torsoRigPivot) {
          built.torsoRigPivot.position.y = THREE.MathUtils.damp(
            built.torsoRigPivot.position.y,
            0,
            8,
            dt,
          );
          built.torsoRigPivot.rotation.set(
            THREE.MathUtils.damp(built.torsoRigPivot.rotation.x, 0, 8, dt),
            THREE.MathUtils.damp(built.torsoRigPivot.rotation.y, 0, 8, dt),
            THREE.MathUtils.damp(built.torsoRigPivot.rotation.z, 0, 8, dt),
          );
        }
        if (built.leftSleevePivot) {
          built.leftSleevePivot.quaternion.slerp(_arIdentityQuat, 1 - Math.exp(-8 * dt));
        }
        if (built.rightSleevePivot) {
          built.rightSleevePivot.quaternion.slerp(_arIdentityQuat, 1 - Math.exp(-8 * dt));
        }
        if (built.leftLegPivot) {
          built.leftLegPivot.rotation.set(
            THREE.MathUtils.damp(built.leftLegPivot.rotation.x, 0, 8, dt),
            0,
            THREE.MathUtils.damp(built.leftLegPivot.rotation.z, 0, 8, dt),
          );
        }
        if (built.rightLegPivot) {
          built.rightLegPivot.rotation.set(
            THREE.MathUtils.damp(built.rightLegPivot.rotation.x, 0, 8, dt),
            0,
            THREE.MathUtils.damp(built.rightLegPivot.rotation.z, 0, 8, dt),
          );
        }
      }
    }

    if (arPivotRef.current) {
      if (isArActive) {
        // Hold camera locked straight-on to camera lens so pose world coords align 1:1
        camera.position.set(0, 0, 3.6);
        camera.lookAt(0, 0, 0);

        const arPose = arPoseFrameRef.current;
        const nowMs = performance.now();
        const poseFresh = Boolean(
          arPose && arPose.tracked && nowMs - arLastLockedMsRef.current < 450,
        );
        arPivotRef.current.visible = poseFresh;

        if (arPose && poseFresh && built) {
          const metrics = getArGarmentFitMetrics(
            p.garment,
            p.size,
            p.isRealGarmentPreview,
          );
          const userScaleMul = p.arScale ?? 1;
          const userOffsetY = p.arOffsetY ?? 0;

          let targetScaleX = 1;
          let targetScaleY = 1;
          let targetScaleZ = 1;
          let targetAnchorWorld = arPose.shoulderMid;
          let anchorLocalY = metrics.shoulderAnchorLocalY;

          if (metrics.kind === 'bottom') {
            anchorLocalY = metrics.hipAnchorLocalY;
            targetAnchorWorld = arPose.hasHips
              ? arPose.hipMid
              : _arVecC
                  .copy(arPose.shoulderMid)
                  .addScaledVector(
                    _arVecB.set(0, -arPose.shoulderSpanWorld * 1.28, 0),
                    1,
                  );
            const rawHipScale =
              (arPose.hasHips && arPose.hipSpanWorld > 0.1
                ? arPose.hipSpanWorld
                : arPose.shoulderSpanWorld * 0.78) /
              Math.max(0.25, metrics.hipSpanLocal);
            targetScaleX = THREE.MathUtils.clamp(rawHipScale * userScaleMul, 0.35, 2.2);
            targetScaleY = targetScaleX;
            targetScaleZ = targetScaleX;
          } else if (metrics.kind === 'head') {
            targetAnchorWorld = arPose.headAnchorWorld;
            const rawHeadScale =
              arPose.headWidthWorld / Math.max(0.25, 0.96 * metrics.sizeScale);
            targetScaleX = THREE.MathUtils.clamp(rawHeadScale * userScaleMul, 0.3, 1.8);
            targetScaleY = targetScaleX;
            targetScaleZ = targetScaleX;
          } else if (metrics.kind === 'scarf') {
            targetAnchorWorld = _arVecC
              .copy(arPose.shoulderMid)
              .add(_arVecB.set(0, arPose.shoulderSpanWorld * 0.12, 0));
            targetScaleX = THREE.MathUtils.clamp(
              (arPose.shoulderSpanWorld / Math.max(0.3, metrics.shoulderSpanLocal)) *
                userScaleMul,
              0.35,
              2.2,
            );
            targetScaleY = targetScaleX;
            targetScaleZ = targetScaleX;
          } else {
            // Tops (T-shirt, Shirt, Hoodie, Jacket, Sweater, Fleece, Overcoat, Real Garment)
            const rawWidthScale =
              arPose.shoulderSpanWorld / Math.max(0.35, metrics.shoulderSpanLocal);
            targetScaleX = THREE.MathUtils.clamp(rawWidthScale * userScaleMul, 0.32, 2.4);

            if (arPose.torsoLengthWorld !== null && arPose.torsoLengthWorld > 0.25) {
              const rawLenScale =
                (arPose.torsoLengthWorld / Math.max(0.4, metrics.torsoLengthLocal)) *
                userScaleMul;
              targetScaleY = THREE.MathUtils.clamp(
                rawLenScale,
                targetScaleX * 0.74,
                targetScaleX * 1.32,
              );
            } else {
              targetScaleY = targetScaleX;
            }
            targetScaleZ = targetScaleX * 0.94;
          }

          const smoothScaleX = THREE.MathUtils.damp(
            arPivotRef.current.scale.x,
            targetScaleX,
            13,
            dt,
          );
          const smoothScaleY = THREE.MathUtils.damp(
            arPivotRef.current.scale.y,
            targetScaleY,
            13,
            dt,
          );
          const smoothScaleZ = THREE.MathUtils.damp(
            arPivotRef.current.scale.z,
            targetScaleZ,
            13,
            dt,
          );
          arPivotRef.current.scale.set(smoothScaleX, smoothScaleY, smoothScaleZ);

          // Rotate torsoRigPivot cleanly around body axes + Front/Back flip
          const flipYaw = p.activeSide === 'back' ? Math.PI : 0;
          _arQuatFlip.setFromAxisAngle(_arAxisY, flipYaw);
          _arEuler.set(
            arPose.torsoPitch,
            arPose.torsoYaw,
            arPose.torsoRoll,
            'XYZ',
          );
          _arQuatTilt.setFromEuler(_arEuler);
          _arQuatTorsoTarget.multiplyQuaternions(_arQuatTilt, _arQuatFlip);

          if (built.torsoRigPivot) {
            built.torsoRigPivot.position.y = THREE.MathUtils.damp(
              built.torsoRigPivot.position.y,
              0,
              12,
              dt,
            );
            built.torsoRigPivot.quaternion.slerp(
              _arQuatTorsoTarget,
              1 - Math.exp(-14 * dt),
            );
          }

          // Anchor rotated shoulder/hip/head seam midpoint directly onto tracked body landmark
          const activeQuat = built.torsoRigPivot
            ? built.torsoRigPivot.quaternion
            : _arQuatTorsoTarget;
          const seamLocalInRig = _arVecA
            .set(0, (anchorLocalY - metrics.groupPosY) / Math.max(0.25, metrics.sizeScale), 0)
            .applyQuaternion(activeQuat)
            .multiplyScalar(metrics.sizeScale);
          seamLocalInRig.y += metrics.groupPosY;

          const desiredPivotX =
            targetAnchorWorld.x - seamLocalInRig.x * smoothScaleX;
          const desiredPivotY =
            targetAnchorWorld.y + userOffsetY - seamLocalInRig.y * smoothScaleY;
          const desiredPivotZ =
            THREE.MathUtils.clamp(targetAnchorWorld.z * 0.45, -0.35, 0.35) -
            seamLocalInRig.z * smoothScaleZ;

          const prevX = arPivotRef.current.position.x;
          const prevY = arPivotRef.current.position.y;
          arPivotRef.current.position.set(
            THREE.MathUtils.damp(arPivotRef.current.position.x, desiredPivotX, 15, dt),
            THREE.MathUtils.damp(arPivotRef.current.position.y, desiredPivotY, 15, dt),
            THREE.MathUtils.damp(arPivotRef.current.position.z, desiredPivotZ, 12, dt),
          );

          // Feed body movement velocity into GPU cloth folds shader
          const moveVelX = (arPivotRef.current.position.x - prevX) / dt;
          const moveVelY = (arPivotRef.current.position.y - prevY) / dt;
          stageResources.clothUniforms.uClothSway.value = THREE.MathUtils.damp(
            stageResources.clothUniforms.uClothSway.value,
            THREE.MathUtils.clamp(-moveVelX * 0.048, -0.24, 0.24),
            10,
            dt,
          );
          stageResources.clothUniforms.uClothPitch.value = THREE.MathUtils.damp(
            stageResources.clothUniforms.uClothPitch.value,
            THREE.MathUtils.clamp(moveVelY * 0.032, -0.16, 0.16),
            10,
            dt,
          );

          // Articulate left & right sleeves to align with customer's real arms
          if (built.torsoRigPivot && (built.leftSleevePivot || built.rightSleevePivot)) {
            const invTorsoQuat = built.torsoRigPivot.quaternion.clone().invert();
            const isBackFlipped = p.activeSide === 'back';
            const armForLeftPivot = isBackFlipped
              ? arPose.screenRightArm
              : arPose.screenLeftArm;
            const armForRightPivot = isBackFlipped
              ? arPose.screenLeftArm
              : arPose.screenRightArm;

            if (built.leftSleevePivot) {
              solveSleeveQuaternion({
                arm: armForLeftPivot,
                side: -1,
                isShortSleeve: metrics.isShortSleeve,
                invTorsoQuat,
                arScaleVec: arPivotRef.current.scale,
                outQuat: _arSleeveQuat,
              });
              built.leftSleevePivot.quaternion.slerp(
                _arSleeveQuat,
                1 - Math.exp(-13 * dt),
              );
            }

            if (built.rightSleevePivot) {
              solveSleeveQuaternion({
                arm: armForRightPivot,
                side: 1,
                isShortSleeve: metrics.isShortSleeve,
                invTorsoQuat,
                arScaleVec: arPivotRef.current.scale,
                outQuat: _arSleeveQuat,
              });
              built.rightSleevePivot.quaternion.slerp(
                _arSleeveQuat,
                1 - Math.exp(-13 * dt),
              );
            }
          }
        }
      } else {
        arPivotRef.current.visible = true;
        arPivotRef.current.scale.set(
          THREE.MathUtils.damp(arPivotRef.current.scale.x, 1, 10, dt),
          THREE.MathUtils.damp(arPivotRef.current.scale.y, 1, 10, dt),
          THREE.MathUtils.damp(arPivotRef.current.scale.z, 1, 10, dt),
        );
        arPivotRef.current.position.set(
          THREE.MathUtils.damp(arPivotRef.current.position.x, 0, 10, dt),
          THREE.MathUtils.damp(arPivotRef.current.position.y, 0, 10, dt),
          THREE.MathUtils.damp(arPivotRef.current.position.z, 0, 10, dt),
        );
      }
    }

    if (isArActive && clothPivotRef.current) {
      // Keep wind/fold uniforms active during Live AR while pinning clothPivot origin cleanly
      clothPivotRef.current.position.set(0, 0, 0);
      clothPivotRef.current.rotation.set(0, 0, 0);
      stageResources.clothUniforms.uTime.value = state.clock.elapsedTime;
      stageResources.clothUniforms.uWindPhase.value += dt * 1.8;
    } else {
      activePhysicsRef.current.step({
        dt,
        elapsedTime: state.clock.elapsedTime,
        azimuth: controls ? controls.getAzimuthalAngle() : undefined,
        polar: controls ? controls.getPolarAngle() : undefined,
        poseMode: poseState ? currentPoseMode : 'stand',
        clothUniforms: stageResources.clothUniforms,
        targetGroup: clothPivotRef.current,
      });
    }

    // Keep cloth shader fold & shoulder-pin uniforms synchronized with AR pivot offset/scale
    if (arPivotRef.current) {
      stageResources.clothUniforms.uGarmentOffset.value.copy(arPivotRef.current.position);
      stageResources.clothUniforms.uGarmentScale.value.copy(arPivotRef.current.scale);
    }
    clothPivotRef.current?.updateMatrixWorld();

    // Project 3D artwork corners & floating action bar directly into DOM (zero React re-renders!)
    const domRefs = handleDomRefs.current;
    const anchors = anchorsRef.current;
    const containerEl = domRefs.container;

    if (!containerEl) return;

    const shouldShow =
      !propsRef.current.readOnlyPreview &&
      propsRef.current.showHandles &&
      anchors !== null &&
      !isOrbitingRef.current &&
      !propsRef.current.autoSpin;

    if (!shouldShow || !anchors) {
      containerEl.style.opacity = '0';
      containerEl.style.pointerEvents = 'none';
      if (domRefs.actionBar) domRefs.actionBar.style.pointerEvents = 'none';
      projectedFrameRef.current.visible = false;
      return;
    }

    anchors.mesh.updateWorldMatrix(true, false);
    _worldCenter.copy(anchors.center).applyMatrix4(anchors.mesh.matrixWorld);
    _mat3.getNormalMatrix(anchors.mesh.matrixWorld);
    _worldNorm.copy(anchors.normal).applyMatrix3(_mat3).normalize();
    _camDir.subVectors(camera.position, _worldCenter).normalize();

    if (_worldNorm.dot(_camDir) < 0.14) {
      containerEl.style.opacity = '0';
      containerEl.style.pointerEvents = 'none';
      if (domRefs.actionBar) domRefs.actionBar.style.pointerEvents = 'none';
      projectedFrameRef.current.visible = false;
      return;
    }

    const w = viewportSize.width;
    const h = viewportSize.height;

    const projectPt = (localPt: THREE.Vector3): [number, number] => {
      _projVec.copy(localPt).applyMatrix4(anchors.mesh.matrixWorld).project(camera);
      return [((_projVec.x + 1) * 0.5) * w, ((1 - _projVec.y) * 0.5) * h];
    };

    const [cx, cy] = projectPt(anchors.center);
    const nw = projectPt(anchors.nw);
    const ne = projectPt(anchors.ne);
    const se = projectPt(anchors.se);
    const sw = projectPt(anchors.sw);

    const topMidX = (nw[0] + ne[0]) * 0.5;
    const topMidY = (nw[1] + ne[1]) * 0.5;
    let ux = topMidX - cx;
    let uy = topMidY - cy;
    const uLen = Math.hypot(ux, uy) || 1;
    ux /= uLen;
    uy /= uLen;
    const rotKnob: [number, number] = [topMidX + ux * 26, topMidY + uy * 26];

    projectedFrameRef.current = {
      visible: true,
      layerId: anchors.layerId,
      cx,
      cy,
      nw,
      ne,
      se,
      sw,
      rotKnob,
      topMid: [topMidX, topMidY],
      side: anchors.side,
    };

    containerEl.style.opacity = '1';
    containerEl.style.pointerEvents = 'none';

    if (domRefs.svgPolygon) {
      domRefs.svgPolygon.setAttribute(
        'points',
        `${nw[0].toFixed(1)},${nw[1].toFixed(1)} ${ne[0].toFixed(1)},${ne[1].toFixed(1)} ${se[0].toFixed(1)},${se[1].toFixed(1)} ${sw[0].toFixed(1)},${sw[1].toFixed(1)}`,
      );
    }
    if (domRefs.svgRotLine) {
      domRefs.svgRotLine.setAttribute('x1', topMidX.toFixed(1));
      domRefs.svgRotLine.setAttribute('y1', topMidY.toFixed(1));
      domRefs.svgRotLine.setAttribute('x2', rotKnob[0].toFixed(1));
      domRefs.svgRotLine.setAttribute('y2', rotKnob[1].toFixed(1));
    }

    const posHandle = (el: HTMLButtonElement | null, pt: [number, number]) => {
      if (!el) return;
      el.style.transform = `translate3d(${pt[0].toFixed(1)}px, ${pt[1].toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.pointerEvents = 'auto';
    };

    posHandle(domRefs.nw, nw);
    posHandle(domRefs.ne, ne);
    posHandle(domRefs.se, se);
    posHandle(domRefs.sw, sw);
    posHandle(domRefs.rotKnob, rotKnob);

    if (domRefs.actionBar) {
      const maxY = Math.max(nw[1], ne[1], se[1], sw[1]);
      const barY = Math.min(h - 92, Math.max(66, maxY + 18));
      const barX = Math.min(Math.max(125, cx), Math.max(125, w - 125));
      domRefs.actionBar.style.transform = `translate3d(${barX.toFixed(1)}px, ${barY.toFixed(1)}px, 0) translate(-50%, 0)`;
      domRefs.actionBar.style.pointerEvents = 'auto';
    }
  });

  const shadowY = isRealGarmentPreview
    ? -1.12
    : getShadowPlaneY(garment, effectiveShowBody);
  const bgColor =
    resolvedMood === 'gallery_daylight'
      ? '#E9E6DD'
      : resolvedMood === 'warm_editorial'
        ? '#14100D'
        : '#0C0E14';
  const cycloramaColor =
    resolvedMood === 'gallery_daylight'
      ? '#ECEAE2'
      : resolvedMood === 'warm_editorial'
        ? '#1A1512'
        : '#11141D';
  const plinthFill =
    resolvedMood === 'gallery_daylight'
      ? '#DDDAD0'
      : resolvedMood === 'warm_editorial'
        ? '#201915'
        : '#161A25';
  const plinthRing =
    resolvedMood === 'gallery_daylight' ? '#BBAE92' : '#D4AF37';

  useEffect(() => {
    if (arMirrorActive) {
      scene.background = null;
      scene.fog = null;
      gl.setClearColor(0x000000, 0);
    } else {
      gl.setClearColor(new THREE.Color(bgColor), 1);
    }
    invalidate();
  }, [arMirrorActive, bgColor, gl, invalidate, scene]);

  return (
    <>
      {!arMirrorActive && <color attach="background" args={[bgColor]} />}
      {!arMirrorActive && <fogExp2 attach="fog" args={[bgColor, 0.032]} />}

      {/* Studio Lookbook Key + Soft Diffusion Fill + Hair Boom + Asymmetric Kickers */}
      <hemisphereLight
        args={[
          resolvedMood === 'gallery_daylight'
            ? 0xfdfcf9
            : resolvedMood === 'warm_editorial'
              ? 0xffedd5
              : 0xdbe5ff,
          resolvedMood === 'gallery_daylight'
            ? 0xcfcac0
            : resolvedMood === 'warm_editorial'
              ? 0x1e1510
              : 0x151822,
          resolvedMood === 'gallery_daylight' ? 0.84 : 0.62,
        ]}
      />
      <directionalLight
        color={resolvedMood === 'warm_editorial' ? 0xffe2be : 0xfff7ed}
        intensity={resolvedMood === 'gallery_daylight' ? 2.15 : 2.55}
        position={[3.1, 4.1, 3.6]}
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.6}
        shadow-camera-far={14}
        shadow-camera-left={-2.2}
        shadow-camera-right={2.2}
        shadow-camera-top={2.3}
        shadow-camera-bottom={-2.2}
        shadow-bias={-0.00035}
        shadow-normalBias={0.018}
      />
      <directionalLight
        color={resolvedMood === 'warm_editorial' ? 0xd8d0e8 : 0xdde9ff}
        intensity={resolvedMood === 'gallery_daylight' ? 0.85 : 1.02}
        position={[-3.4, 1.8, 2.4]}
      />
      <directionalLight
        color={resolvedMood === 'warm_editorial' ? 0xfbbf24 : 0xfef3c7}
        intensity={resolvedMood === 'gallery_daylight' ? 1.2 : 1.9}
        position={[-2.7, 2.6, -3.5]}
      />
      <directionalLight
        color={resolvedMood === 'warm_editorial' ? 0xf59e0b : 0xc7d2fe}
        intensity={resolvedMood === 'gallery_daylight' ? 1.05 : 1.7}
        position={[2.7, 2.2, -3.6]}
      />

      {/* Asymmetric Photoreal Softbox Studio HDRI Rig */}
      <Environment resolution={isSoftwareGl ? 64 : 256} frames={1}>
        {/* Primary Key Octabox (camera-right/top-front) */}
        <Lightformer
          form="ring"
          intensity={3.1}
          color={resolvedMood === 'warm_editorial' ? '#fff0da' : '#ffffff'}
          position={[3.4, 2.4, 2.8]}
          rotation={[0, -Math.PI * 0.28, 0]}
          scale={[3.2, 3.2, 1]}
        />
        {/* Large Cool Diffusion Silk Fill (camera-left) */}
        <Lightformer
          form="rect"
          intensity={1.65}
          color={resolvedMood === 'warm_editorial' ? '#e7e0f5' : '#e6efff'}
          position={[-3.8, 1.4, 2.2]}
          rotation={[0, Math.PI * 0.36, 0]}
          scale={[3.8, 4.4, 1]}
        />
        {/* Overhead Hair & Collar Boom Strip */}
        <Lightformer
          form="rect"
          intensity={2.05}
          color="#fffaf0"
          position={[0, 4.6, 0.2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[5.6, 2.2, 1]}
        />
        {/* Back Rim Kicker Strips */}
        <Lightformer
          form="rect"
          intensity={2.5}
          color={resolvedMood === 'warm_editorial' ? '#fde68a' : '#eef4ff'}
          position={[2.9, 1.5, -3.1]}
          rotation={[0, -Math.PI * 0.74, 0]}
          scale={[1.8, 3.8, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.1}
          color={resolvedMood === 'warm_editorial' ? '#fed7aa' : '#f3efff'}
          position={[-2.9, 1.5, -3.1]}
          rotation={[0, Math.PI * 0.74, 0]}
          scale={[1.8, 3.8, 1]}
        />
        {/* Subtle Floor Bounce Card */}
        <Lightformer
          form="rect"
          intensity={resolvedMood === 'gallery_daylight' ? 0.75 : 0.42}
          color="#f3f1ea"
          position={[0, -2.8, 1.2]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[6.0, 4.0, 1]}
        />
      </Environment>

      {/* Seamless Curved Studio Infinity Cyclorama Sweep */}
      <mesh
        geometry={stageResources.cycloramaGeo}
        position={[0, shadowY - 0.048, 0]}
        receiveShadow
        visible={!arMirrorActive}
      >
        <meshStandardMaterial
          color={cycloramaColor}
          roughness={0.94}
          metalness={0.0}
        />
      </mesh>

      <group ref={arPivotRef}>
        <group ref={clothPivotRef}>
          {builtGarment && <primitive object={builtGarment.group} />}
        </group>
      </group>

      {/* Crisp Editorial Studio Plinth + Fast Zero-Cost Contact Shadow */}
      <group position={[0, shadowY - 0.024, 0]} visible={!arMirrorActive}>
        <mesh receiveShadow>
          <cylinderGeometry args={[1.3, 1.36, 0.044, 56]} />
          <meshPhysicalMaterial
            color={plinthFill}
            roughness={0.82}
            metalness={0.04}
            clearcoat={0.08}
            clearcoatRoughness={0.6}
          />
        </mesh>
        <mesh position={[0, 0.023, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.22, 1.245, 64]} />
          <meshStandardMaterial
            color={plinthRing}
            roughness={0.28}
            metalness={0.78}
            transparent
            opacity={0.76}
          />
        </mesh>
        <mesh position={[0, 0.0235, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.1, 2.1]} />
          <meshBasicMaterial
            map={stageResources.groundShadowTex}
            transparent
            opacity={resolvedMood === 'gallery_daylight' ? 0.56 : 0.78}
            depthWrite={false}
          />
        </mesh>
      </group>

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={1.25}
        maxDistance={6.6}
        minPolarAngle={readOnlyPreview ? Math.PI * 0.1 : Math.PI * 0.14}
        maxPolarAngle={readOnlyPreview ? Math.PI * 0.85 : Math.PI * 0.76}
        autoRotate={autoSpin}
        autoRotateSpeed={autoSpinSpeed}
        onStart={() => {
          isOrbitingRef.current = true;
          camAnimRef.current.active = false;
        }}
        onEnd={() => {
          isOrbitingRef.current = false;
        }}
      />
    </>
  );
}

export const GarmentViewport3D = forwardRef<GarmentViewportHandle, GarmentViewport3DProps>(
  function GarmentViewport3D(props, ref) {
    const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
    const sceneApiRef = useRef<SceneApi | null>(null);
    const controlsLockRef = useRef<(locked: boolean) => void>(() => {});
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const canvasElRef = useRef<HTMLCanvasElement | null>(null);

    const handleDomRefs = useRef<HandleDomRefs>({
      container: null,
      svgPolygon: null,
      svgRotLine: null,
      nw: null,
      ne: null,
      se: null,
      sw: null,
      rotKnob: null,
      actionBar: null,
    });
    const projectedFrameRef = useRef<ProjectedFrameState>({
      visible: false,
      layerId: null,
      cx: 0,
      cy: 0,
      nw: [0, 0],
      ne: [0, 0],
      se: [0, 0],
      sw: [0, 0],
      rotKnob: [0, 0],
      topMid: [0, 0],
      side: 'front',
    });

    const activeHandleDragRef = useRef<{
      kind: 'scale' | 'rotate';
      layerId: string;
      startDist: number;
      startScale: number;
      startAngle: number;
      startRot: number;
    } | null>(null);

    const [hoveringDesign, setHoveringDesign] = useState(false);
    const [gestureStatus, setGestureStatus] = useState<string | null>(null);
    const [contextLost, setContextLost] = useState(false);

    const selectedLayer = useMemo(
      () =>
        (props.selectedLayerId
          ? props.layers.find((l) => l.id === props.selectedLayerId)
          : null) ??
        props.layers.find((l) => l.side === props.activeSide) ??
        null,
      [props.selectedLayerId, props.layers, props.activeSide],
    );

    const startCornerDrag = useCallback(
      (kind: 'scale' | 'rotate', e: ReactPointerEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        e.preventDefault();
        const rect = wrapperRef.current?.getBoundingClientRect();
        if (!rect) return;
        const pf = projectedFrameRef.current;
        const placed =
          (pf.layerId ? props.layers.find((l) => l.id === pf.layerId) : null) ??
          selectedLayer;
        if (!placed) return;

        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const dx = px - pf.cx;
        const dy = py - pf.cy;

        activeHandleDragRef.current = {
          kind,
          layerId: placed.id,
          startDist: Math.max(12, Math.hypot(dx, dy)),
          startScale: placed.scale,
          startAngle: Math.atan2(dy, dx),
          startRot: placed.rotation,
        };
        controlsLockRef.current(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        setGestureStatus(
          kind === 'scale'
            ? `${Math.round(placed.scale * 100)}%`
            : `${Math.round(placed.rotation)}°`,
        );
      },
      [props.layers, selectedLayer],
    );

    const handleDragRafRef = useRef<number | null>(null);
    const pendingHandleUpdateRef = useRef<{
      layerId: string;
      patch: Partial<PlacedDesign>;
      status: string;
    } | null>(null);

    const moveCornerDrag = useCallback(
      (e: ReactPointerEvent<HTMLButtonElement>) => {
        const drag = activeHandleDragRef.current;
        if (!drag) return;
        e.stopPropagation();
        const rect = wrapperRef.current?.getBoundingClientRect();
        if (!rect) return;
        const pf = projectedFrameRef.current;

        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const dx = px - pf.cx;
        const dy = py - pf.cy;

        if (drag.kind === 'scale') {
          const curDist = Math.hypot(dx, dy);
          const nextScale = Number(
            THREE.MathUtils.clamp(
              drag.startScale * (curDist / drag.startDist),
              0.25,
              1.65,
            ).toFixed(2),
          );
          pendingHandleUpdateRef.current = {
            layerId: drag.layerId,
            patch: { scale: nextScale },
            status: `${Math.round(nextScale * 100)}%`,
          };
        } else {
          const curAngle = Math.atan2(dy, dx);
          const deltaDeg = ((curAngle - drag.startAngle) * 180) / Math.PI;
          const nextRot = wrapDegrees(drag.startRot + deltaDeg);
          pendingHandleUpdateRef.current = {
            layerId: drag.layerId,
            patch: { rotation: nextRot },
            status: `${nextRot}°`,
          };
        }

        if (handleDragRafRef.current === null) {
          handleDragRafRef.current = window.requestAnimationFrame(() => {
            handleDragRafRef.current = null;
            const pending = pendingHandleUpdateRef.current;
            if (!pending) return;
            pendingHandleUpdateRef.current = null;
            props.onDesignTransform?.(pending.layerId, pending.patch);
            setGestureStatus(pending.status);
          });
        }
      },
      [props],
    );

    const endCornerDrag = useCallback(
      (e: ReactPointerEvent<HTMLButtonElement>) => {
        if (handleDragRafRef.current !== null) {
          window.cancelAnimationFrame(handleDragRafRef.current);
          handleDragRafRef.current = null;
        }
        if (pendingHandleUpdateRef.current) {
          const pending = pendingHandleUpdateRef.current;
          pendingHandleUpdateRef.current = null;
          props.onDesignTransform?.(pending.layerId, pending.patch);
        }
        if (!activeHandleDragRef.current) return;
        e.stopPropagation();
        activeHandleDragRef.current = null;
        controlsLockRef.current(false);
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        setGestureStatus(null);
      },
      [props],
    );

    useImperativeHandle(
      ref,
      () => ({
        focusSide: (side) => sceneApiRef.current?.focusSide(side),
        focusPreset: (preset) => sceneApiRef.current?.focusPreset(preset),
        resetCamera: () => sceneApiRef.current?.resetCamera(),
        triggerShake: (strength) => sceneApiRef.current?.triggerShake(strength),
        captureSnapshot: () => sceneApiRef.current?.captureSnapshot() ?? null,
      }),
      [],
    );

    const arVideoElRef = useRef<HTMLVideoElement | null>(null);
    const arOcclusionCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const arPoseFrameRef = useRef<ArPoseFrame | null>(null);
    const arLastLockedMsRef = useRef<number>(0);
    const arTrackerRef = useRef<ArPoseTrackerService | null>(null);
    const arOcclusionRef = useRef<ArOcclusionRenderer | null>(null);
    const [arTrackerStatus, setArTrackerStatus] = useState<
      'loading' | 'searching' | 'locked' | 'error'
    >('loading');
    const [arErrorMsg, setArErrorMsg] = useState<string | undefined>(undefined);

    const arFacingMode = props.arFacingMode ?? 'user';
    const isMirroredCamera = arFacingMode === 'user';
    const onArTrackingStateRef = useRef(props.onArTrackingStateChange);
    onArTrackingStateRef.current = props.onArTrackingStateChange;

    useEffect(() => {
      const vid = arVideoElRef.current;
      if (!vid) return;
      if (props.arMirrorActive && props.arCameraStream) {
        if (vid.srcObject !== props.arCameraStream) {
          vid.srcObject = props.arCameraStream;
        }
        void vid.play().catch(() => {});
      } else {
        vid.srcObject = null;
      }
    }, [props.arMirrorActive, props.arCameraStream]);

    // Continuous MediaPipe PoseLandmarker + Segmentation Arm-in-Front Occlusion Loop
    useEffect(() => {
      if (!props.arMirrorActive) {
        arPoseFrameRef.current = null;
        arLastLockedMsRef.current = 0;
        arOcclusionRef.current?.clear(arOcclusionCanvasRef.current);
        return;
      }

      let cancelled = false;
      let rafId = 0;
      const tracker = new ArPoseTrackerService();
      const occlusion = new ArOcclusionRenderer();
      arTrackerRef.current = tracker;
      arOcclusionRef.current = occlusion;
      setArTrackerStatus('loading');
      setArErrorMsg(undefined);
      onArTrackingStateRef.current?.({
        status: 'loading',
        armsOccluding: false,
        hasHips: false,
      });

      let lastReportedStatus: 'loading' | 'searching' | 'locked' | 'error' = 'loading';
      let lastArmsOcc = false;
      let lastHasHips = false;

      const reportTracking = (
        status: 'loading' | 'searching' | 'locked' | 'error',
        armsOccluding: boolean,
        hasHips: boolean,
        errorMessage?: string,
      ) => {
        if (
          status !== lastReportedStatus ||
          armsOccluding !== lastArmsOcc ||
          hasHips !== lastHasHips
        ) {
          lastReportedStatus = status;
          lastArmsOcc = armsOccluding;
          lastHasHips = hasHips;
          setArTrackerStatus(status);
          setArErrorMsg(errorMessage);
          onArTrackingStateRef.current?.({
            status,
            armsOccluding,
            hasHips,
            errorMessage,
          });
        }
      };

      const startLoop = async () => {
        const ok = await tracker.init((st, msg) => {
          if (cancelled) return;
          if (st === 'error') {
            reportTracking('error', false, false, msg);
          } else if (st === 'ready') {
            reportTracking('searching', false, false);
          }
        });
        if (!ok || cancelled) return;

        const tick = () => {
          if (cancelled) return;
          const vid = arVideoElRef.current;
          const wrapper = wrapperRef.current;
          if (vid && wrapper) {
            const rect = wrapper.getBoundingClientRect();
            const includeHeadOcclusion =
              props.garment !== 'cap' && props.garment !== 'beanie';

            tracker.processVideoFrame({
              video: vid,
              viewWidth: rect.width,
              viewHeight: rect.height,
              mirrored: (props.arFacingMode ?? 'user') === 'user',
              onFrame: (pose, mask) => {
                if (cancelled) return;
                if (pose && pose.tracked) {
                  arPoseFrameRef.current = pose;
                  arLastLockedMsRef.current = performance.now();
                  const { armsOccluding } = occlusion.render({
                    overlayCanvas: arOcclusionCanvasRef.current,
                    video: vid,
                    pose,
                    mask,
                    viewWidth: rect.width,
                    viewHeight: rect.height,
                    includeHeadOcclusion,
                  });
                  reportTracking('locked', armsOccluding, pose.hasHips);
                } else {
                  const elapsed = performance.now() - arLastLockedMsRef.current;
                  if (elapsed > 450) {
                    arPoseFrameRef.current = null;
                    occlusion.clear(arOcclusionCanvasRef.current);
                    reportTracking('searching', false, false);
                  }
                }
              },
            });
          }
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      };

      void startLoop();

      return () => {
        cancelled = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        occlusion.clear(arOcclusionCanvasRef.current);
        tracker.dispose();
        arTrackerRef.current = null;
        arOcclusionRef.current = null;
      };
    }, [props.arMirrorActive, props.arFacingMode, props.garment]);

    useEffect(() => {
      const el = canvasElRef.current;
      if (!el) return;
      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      el.addEventListener('webglcontextlost', handleContextLost);
      el.addEventListener('webglcontextrestored', handleContextRestored);
      return () => {
        el.removeEventListener('webglcontextlost', handleContextLost);
        el.removeEventListener('webglcontextrestored', handleContextRestored);
      };
    }, []);

    return (
      <div
        ref={wrapperRef}
        className={`relative w-full h-full select-none touch-none overflow-hidden ${
          hoveringDesign || props.interactionMode === 'move'
            ? 'cursor-grab active:cursor-grabbing'
            : 'cursor-move'
        }`}
      >
        {props.arMirrorActive && (
          <video
            ref={arVideoElRef}
            autoPlay
            playsInline
            muted
            className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${
              isMirroredCamera ? 'scale-x-[-1]' : ''
            }`}
          />
        )}

        <Canvas
          className="relative z-[1]"
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 2]}
          camera={{ fov: 36, position: [0, 0.24, 3.6], near: 0.1, far: 40 }}
          gl={{
            alpha: true,
            antialias: !isSoftwareGl,
            preserveDrawingBuffer: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.06,
          }}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace;
            canvasElRef.current = gl.domElement;
          }}
        >
          <GarmentStageScene
            {...props}
            isSoftwareGl={isSoftwareGl}
            sceneApiRef={sceneApiRef}
            handleDomRefs={handleDomRefs}
            projectedFrameRef={projectedFrameRef}
            controlsLockRef={controlsLockRef}
            arVideoElRef={arVideoElRef}
            arOcclusionCanvasRef={arOcclusionCanvasRef}
            arPoseFrameRef={arPoseFrameRef}
            arLastLockedMsRef={arLastLockedMsRef}
            onHoverChange={setHoveringDesign}
            onGestureStatus={setGestureStatus}
          />
        </Canvas>

        {props.arMirrorActive && (
          <canvas
            ref={arOcclusionCanvasRef}
            className="absolute inset-0 z-[2] w-full h-full pointer-events-none"
          />
        )}

        {props.arMirrorActive && arTrackerStatus !== 'locked' && (
          <div className="pointer-events-none absolute inset-x-0 top-14 z-[3] flex justify-center px-4">
            <div className="px-3.5 py-2 rounded-xl bg-[#0D0F15]/85 border border-[#2C3142] text-xs text-[#F5F5F0] shadow-xl text-center">
              {arTrackerStatus === 'loading'
                ? 'Initializing real-time body pose & segmentation tracking…'
                : arTrackerStatus === 'error'
                  ? arErrorMsg || 'Live pose tracking unavailable on this browser.'
                  : 'Step back so both shoulders and chest appear in frame to fit garment.'}
            </div>
          </div>
        )}

        {/* Direct On-Garment Projected Resize/Rotate Box + Press-by-Hand Floating Layer Toolbar */}
        <div
          ref={(el) => {
            handleDomRefs.current.container = el;
          }}
          className="absolute inset-0 z-10 pointer-events-none transition-opacity duration-150"
          style={{ opacity: 0 }}
        >
          <svg className="w-full h-full overflow-visible">
            <polygon
              ref={(el) => {
                handleDomRefs.current.svgPolygon = el;
              }}
              fill="none"
              stroke="rgba(37, 99, 235, 0.72)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <line
              ref={(el) => {
                handleDomRefs.current.svgRotLine = el;
              }}
              stroke="rgba(245, 158, 11, 0.85)"
              strokeWidth="1.5"
            />
          </svg>

          {(['nw', 'ne', 'se', 'sw'] as const).map((corner) => (
            <button
              key={corner}
              ref={(el) => {
                handleDomRefs.current[corner] = el;
              }}
              type="button"
              aria-label={`Drag corner to resize graphic (${corner})`}
              onPointerDown={(e) => startCornerDrag('scale', e)}
              onPointerMove={moveCornerDrag}
              onPointerUp={endCornerDrag}
              onPointerCancel={endCornerDrag}
              className="absolute top-0 left-0 w-9 h-9 flex items-center justify-center cursor-nwse-resize touch-none group"
            >
              <span className="w-3 h-3 rounded-full bg-white border-2 border-[#2563EB] shadow-md group-hover:scale-125 group-active:scale-125 transition-transform" />
            </button>
          ))}

          <button
            ref={(el) => {
              handleDomRefs.current.rotKnob = el;
            }}
            type="button"
            aria-label="Drag handle to rotate graphic"
            onPointerDown={(e) => startCornerDrag('rotate', e)}
            onPointerMove={moveCornerDrag}
            onPointerUp={endCornerDrag}
            onPointerCancel={endCornerDrag}
            className="absolute top-0 left-0 w-9 h-9 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none group"
          >
            <span className="w-3.5 h-3.5 rounded-full bg-[#F59E0B] border-2 border-white shadow-md group-hover:scale-125 group-active:scale-125 transition-transform" />
          </button>

          {/* Inline Press-by-Hand Layer Action Bar (resize, rotate, remove BG, delete directly on stage) */}
          {selectedLayer && (
            <div
              ref={(el) => {
                handleDomRefs.current.actionBar = el;
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-0 left-0 flex items-center gap-1 p-1 rounded-xl bg-[#0D0F15] border border-[#2C3142] shadow-2xl pointer-events-auto"
            >
              <button
                type="button"
                aria-label="Shrink selected design"
                onClick={() =>
                  props.onDesignTransform?.(selectedLayer.id, {
                    scale: Number(Math.max(0.25, selectedLayer.scale - 0.1).toFixed(2)),
                  })
                }
                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#C9CDD8] hover:text-white hover:bg-[#1C202B] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Enlarge selected design"
                onClick={() =>
                  props.onDesignTransform?.(selectedLayer.id, {
                    scale: Number(Math.min(1.65, selectedLayer.scale + 0.1).toFixed(2)),
                  })
                }
                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#C9CDD8] hover:text-white hover:bg-[#1C202B] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Rotate selected design 15 degrees"
                onClick={() =>
                  props.onDesignTransform?.(selectedLayer.id, {
                    rotation: wrapDegrees(selectedLayer.rotation + 15),
                  })
                }
                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#C9CDD8] hover:text-white hover:bg-[#1C202B] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Toggle cutout background removal"
                title={selectedLayer.removeBg !== false ? 'BG Stripped' : 'Remove BG'}
                onClick={() =>
                  props.onDesignTransform?.(selectedLayer.id, {
                    removeBg: selectedLayer.removeBg === false,
                  })
                }
                className={`px-2 min-h-[32px] text-[11px] font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer ${
                  selectedLayer.removeBg !== false
                    ? 'bg-emerald-700 text-white'
                    : 'text-[#D4AF37] hover:bg-[#1C202B]'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>BG</span>
              </button>
              {props.onDeleteLayer && (
                <button
                  type="button"
                  aria-label="Delete selected design"
                  onClick={() => props.onDeleteLayer?.(selectedLayer.id)}
                  className="px-2 min-h-[32px] text-[11px] font-semibold rounded-lg bg-red-600/90 hover:bg-red-500 text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}
        </div>

        {gestureStatus && (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3 py-1 bg-[#12141B] text-[#F6F5F0] border border-[#2A2E3B] rounded-lg shadow-lg text-xs font-mono-tabular">
            {gestureStatus}
          </div>
        )}

        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#EAE8E1] text-[#141518] p-6">
            <div className="max-w-sm text-center space-y-2">
              <p className="font-display text-lg font-semibold">3D Graphics Context Paused</p>
              <p className="text-sm text-[#52525B]">
                Restoring the garment studio viewport. Please reload if the display stays paused.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
