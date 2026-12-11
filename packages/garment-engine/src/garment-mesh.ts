import * as THREE from 'three';
import { attachClothSwayShader, type ClothSwayUniforms } from './cloth-shader.ts';
import { FABRIC_TRIM_HEX } from './pbr-textures.ts';
import { GARMENT_MODEL_REGISTRY, SIZE_SCALE_FACTORS } from './registry.ts';
import type {
  GarmentColorId,
  GarmentSizeId,
  GarmentTypeId,
  PrintSideId,
} from './types.ts';

export interface BuiltStudioGarment {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  frontMesh: THREE.Mesh;
  backMesh: THREE.Mesh;
  leftSleeveMesh: THREE.Mesh | null;
  rightSleeveMesh: THREE.Mesh | null;
  dispose: () => void;
}

interface LoftRow {
  y: number;
  rx: number;
  rz: number;
  frontDip?: number;
  backRise?: number;
}

function interpolateRows(controlRows: LoftRow[], sampleCount = 40): LoftRow[] {
  const rows: LoftRow[] = [];
  const interpolate = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

  for (let sample = 0; sample <= sampleCount; sample++) {
    const position = (sample / sampleCount) * (controlRows.length - 1);
    const index = Math.min(controlRows.length - 2, Math.floor(position));
    const t = position - index;
    const prev = controlRows[Math.max(0, index - 1)]!;
    const current = controlRows[index]!;
    const next = controlRows[index + 1]!;
    const after = controlRows[Math.min(controlRows.length - 1, index + 2)]!;
    const fields = ['y', 'rx', 'rz', 'frontDip', 'backRise'] as const;
    const row: LoftRow = { y: current.y, rx: current.rx, rz: current.rz };
    for (const field of fields) {
      const values = [prev[field], current[field], next[field], after[field]];
      if (values.some((value) => value !== undefined)) {
        const [a, b, c, d] = values.map((value) => value ?? 0);
        row[field] = interpolate(a!, b!, c!, d!, t);
      }
    }
    rows.push(row);
  }
  return rows;
}

function createLoftHalf(
  rows: LoftRow[],
  isFront: boolean,
  halfW: number,
  yMin: number,
  yMax: number,
): THREE.BufferGeometry {
  const segs = 64;
  const smoothRows = interpolateRows(rows);
  const cols = segs + 1;
  const positions = new Float32Array(smoothRows.length * cols * 3);
  const uvs = new Float32Array(smoothRows.length * cols * 2);
  const indices: number[] = [];

  for (let r = 0; r < smoothRows.length; r++) {
    const row = smoothRows[r]!;
    for (let c = 0; c < cols; c++) {
      const t = c / segs;
      const angle = isFront
        ? -Math.PI * 0.5 + t * Math.PI
        : Math.PI * 0.5 + t * Math.PI;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      const centerWeight = Math.abs(cosA);

      const drapeMask = THREE.MathUtils.smoothstep(-row.y, -0.1, 0.7);
      const naturalFold =
        Math.sin(t * Math.PI * 5.0 + row.y * 4.5) * 0.0075 * drapeMask +
        Math.sin(t * Math.PI * 2.5 + row.y * 6.0) * 0.004;
      const x = sinA * row.rx;
      const z =
        cosA * row.rz * (isFront ? 1.04 : 0.92) +
        (isFront ? 1 : -1) * naturalFold;
      let y = row.y;
      if (isFront && row.frontDip) y -= row.frontDip * Math.pow(centerWeight, 1.5);
      if (!isFront && row.backRise) y += row.backRise * Math.pow(centerWeight, 1.4);

      const idx = r * cols + c;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      const u = isFront ? x / (2 * halfW) + 0.5 : -x / (2 * halfW) + 0.5;
      const v = (y - yMin) / (yMax - yMin);
      uvs[idx * 2] = THREE.MathUtils.clamp(u, 0.01, 0.99);
      uvs[idx * 2 + 1] = THREE.MathUtils.clamp(v, 0.01, 0.99);
    }
  }

  for (let r = 0; r < smoothRows.length - 1; r++) {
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

function createTailoredSleeveMesh(
  side: -1 | 1,
  isLong: boolean,
  mat: THREE.Material,
  printSide: PrintSideId,
  wBoost = 1,
): THREE.Mesh {
  const curve = isLong
    ? new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.34 * wBoost, 0.36, -0.01),
        new THREE.Vector3(side * 0.54 * wBoost, 0.29, 0.01),
        new THREE.Vector3(side * 0.69 * wBoost, -0.06, 0.025),
        new THREE.Vector3(side * 0.77 * wBoost, -0.50, 0.04),
      ])
    : new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.34 * wBoost, 0.37, -0.01),
        new THREE.Vector3(side * 0.53 * wBoost, 0.31, 0.01),
        new THREE.Vector3(side * 0.68 * wBoost, 0.16, 0.015),
      ]);

  const rings = 36;
  const segments = 44;
  const positions = new Float32Array((rings + 1) * (segments + 1) * 3);
  const uvs = new Float32Array((rings + 1) * (segments + 1) * 2);
  const indices: number[] = [];

  for (let ring = 0; ring <= rings; ring++) {
    const t = ring / rings;
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const depthAxis = new THREE.Vector3(0, 0, 1);
    const widthAxis = depthAxis.clone().cross(tangent).normalize();

    const ease = THREE.MathUtils.smoothstep(t, 0.08, 1);
    // Smoothly tuck the shoulder cap into the armhole so there is no sharp cylinder edge.
    const armholeBlend = t < 0.14 ? Math.sin((t / 0.14) * Math.PI * 0.5) : 1;
    const cuffTaper = isLong && t > 0.9 ? 1 - (t - 0.9) * 0.95 : 1;

    const baseWidthR = THREE.MathUtils.lerp(0.162 * wBoost, isLong ? 0.102 : 0.128, ease);
    const baseDepthR = THREE.MathUtils.lerp(0.155 * wBoost, isLong ? 0.100 : 0.124, ease);

    for (let segment = 0; segment <= segments; segment++) {
      const angle = (segment / segments) * Math.PI * 2;
      const crease =
        Math.sin(t * Math.PI * 6 + angle * 2) * 0.0045 * Math.sin(t * Math.PI);
      const wr = (baseWidthR * cuffTaper + crease) * armholeBlend;
      const dr = (baseDepthR * cuffTaper + crease) * armholeBlend;

      const point = center
        .clone()
        .addScaledVector(widthAxis, Math.cos(angle) * wr)
        .addScaledVector(depthAxis, Math.sin(angle) * dr);

      const index = ring * (segments + 1) + segment;
      positions.set([point.x, point.y, point.z], index * 3);
      uvs.set([segment / segments, t], index * 2);
    }
  }
  for (let ring = 0; ring < rings; ring++) {
    for (let segment = 0; segment < segments; segment++) {
      const a = ring * (segments + 1) + segment;
      const b = a + 1;
      const c = a + segments + 1;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.printableSide = printSide;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createCurvedPocketGeometry(width: number, height: number, curveZ: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 20, 10);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    // Taper top corners into classic angled kangaroo pocket silhouette
    if (y > 0) {
      pos.setX(i, x * (1 - 0.16 * ny));
    }
    const zCurve = Math.cos(nx * Math.PI * 0.42) * curveZ;
    pos.setZ(i, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSeam(points: THREE.Vector3[], radius: number, material: THREE.Material): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, Math.max(32, points.length * 6), radius, 6, false);
  const seam = new THREE.Mesh(geometry, material);
  seam.castShadow = false;
  seam.receiveShadow = true;
  return seam;
}

function roundedPanel(width: number, height: number, depth: number): THREE.ExtrudeGeometry {
  const radius = Math.min(width, height) * 0.12;
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2 + radius, -height / 2);
  shape.lineTo(width / 2 - radius, -height / 2);
  shape.quadraticCurveTo(width / 2, -height / 2, width / 2, -height / 2 + radius);
  shape.lineTo(width / 2, height / 2 - radius);
  shape.quadraticCurveTo(width / 2, height / 2, width / 2 - radius, height / 2);
  shape.lineTo(-width / 2 + radius, height / 2);
  shape.quadraticCurveTo(-width / 2, height / 2, -width / 2, height / 2 - radius);
  shape.lineTo(-width / 2, -height / 2 + radius);
  shape.quadraticCurveTo(-width / 2, -height / 2, -width / 2 + radius, -height / 2);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.003, bevelThickness: 0.003, curveSegments: 6 });
}

export function buildStudioGarment3D(params: {
  garment: GarmentTypeId;
  color: GarmentColorId;
  size: GarmentSizeId;
  textures: Record<PrintSideId, THREE.Texture>;
  normalMap: THREE.Texture;
  clothUniforms: ClothSwayUniforms;
  enableClothShader: boolean;
}): BuiltStudioGarment {
  const { garment, color, size, textures, normalMap, clothUniforms, enableClothShader } =
    params;

  const def = GARMENT_MODEL_REGISTRY[garment];
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const isRigid =
    garment === 'mug' ||
    garment === 'lighter' ||
    garment === 'glass' ||
    garment === 'cap' ||
    garment === 'snapback_cap' ||
    garment === 'beanie';
  const isHeavy =
    garment === 'hoodie' ||
    garment === 'sweatshirt' ||
    garment === 'knit_sweater' ||
    garment === 'jacket' ||
    garment === 'puffer_jacket' ||
    garment === 'overcoat';
  const roughness =
    garment === 'glass'
      ? 0.08
      : garment === 'lighter'
        ? 0.24
        : garment === 'mug'
          ? 0.2
          : garment === 'jacket' || garment === 'puffer_jacket'
            ? 0.56
            : isHeavy
              ? 0.94
              : 0.88;

  const makeMat = (map: THREE.Texture, attachSway: boolean) => {
    const mat = new THREE.MeshPhysicalMaterial({
      map,
      color: color === 'black' ? '#D0D0D0' : '#FFFFFF',
      normalMap,
      normalScale: new THREE.Vector2(garment === 'glass' ? 0.06 : 0.36, garment === 'glass' ? 0.06 : 0.36),
      roughness,
      metalness: garment === 'lighter' ? 0.78 : garment === 'mug' ? 0.08 : 0.02,
      transparent: garment === 'glass',
      opacity: garment === 'glass' ? 0.82 : 1,
      envMapIntensity: garment === 'lighter' ? 1.25 : garment === 'glass' ? 1.2 : color === 'black' ? 0.78 : 0.92,
      sheen: isRigid ? 0 : 0.48,
      sheenRoughness: 0.76,
      side: THREE.DoubleSide,
    });
    if (attachSway && enableClothShader) {
      attachClothSwayShader(mat, clothUniforms);
    }
    return mat;
  };

  const frontMat = makeMat(textures.front, !isRigid);
  const backMat = makeMat(textures.back, !isRigid);
  const trimMat = new THREE.MeshStandardMaterial({
    color: FABRIC_TRIM_HEX[color],
    normalMap,
    normalScale: new THREE.Vector2(0.2, 0.2),
    roughness: 0.85,
  });

  const disposables: Array<{ dispose: () => void }> = [frontMat, backMat, trimMat];

  let frontMesh: THREE.Mesh;
  let backMesh: THREE.Mesh;
  let leftSleeveMesh: THREE.Mesh | null = null;
  let rightSleeveMesh: THREE.Mesh | null = null;

  if (garment === 'mug') {
    const cylFront = new THREE.CylinderGeometry(0.42, 0.4, 0.96, 36, 1, true, -Math.PI * 0.5, Math.PI);
    const cylBack = new THREE.CylinderGeometry(0.42, 0.4, 0.96, 36, 1, true, Math.PI * 0.5, Math.PI);
    frontMesh = new THREE.Mesh(cylFront, frontMat);
    backMesh = new THREE.Mesh(cylBack, backMat);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 18, 48), trimMat);
    handle.position.set(0.42, 0, 0);
    handle.rotation.z = -Math.PI * 0.5;
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.415, 48), trimMat);
    top.rotation.x = -Math.PI * 0.5;
    top.position.y = 0.48;
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.395, 48), trimMat);
    bottom.rotation.x = -Math.PI * 0.5;
    bottom.position.y = -0.48;
    bodyPivot.add(frontMesh, backMesh, handle, top, bottom);
    disposables.push(cylFront, cylBack, handle.geometry, top.geometry, bottom.geometry);
  } else if (garment === 'glass') {
    const cylFront = new THREE.CylinderGeometry(0.37, 0.31, 0.98, 40, 1, true, -Math.PI * 0.5, Math.PI);
    const cylBack = new THREE.CylinderGeometry(0.37, 0.31, 0.98, 40, 1, true, Math.PI * 0.5, Math.PI);
    frontMesh = new THREE.Mesh(cylFront, frontMat);
    backMesh = new THREE.Mesh(cylBack, backMat);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: color === 'neon_purple' ? '#C4B5FD' : color === 'neon_blue' ? '#BAE6FD' : '#E2E8F0',
      roughness: 0.06,
      metalness: 0.05,
      transparent: true,
      opacity: 0.42,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.368, 0.014, 12, 48), glassMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = 0.49;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.30, 0.08, 40), glassMat);
    base.position.y = -0.45;
    bodyPivot.add(frontMesh, backMesh, rim, base);
    disposables.push(cylFront, cylBack, glassMat, rim.geometry, base.geometry);
  } else if (garment === 'lighter') {
    const bodyGeo = roundedPanel(0.56, 0.84, 0.20);
    const lidSeamGeo = new THREE.BoxGeometry(0.58, 0.015, 0.215);
    const frontPlane = new THREE.PlaneGeometry(0.50, 0.74, 8, 8);
    frontPlane.translate(0, -0.02, 0.106);
    const backPlane = new THREE.PlaneGeometry(0.50, 0.74, 8, 8);
    backPlane.rotateY(Math.PI);
    backPlane.translate(0, -0.02, -0.106);
    const metalShellMat = new THREE.MeshStandardMaterial({
      color: color === 'white' ? '#E5E7EB' : color === 'neon_purple' ? '#6D28D9' : color === 'neon_blue' ? '#0284C7' : '#27272A',
      metalness: 0.85,
      roughness: 0.22,
    });
    const shell = new THREE.Mesh(bodyGeo, metalShellMat);
    shell.position.z = -0.10;
    const lidSeam = new THREE.Mesh(lidSeamGeo, new THREE.MeshStandardMaterial({ color: '#94A3B8', metalness: 0.9, roughness: 0.2 }));
    lidSeam.position.set(0, 0.16, 0);
    frontMesh = new THREE.Mesh(frontPlane, frontMat);
    backMesh = new THREE.Mesh(backPlane, backMat);
    bodyPivot.add(shell, lidSeam, frontMesh, backMesh);
    disposables.push(bodyGeo, lidSeamGeo, frontPlane, backPlane, metalShellMat, lidSeam.material);
  } else if (garment === 'beanie') {
    const domeFront = new THREE.SphereGeometry(0.42, 32, 20, -Math.PI * 0.5, Math.PI, 0, Math.PI * 0.55);
    const domeBack = new THREE.SphereGeometry(0.42, 32, 20, Math.PI * 0.5, Math.PI, 0, Math.PI * 0.55);
    frontMesh = new THREE.Mesh(domeFront, frontMat);
    backMesh = new THREE.Mesh(domeBack, backMat);
    const cuffGeo = new THREE.CylinderGeometry(0.435, 0.44, 0.18, 40, 1, false);
    const cuff = new THREE.Mesh(cuffGeo, trimMat);
    cuff.position.y = -0.08;
    bodyPivot.add(frontMesh, backMesh, cuff);
    disposables.push(domeFront, domeBack, cuffGeo);
  } else if (garment === 'cap' || garment === 'snapback_cap') {
    const isSnapback = garment === 'snapback_cap';
    const domeFront = new THREE.SphereGeometry(0.46, 32, 18, -Math.PI * 0.5, Math.PI, 0, Math.PI * 0.52);
    const domeBack = new THREE.SphereGeometry(0.46, 32, 18, Math.PI * 0.5, Math.PI, 0, Math.PI * 0.52);
    frontMesh = new THREE.Mesh(domeFront, frontMat);
    backMesh = new THREE.Mesh(domeBack, backMat);
    const visorGeo = isSnapback
      ? new THREE.CylinderGeometry(0.48, 0.48, 0.035, 36, 1, false, -Math.PI * 0.45, Math.PI * 0.9)
      : new THREE.SphereGeometry(0.48, 40, 20);
    if (!isSnapback) {
      visorGeo.scale(1.08, 0.12, 0.68);
    }
    const visor = new THREE.Mesh(visorGeo, trimMat);
    visor.position.set(0, isSnapback ? -0.02 : -0.055, isSnapback ? 0.24 : 0.31);
    const topButton = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), trimMat);
    topButton.position.set(0, 0.46, 0);
    bodyPivot.add(frontMesh, backMesh, visor, topButton);
    disposables.push(domeFront, domeBack, visorGeo, topButton.geometry);
  } else if (garment === 'shorts') {
    const waistGeo = new THREE.CylinderGeometry(0.44, 0.45, 0.18, 36);
    waistGeo.scale(1.05, 1, 0.62);
    const waist = new THREE.Mesh(waistGeo, trimMat);
    waist.position.y = 0.42;
    const legGeoL = new THREE.CylinderGeometry(0.24, 0.26, 0.64, 28);
    legGeoL.scale(1, 1, 0.85);
    const legGeoR = new THREE.CylinderGeometry(0.24, 0.26, 0.64, 28);
    legGeoR.scale(1, 1, 0.85);
    frontMesh = new THREE.Mesh(legGeoL, frontMat);
    frontMesh.position.set(-0.22, 0.04, 0);
    frontMesh.rotation.z = -0.06;
    backMesh = new THREE.Mesh(legGeoR, backMat);
    backMesh.position.set(0.22, 0.04, 0);
    backMesh.rotation.z = 0.06;
    bodyPivot.add(waist, frontMesh, backMesh);
    disposables.push(waistGeo, legGeoL, legGeoR);
  } else if (garment === 'tote') {
    const boxGeo = roundedPanel(0.95, 1.05, 0.22);
    const frontPlane = new THREE.PlaneGeometry(0.88, 0.96, 12, 12);
    frontPlane.translate(0, -0.02, 0.125);
    const backPlane = new THREE.PlaneGeometry(0.88, 0.96, 12, 12);
    backPlane.rotateY(Math.PI);
    backPlane.translate(0, -0.02, -0.125);
    const bagBody = new THREE.Mesh(boxGeo, trimMat);
    bagBody.position.z = -0.11;
    frontMesh = new THREE.Mesh(frontPlane, frontMat);
    backMesh = new THREE.Mesh(backPlane, backMat);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 10, 28, Math.PI), trimMat);
    strap.position.set(0, 0.52, 0);
    bodyPivot.add(bagBody, frontMesh, backMesh, strap);
    disposables.push(boxGeo, frontPlane, backPlane, strap.geometry);
  } else {
    const wBoost =
      garment === 'hoodie' || garment === 'puffer_jacket'
        ? 1.08
        : garment === 'jacket' || garment === 'overcoat' || garment === 'sweatshirt' || garment === 'knit_sweater'
          ? 1.04
          : 1;
    const isLongCoat = garment === 'overcoat';
    const yBottom = isLongCoat ? -1.04 : -0.72;
    const rows: LoftRow[] = [
      { y: yBottom, rx: (isLongCoat ? 0.52 : 0.47) * wBoost, rz: 0.24 * wBoost },
      { y: isLongCoat ? -0.82 : -0.68, rx: 0.49 * wBoost, rz: 0.245 * wBoost },
      { y: -0.57, rx: 0.485 * wBoost, rz: 0.25 * wBoost },
      { y: -0.34, rx: 0.465 * wBoost, rz: 0.255 * wBoost },
      { y: -0.08, rx: 0.48 * wBoost, rz: 0.265 * wBoost },
      { y: 0.16, rx: 0.51 * wBoost, rz: 0.27 * wBoost },
      { y: 0.34, rx: 0.535 * wBoost, rz: 0.265 * wBoost },
      { y: 0.45, rx: 0.49 * wBoost, rz: 0.235 * wBoost },
      { y: 0.53, rx: 0.365 * wBoost, rz: 0.19 * wBoost },
      { y: 0.63, rx: 0.19 * wBoost, rz: 0.155 * wBoost, frontDip: 0.12, backRise: 0.025 },
    ];
    const fGeo = createLoftHalf(rows, true, 0.52 * wBoost, yBottom, 0.62);
    const bGeo = createLoftHalf(rows, false, 0.52 * wBoost, yBottom, 0.62);
    frontMesh = new THREE.Mesh(fGeo, frontMat);
    backMesh = new THREE.Mesh(bGeo, backMat);
    bodyPivot.add(frontMesh, backMesh);
    disposables.push(fGeo, bGeo);

    // Sewn neckline follows the curved front scoop and raised back neck.
    const collar = createSeam([
      new THREE.Vector3(-0.17 * wBoost, 0.59, 0.105),
      new THREE.Vector3(-0.105 * wBoost, 0.55, 0.154),
      new THREE.Vector3(0, 0.515, 0.19),
      new THREE.Vector3(0.105 * wBoost, 0.55, 0.154),
      new THREE.Vector3(0.17 * wBoost, 0.59, 0.105),
      new THREE.Vector3(0.11 * wBoost, 0.632, -0.105),
      new THREE.Vector3(0, 0.655, -0.155),
      new THREE.Vector3(-0.11 * wBoost, 0.632, -0.105),
      new THREE.Vector3(-0.17 * wBoost, 0.59, 0.105),
    ], 0.022, trimMat);
    bodyPivot.add(collar);
    disposables.push(collar.geometry);

    const seamColor = color === 'black' ? '#48494D' : '#C9C7BE';
    const stitchMat = new THREE.MeshStandardMaterial({ color: seamColor, roughness: 0.92 });
    const hemFront = Array.from({ length: 17 }, (_, index) => {
      const x = -0.45 * wBoost + (index / 16) * 0.9 * wBoost;
      const curve = Math.sqrt(Math.max(0, 1 - (x / (0.49 * wBoost)) ** 2));
      return new THREE.Vector3(x, -0.675, curve * 0.245 * wBoost + 0.002);
    });
    const hemBack = hemFront.map((point) => new THREE.Vector3(point.x, point.y, -point.z * 0.92));
    const hemSeamFront = createSeam(hemFront, 0.0025, stitchMat);
    const hemSeamBack = createSeam(hemBack.reverse(), 0.0025, stitchMat);
    bodyPivot.add(hemSeamFront, hemSeamBack);
    disposables.push(stitchMat, hemSeamFront.geometry, hemSeamBack.geometry);

    if (garment === 'hoodie') {
      const pocketGeo = createCurvedPocketGeometry(0.46, 0.22, 0.045);
      const pocketMat = new THREE.MeshPhysicalMaterial({
        color: FABRIC_TRIM_HEX[color],
        normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughness: 0.94,
        sheen: 0.44,
        side: THREE.DoubleSide,
      });
      const pocket = new THREE.Mesh(pocketGeo, pocketMat);
      pocket.position.set(0, -0.37, 0.285);
      bodyPivot.add(pocket);
      disposables.push(pocketGeo, pocketMat);

      // Ribbed bottom waistband
      const ribGeo = new THREE.TorusGeometry(0.38, 0.032, 12, 48);
      ribGeo.scale(1.36, 0.68, 1);
      const ribBand = new THREE.Mesh(ribGeo, trimMat);
      ribBand.rotation.x = Math.PI * 0.5;
      ribBand.position.set(0, -0.71, -0.01);
      bodyPivot.add(ribBand);
      disposables.push(ribGeo);

      // Sculpted volumetric 3D hood draped around the collar
      const hoodShellGeo = new THREE.SphereGeometry(0.24, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.72);
      hoodShellGeo.scale(1.12, 1.05, 1.24);
      const hoodShell = new THREE.Mesh(hoodShellGeo, trimMat);
      hoodShell.position.set(0, 0.67, -0.14);
      hoodShell.rotation.x = -0.58;
      bodyPivot.add(hoodShell);

      const hoodRim = createSeam([
        new THREE.Vector3(-0.15, 0.56, 0.11),
        new THREE.Vector3(-0.20, 0.72, -0.01),
        new THREE.Vector3(0, 0.87, -0.09),
        new THREE.Vector3(0.20, 0.72, -0.01),
        new THREE.Vector3(0.15, 0.56, 0.11),
      ], 0.034, trimMat);
      bodyPivot.add(hoodRim);

      // Drawstrings + aglet tips
      const cordMat = new THREE.MeshStandardMaterial({
        color: color === 'white' ? '#D6D3CB' : '#E5E7EB',
        roughness: 0.7,
      });
      const leftCord = createSeam([
        new THREE.Vector3(-0.075, 0.54, 0.195),
        new THREE.Vector3(-0.085, 0.42, 0.26),
        new THREE.Vector3(-0.08, 0.30, 0.275),
      ], 0.007, cordMat);
      const rightCord = createSeam([
        new THREE.Vector3(0.075, 0.54, 0.195),
        new THREE.Vector3(0.085, 0.42, 0.26),
        new THREE.Vector3(0.08, 0.30, 0.275),
      ], 0.007, cordMat);
      bodyPivot.add(leftCord, rightCord);
      disposables.push(hoodShellGeo, hoodRim.geometry, cordMat, leftCord.geometry, rightCord.geometry);
    }

    if (garment === 'polo' || garment === 'shirt' || garment === 'jacket') {
      const collarFold = createSeam([
        new THREE.Vector3(-0.04, 0.52, 0.195),
        new THREE.Vector3(-0.17, 0.58, 0.12),
        new THREE.Vector3(-0.12, 0.65, -0.12),
        new THREE.Vector3(0, 0.68, -0.17),
        new THREE.Vector3(0.12, 0.65, -0.12),
        new THREE.Vector3(0.17, 0.58, 0.12),
        new THREE.Vector3(0.04, 0.52, 0.195),
      ], 0.028, trimMat);
      bodyPivot.add(collarFold);
      disposables.push(collarFold.geometry);

      const placketGeo = roundedPanel(0.055, 0.26, 0.014);
      const placket = new THREE.Mesh(placketGeo, trimMat);
      placket.position.set(0, 0.33, 0.272);
      bodyPivot.add(placket);
      disposables.push(placketGeo);
      const buttonMat = new THREE.MeshStandardMaterial({ color: color === 'black' ? '#D8D4C8' : '#403B33', roughness: 0.42 });
      for (let index = 0; index < 3; index++) {
        const button = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), buttonMat);
        button.position.set(0, 0.42 - index * 0.075, 0.29);
        bodyPivot.add(button);
        disposables.push(button.geometry);
      }
      disposables.push(buttonMat);
    }

    if (garment === 'puffer_jacket') {
      for (const qY of [-0.45, -0.18, 0.09, 0.34]) {
        const baffle = new THREE.Mesh(
          new THREE.TorusGeometry(0.43, 0.045, 10, 42),
          trimMat,
        );
        baffle.scale.set(1.22, 0.62, 1);
        baffle.rotation.x = Math.PI * 0.5;
        baffle.position.set(0, qY, 0);
        bodyPivot.add(baffle);
        disposables.push(baffle.geometry);
      }
    }

    if (def.printableZones.left_sleeve && def.printableZones.right_sleeve) {
      const isLong =
        garment === 'hoodie' ||
        garment === 'sweatshirt' ||
        garment === 'knit_sweater' ||
        garment === 'longsleeve' ||
        garment === 'shirt' ||
        garment === 'jacket' ||
        garment === 'puffer_jacket' ||
        garment === 'overcoat';
      const lMat = makeMat(textures.left_sleeve, true);
      const rMat = makeMat(textures.right_sleeve, true);
      leftSleeveMesh = createTailoredSleeveMesh(-1, isLong, lMat, 'left_sleeve', wBoost);
      rightSleeveMesh = createTailoredSleeveMesh(1, isLong, rMat, 'right_sleeve', wBoost);
      bodyPivot.add(leftSleeveMesh, rightSleeveMesh);
      disposables.push(lMat, rMat, leftSleeveMesh.geometry, rightSleeveMesh.geometry);
    }
  }

  frontMesh.userData.printableSide = 'front';
  backMesh.userData.printableSide = 'back';

  const scale = SIZE_SCALE_FACTORS[size] ?? 1.0;
  bodyPivot.scale.setScalar(scale);

  return {
    group,
    bodyPivot,
    frontMesh,
    backMesh,
    leftSleeveMesh,
    rightSleeveMesh,
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
