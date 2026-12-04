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

function createLoftHalf(
  rows: LoftRow[],
  isFront: boolean,
  halfW: number,
  yMin: number,
  yMax: number,
): THREE.BufferGeometry {
  const segs = 36;
  const cols = segs + 1;
  const positions = new Float32Array(rows.length * cols * 3);
  const uvs = new Float32Array(rows.length * cols * 2);
  const indices: number[] = [];

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]!;
    for (let c = 0; c < cols; c++) {
      const t = c / segs;
      const angle = isFront
        ? -Math.PI * 0.5 + t * Math.PI
        : Math.PI * 0.5 + t * Math.PI;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      const centerWeight = Math.abs(cosA);

      const x = sinA * row.rx;
      const z = cosA * row.rz * (isFront ? 1 : 0.92);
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

  for (let r = 0; r < rows.length - 1; r++) {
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

function createSleeveMesh(
  side: -1 | 1,
  isLong: boolean,
  mat: THREE.Material,
  printSide: PrintSideId,
): THREE.Mesh {
  const len = isLong ? 0.88 : 0.36;
  const rTop = isLong ? 0.14 : 0.145;
  const rBot = isLong ? 0.085 : 0.128;
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, 24, 8, false);
  geo.translate(0, -len * 0.5, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(side * 0.49, 0.49, 0);
  mesh.rotation.z = side * (isLong ? 0.24 : 0.42);
  mesh.userData.printableSide = printSide;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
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

  const isHeavy = garment === 'hoodie' || garment === 'jacket';
  const roughness =
    garment === 'mug' ? 0.18 : garment === 'jacket' ? 0.56 : isHeavy ? 0.9 : 0.82;

  const makeMat = (map: THREE.Texture, attachSway: boolean) => {
    const mat = new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness,
      metalness: garment === 'mug' ? 0.08 : 0.02,
      side: THREE.DoubleSide,
    });
    if (attachSway && enableClothShader) {
      attachClothSwayShader(mat, clothUniforms);
    }
    return mat;
  };

  const frontMat = makeMat(textures.front, garment !== 'mug' && garment !== 'cap');
  const backMat = makeMat(textures.back, garment !== 'mug' && garment !== 'cap');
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
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 14, 28, Math.PI), trimMat);
    handle.position.set(0.42, 0, 0);
    handle.rotation.z = -Math.PI * 0.5;
    bodyPivot.add(frontMesh, backMesh, handle);
    disposables.push(cylFront, cylBack, handle.geometry);
  } else if (garment === 'cap') {
    const domeFront = new THREE.SphereGeometry(0.46, 32, 18, -Math.PI * 0.5, Math.PI, 0, Math.PI * 0.52);
    const domeBack = new THREE.SphereGeometry(0.46, 32, 18, Math.PI * 0.5, Math.PI, 0, Math.PI * 0.52);
    frontMesh = new THREE.Mesh(domeFront, frontMat);
    backMesh = new THREE.Mesh(domeBack, backMat);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.47, 0.5, 0.04, 28, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
      trimMat,
    );
    visor.position.set(0, -0.02, 0.2);
    bodyPivot.add(frontMesh, backMesh, visor);
    disposables.push(domeFront, domeBack, visor.geometry);
  } else if (garment === 'tote') {
    const boxGeo = new THREE.BoxGeometry(0.95, 1.05, 0.24, 8, 8, 2);
    const frontPlane = new THREE.PlaneGeometry(0.88, 0.96, 12, 12);
    frontPlane.translate(0, -0.02, 0.125);
    const backPlane = new THREE.PlaneGeometry(0.88, 0.96, 12, 12);
    backPlane.rotateY(Math.PI);
    backPlane.translate(0, -0.02, -0.125);
    const bagBody = new THREE.Mesh(boxGeo, trimMat);
    frontMesh = new THREE.Mesh(frontPlane, frontMat);
    backMesh = new THREE.Mesh(backPlane, backMat);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 10, 28, Math.PI), trimMat);
    strap.position.set(0, 0.52, 0);
    bodyPivot.add(bagBody, frontMesh, backMesh, strap);
    disposables.push(boxGeo, frontPlane, backPlane, strap.geometry);
  } else {
    const wBoost = isHeavy ? 1.08 : 1.0;
    const rows: LoftRow[] = [
      { y: -0.72, rx: 0.49 * wBoost, rz: 0.24 * wBoost },
      { y: -0.35, rx: 0.48 * wBoost, rz: 0.25 * wBoost },
      { y: 0.05, rx: 0.49 * wBoost, rz: 0.26 * wBoost },
      { y: 0.42, rx: 0.53 * wBoost, rz: 0.25 * wBoost },
      { y: 0.62, rx: 0.28 * wBoost, rz: 0.18 * wBoost, frontDip: 0.11, backRise: 0.03 },
    ];
    const fGeo = createLoftHalf(rows, true, 0.52 * wBoost, -0.72, 0.62);
    const bGeo = createLoftHalf(rows, false, 0.52 * wBoost, -0.72, 0.62);
    frontMesh = new THREE.Mesh(fGeo, frontMat);
    backMesh = new THREE.Mesh(bGeo, backMat);
    bodyPivot.add(frontMesh, backMesh);
    disposables.push(fGeo, bGeo);

    // Collar rib
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.028, 12, 32), trimMat);
    collar.position.set(0, 0.58, 0.01);
    collar.rotation.x = Math.PI * 0.48;
    bodyPivot.add(collar);
    disposables.push(collar.geometry);

    if (def.printableZones.left_sleeve && def.printableZones.right_sleeve) {
      const isLong =
        garment === 'hoodie' ||
        garment === 'longsleeve' ||
        garment === 'shirt' ||
        garment === 'jacket';
      const lMat = makeMat(textures.left_sleeve, true);
      const rMat = makeMat(textures.right_sleeve, true);
      leftSleeveMesh = createSleeveMesh(-1, isLong, lMat, 'left_sleeve');
      rightSleeveMesh = createSleeveMesh(1, isLong, rMat, 'right_sleeve');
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
