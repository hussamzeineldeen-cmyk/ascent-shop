'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  buildStudioGarment3D,
  createClothSwayUniforms,
  createContactShadowTexture,
  createFabricNormalMap,
  GARMENT_MODEL_REGISTRY,
  getFabricStiffness,
  resolveRenderProfile,
  SidePrintCanvasRenderer,
  type FootballTeamKit,
  type GarmentColorId,
  type GarmentLayerVisual,
  type GarmentSizeId,
  type GarmentTypeId,
  type PrintSideId,
  type StageLightingMood,
  type WindMode,
} from '@ascent/garment-engine';

interface GarmentStage3DProps {
  garment: GarmentTypeId;
  color: GarmentColorId;
  size: GarmentSizeId;
  activeSide: PrintSideId;
  layers: GarmentLayerVisual[];
  lightingMood: StageLightingMood;
  windMode: WindMode;
  autoSpin: boolean;
  resetSignal: number;
  teamKit?: FootballTeamKit | null;
  fallbackLabel: string;
  onDesignTransform?: (delta: { dx: number; dy: number; dRotationDeg: number; dScale?: number }) => void;
}

export function GarmentStage3D({
  garment,
  color,
  size,
  activeSide,
  layers,
  lightingMood,
  windMode,
  autoSpin,
  resetSignal,
  teamKit = null,
  fallbackLabel,
  onDesignTransform,
}: GarmentStage3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const builtGroupRef = useRef<THREE.Group | null>(null);
  const sideRenderersRef = useRef<Record<PrintSideId, SidePrintCanvasRenderer> | null>(null);
  const draggingDesignRef = useRef(false);
  const [isDraggingDesign, setIsDraggingDesign] = useState(false);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchAngleRef = useRef<number | null>(null);
  const pinchDistRef = useRef<number | null>(null);
  const targetPresetRef = useRef<{ azimuth: number; polar: number; distance: number; targetY: number }>({
    azimuth: 0,
    polar: Math.PI * 0.48,
    distance: 3.15,
    targetY: 0,
  });
  const cameraLerpRef = useRef(false);
  const autoSpinRef = useRef(autoSpin);
  const windModeRef = useRef(windMode);
  const latestColorRef = useRef(color);
  const latestLayersRef = useRef(layers);
  const latestTeamKitRef = useRef(teamKit);

  autoSpinRef.current = autoSpin;
  windModeRef.current = windMode;
  latestColorRef.current = color;
  latestLayersRef.current = layers;
  latestTeamKitRef.current = teamKit;

  useEffect(() => {
    const def = GARMENT_MODEL_REGISTRY[garment];
    const preset = def.cameraPresets[activeSide] ?? def.cameraPresets.front;
    targetPresetRef.current = preset;
    cameraLerpRef.current = true;
  }, [garment, activeSide, resetSignal]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(280, host.clientWidth);
    const height = Math.max(300, host.clientHeight);
    const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const profile = resolveRenderProfile({
      viewportWidth: width,
      devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio : 1,
      isTouchDevice: isTouch,
    });

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: profile.tier !== 'software_fallback',
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(profile.maxDpr);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = profile.enableShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.04).texture;
    scene.environment = environment;
    room.dispose();
    pmrem.dispose();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    cameraRef.current = camera;
    const initialPreset = GARMENT_MODEL_REGISTRY[garment].cameraPresets[activeSide];
    camera.position.set(0, initialPreset.targetY, initialPreset.distance);

    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enabled = true;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 1.6;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.target.set(0, initialPreset.targetY, 0);

    const onControlStart = () => {
      cameraLerpRef.current = false;
    };
    controls.addEventListener('start', onControlStart);

    // Stage lighting
    const hemi = new THREE.HemisphereLight('#FFFDF5', '#55515A', lightingMood === 'gallery_daylight' ? 1.05 : 0.82);
    const keyLight = new THREE.DirectionalLight(
      lightingMood === 'warm_editorial' ? '#FFE4C4' : '#FFFFFF',
      lightingMood === 'obsidian_rim' ? 2.1 : 2.35,
    );
    keyLight.position.set(2.4, 3.2, 3.4);
    keyLight.castShadow = profile.enableShadows;
    keyLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
    keyLight.shadow.bias = -0.00015;
    keyLight.shadow.normalBias = 0.025;

    const fillLight = new THREE.DirectionalLight('#DCE6FF', 0.65);
    fillLight.position.set(-3.2, 0.8, 2.2);
    const rimLight = new THREE.DirectionalLight('#DCE8FF', lightingMood === 'obsidian_rim' ? 1.2 : 0.55);
    rimLight.position.set(-2.5, 2.4, -2.6);
    const topLight = new THREE.PointLight('#FFF1D6', 0.3, 8);
    topLight.position.set(0, 3.1, 1.0);
    scene.add(hemi, keyLight, fillLight, rimLight, topLight);

    // Contact shadow plane
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.6, 2.6);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI * 0.5;
    shadowMesh.position.y = -1.05;
    scene.add(shadowMesh);

    const uniforms = createClothSwayUniforms();
    uniforms.uFabricStiffness.value = getFabricStiffness(garment);

    const createSideRenderer = (side: PrintSideId) =>
      new SidePrintCanvasRenderer(profile.textureSize, profile.anisotropy, () => {
        sideRenderersRef.current?.[side].render(
          latestColorRef.current,
          latestLayersRef.current.filter((l) => l.side === side),
          undefined,
          latestTeamKitRef.current,
        );
      });

    const renderers: Record<PrintSideId, SidePrintCanvasRenderer> = {
      front: createSideRenderer('front'),
      back: createSideRenderer('back'),
      left_sleeve: createSideRenderer('left_sleeve'),
      right_sleeve: createSideRenderer('right_sleeve'),
    };
    sideRenderersRef.current = renderers;

    const renderAllSides = () => {
      for (const side of ['front', 'back', 'left_sleeve', 'right_sleeve'] as const) {
        renderers[side].render(
          color,
          layers.filter((l) => l.side === side),
          undefined,
          teamKit,
        );
      }
    };
    renderAllSides();

    const def = GARMENT_MODEL_REGISTRY[garment];
    const normalMap = createFabricNormalMap(def.surfaceMode, profile.textureSize === 512 ? 128 : 256);
    const built = buildStudioGarment3D({
      garment,
      color,
      size,
      textures: {
        front: renderers.front.texture,
        back: renderers.back.texture,
        left_sleeve: renderers.left_sleeve.texture,
        right_sleeve: renderers.right_sleeve.texture,
      },
      normalMap,
      clothUniforms: uniforms,
      enableClothShader: profile.enableClothShader,
    });
    builtGroupRef.current = built.group;
    scene.add(built.group);

    const resizeObserver = new ResizeObserver(() => {
      if (!host) return;
      const w = Math.max(280, host.clientWidth);
      const h = Math.max(300, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(host);

    let rafId = 0;
    const clock = new THREE.Clock();
    const spherical = new THREE.Spherical();
    const offset = new THREE.Vector3();

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      uniforms.uTime.value = elapsed;
      const wMode = windModeRef.current;
      const targetWind = wMode === 'runway' ? 0.92 : wMode === 'breeze' ? 0.42 : 0;
      uniforms.uWindStrength.value = THREE.MathUtils.lerp(
        uniforms.uWindStrength.value,
        targetWind,
        dt * 4,
      );
      uniforms.uWindPhase.value += dt * (wMode === 'runway' ? 3.2 : 1.5);

      if (autoSpinRef.current && !cameraLerpRef.current) {
        built.group.rotation.y += dt * 0.75;
      }

      if (cameraLerpRef.current) {
        const tgt = targetPresetRef.current;
        controls.target.y = THREE.MathUtils.lerp(controls.target.y, tgt.targetY, dt * 6);
        offset.copy(camera.position).sub(controls.target);
        spherical.setFromVector3(offset);
        spherical.theta = THREE.MathUtils.lerp(spherical.theta, tgt.azimuth, dt * 6);
        spherical.phi = THREE.MathUtils.lerp(spherical.phi, tgt.polar, dt * 6);
        spherical.radius = THREE.MathUtils.lerp(spherical.radius, tgt.distance, dt * 6);
        offset.setFromSpherical(spherical);
        camera.position.copy(controls.target).add(offset);

        if (
          Math.abs(spherical.theta - tgt.azimuth) < 0.015 &&
          Math.abs(spherical.radius - tgt.distance) < 0.03
        ) {
          cameraLerpRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      controlsRef.current = null;
      cameraRef.current = null;
      builtGroupRef.current = null;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      built.dispose();
      environment.dispose();
      normalMap.dispose();
      shadowTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      for (const side of ['front', 'back', 'left_sleeve', 'right_sleeve'] as const) {
        renderers[side].dispose();
      }
      sideRenderersRef.current = null;
      renderer.dispose();
    };
  }, [garment, size, lightingMood]);

  // Re-render print textures in-place when color, layers, or teamKit change without rebuilding geometry
  useEffect(() => {
    const renderers = sideRenderersRef.current;
    if (!renderers) return;
    for (const side of ['front', 'back', 'left_sleeve', 'right_sleeve'] as const) {
      renderers[side].render(
        color,
        layers.filter((l) => l.side === side),
        undefined,
        teamKit,
      );
    }
  }, [color, layers, teamKit]);

  const bgClass =
    lightingMood === 'gallery_daylight'
      ? 'bg-gradient-to-b from-[#EDEAE0] to-[#DAD5C8]'
      : lightingMood === 'warm_editorial'
        ? 'bg-gradient-to-b from-[#1A1410] to-[#0E0B09]'
        : 'bg-gradient-to-b from-[#11131C] to-[#090A0E]';

  if (webglError) {
    return (
      <div
        className={`aspect-[4/3] rounded-2xl border border-neutral-800 flex flex-col items-center justify-center p-6 text-center ${
          color === 'black' ? 'bg-neutral-900 text-amber-300' : 'bg-stone-100 text-neutral-900'
        }`}
      >
        <p className="text-xs opacity-75 mb-2">{fallbackLabel}</p>
        <p className="text-lg font-bold">{garment.toUpperCase()} · {size}</p>
      </div>
    );
  }

  const isPointOnDesign = (clientX: number, clientY: number): boolean => {
    const host = hostRef.current;
    const camera = cameraRef.current;
    const group = builtGroupRef.current;
    if (!host || !camera || !group) return false;

    const rect = host.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(group.children, true);
    const hit = hits[0];
    if (!hit || !hit.uv) return false;

    const hitSide = hit.object.userData?.printableSide as PrintSideId | undefined;
    if (!hitSide) return false;

    const sideLayers = latestLayersRef.current.filter((l) => l.side === hitSide);
    for (const layer of sideLayers) {
      const centerU = 0.5 + layer.x * 0.28;
      const centerV = 0.5 + layer.y * 0.28;
      const hitHalf = 0.18 * layer.scale + 0.09;
      if (
        Math.abs(hit.uv.x - centerU) <= hitHalf &&
        Math.abs(hit.uv.y - centerV) <= hitHalf
      ) {
        return true;
      }
    }
    return false;
  };

  return (
    <div
      ref={hostRef}
      onPointerDownCapture={(e: ReactPointerEvent<HTMLDivElement>) => {
        if (!onDesignTransform) return;
        const alreadyDraggingDesign = draggingDesignRef.current;
        const touchedDesign = alreadyDraggingDesign || isPointOnDesign(e.clientX, e.clientY);
        if (!touchedDesign) return;

        draggingDesignRef.current = true;
        setIsDraggingDesign(true);
        if (controlsRef.current) controlsRef.current.enabled = false;
        e.stopPropagation();

        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture failures on synthetic/browser events
        }
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointersRef.current.size >= 2) {
          const pts = Array.from(pointersRef.current.values());
          const p0 = pts[0];
          const p1 = pts[1];
          if (p0 && p1) {
            pinchAngleRef.current = Math.atan2(p1.y - p0.y, p1.x - p0.x);
            pinchDistRef.current = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          }
        }
      }}
      onPointerMove={(e: ReactPointerEvent<HTMLDivElement>) => {
        if (!draggingDesignRef.current || !onDesignTransform) return;
        const prev = pointersRef.current.get(e.pointerId);
        if (!prev) return;
        const next = { x: e.clientX, y: e.clientY };
        pointersRef.current.set(e.pointerId, next);

        const host = hostRef.current;
        const w = Math.max(200, host?.clientWidth ?? 400);
        const h = Math.max(200, host?.clientHeight ?? 300);

        if (pointersRef.current.size >= 2) {
          const pts = Array.from(pointersRef.current.values());
          const p0 = pts[0];
          const p1 = pts[1];
          let dRot = 0;
          let dScale = 0;
          if (p0 && p1) {
            const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
            const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
            if (pinchAngleRef.current !== null) {
              let diff = ((angle - pinchAngleRef.current) * 180) / Math.PI;
              if (diff > 180) diff -= 360;
              if (diff < -180) diff += 360;
              dRot = diff;
            }
            if (pinchDistRef.current !== null) {
              dScale = (dist - pinchDistRef.current) / Math.max(120, Math.min(w, h) * 0.55);
            }
            pinchAngleRef.current = angle;
            pinchDistRef.current = dist;
          }
          onDesignTransform({
            dx: ((next.x - prev.x) / w) * 1.1,
            dy: (-(next.y - prev.y) / h) * 1.1,
            dRotationDeg: dRot,
            dScale,
          });
        } else {
          onDesignTransform({
            dx: ((next.x - prev.x) / w) * 2.2,
            dy: (-(next.y - prev.y) / h) * 2.2,
            dRotationDeg: 0,
          });
        }
      }}
      onPointerUp={(e: ReactPointerEvent<HTMLDivElement>) => {
        pointersRef.current.delete(e.pointerId);
        if (pointersRef.current.size < 2) {
          pinchAngleRef.current = null;
          pinchDistRef.current = null;
        }
        if (pointersRef.current.size === 0 && draggingDesignRef.current) {
          draggingDesignRef.current = false;
          setIsDraggingDesign(false);
          if (controlsRef.current) controlsRef.current.enabled = true;
        }
      }}
      onPointerCancel={(e: ReactPointerEvent<HTMLDivElement>) => {
        pointersRef.current.delete(e.pointerId);
        if (pointersRef.current.size < 2) {
          pinchAngleRef.current = null;
          pinchDistRef.current = null;
        }
        if (pointersRef.current.size === 0 && draggingDesignRef.current) {
          draggingDesignRef.current = false;
          setIsDraggingDesign(false);
          if (controlsRef.current) controlsRef.current.enabled = true;
        }
      }}
      className={`aspect-[4/3] w-full rounded-2xl border border-neutral-800 overflow-hidden touch-none ${
        isDraggingDesign ? 'cursor-move ring-1 ring-amber-400/50' : 'cursor-grab active:cursor-grabbing'
      } ${bgClass}`}
    />
  );
}
