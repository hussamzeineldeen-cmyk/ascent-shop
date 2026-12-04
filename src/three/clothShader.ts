import * as THREE from 'three';

export interface ClothSwayUniforms {
  uTime: { value: number };
  uClothSway: { value: number };
  uClothPitch: { value: number };
  uClothShake: { value: number };
  uClothFlex: { value: number };
  uWindStrength: { value: number };
  uWindPhase: { value: number };
  uFabricStiffness: { value: number };
  uStridePhase: { value: number };
  uFuzzStrength: { value: number };
  uFuzzColor: { value: THREE.Color };
  uGarmentOffset: { value: THREE.Vector3 };
  uGarmentScale: { value: THREE.Vector3 };
}

export function createClothSwayUniforms(): ClothSwayUniforms {
  return {
    uTime: { value: 0 },
    uClothSway: { value: 0 },
    uClothPitch: { value: 0 },
    uClothShake: { value: 0 },
    uClothFlex: { value: 1.0 },
    uWindStrength: { value: 0.42 },
    uWindPhase: { value: 0 },
    uFabricStiffness: { value: 0.4 },
    uStridePhase: { value: 0 },
    uFuzzStrength: { value: 0.55 },
    uFuzzColor: { value: new THREE.Color('#D8DAE2') },
    uGarmentOffset: { value: new THREE.Vector3(0, 0, 0) },
    uGarmentScale: { value: new THREE.Vector3(1, 1, 1) },
  };
}

/**
 * Injects dynamic GPU vertex-shader cloth inertia, sleeve flutter, directional wind gusts,
 * material-weight fold calibration, walking stride ripples, crease micro-AO, and grazing
 * textile micro-fuzz rim scattering so dramatic studio softboxes sculpt every fiber at 90+ FPS.
 */
export function attachClothSwayShader(
  material: THREE.Material,
  uniforms: ClothSwayUniforms,
): void {
  material.customProgramCacheKey = () => 'ascent-cloth-realism-v7';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uClothSway = uniforms.uClothSway;
    shader.uniforms.uClothPitch = uniforms.uClothPitch;
    shader.uniforms.uClothShake = uniforms.uClothShake;
    shader.uniforms.uClothFlex = uniforms.uClothFlex;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uWindPhase = uniforms.uWindPhase;
    shader.uniforms.uFabricStiffness = uniforms.uFabricStiffness;
    shader.uniforms.uStridePhase = uniforms.uStridePhase;
    shader.uniforms.uFuzzStrength = uniforms.uFuzzStrength;
    shader.uniforms.uFuzzColor = uniforms.uFuzzColor;
    shader.uniforms.uGarmentOffset = uniforms.uGarmentOffset;
    shader.uniforms.uGarmentScale = uniforms.uGarmentScale;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
uniform float uTime;
uniform float uClothSway;
uniform float uClothPitch;
uniform float uClothShake;
uniform float uClothFlex;
uniform float uWindStrength;
uniform float uWindPhase;
uniform float uFabricStiffness;
uniform float uStridePhase;
uniform vec3 uGarmentOffset;
uniform vec3 uGarmentScale;
varying float vClothFoldAO;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
vec3 clothNormWorld = ((modelMatrix * vec4(position, 1.0)).xyz - uGarmentOffset) / max(abs(uGarmentScale), vec3(0.25));
float nHemW = smoothstep(0.56, -0.96, clothNormWorld.y) * uClothFlex;
float nSleeveW = smoothstep(0.36, 0.90, abs(clothNormWorld.x)) * uClothFlex;
float nFlex = max(nHemW, nSleeveW * 0.88);
float nStiff = clamp(uFabricStiffness, 0.0, 1.0);
float nStiffDamp = mix(1.12, 0.62, nStiff);
float nFoldFreq = mix(4.6, 6.6, nStiff);
float nMotion = abs(uClothSway) + abs(uClothPitch) * 0.8 + abs(uClothShake) + abs(uStridePhase) * 0.55;
float wavePhase = clothNormWorld.y * nFoldFreq + clothNormWorld.x * 4.4 - uTime * 2.5 - uWindPhase * 0.65;
float dFoldX = cos(wavePhase) * 4.4;
float dFoldY = cos(wavePhase) * nFoldFreq;
float strideSlope = cos(clothNormWorld.y * 4.2 + clothNormWorld.x * 3.6) * uStridePhase * 3.8;
float windSlope = cos(clothNormWorld.x * 3.8 + clothNormWorld.y * 2.6 - uWindPhase) * 3.4 * uWindStrength * nStiffDamp;
float nAmp = (0.017 * (0.30 + nMotion * 8.5 + uWindStrength * 1.45) + abs(uClothShake) * 0.052) * nFlex * nStiffDamp;
objectNormal = normalize(objectNormal + vec3(-(dFoldX * nAmp + (windSlope + strideSlope) * 0.026 * nFlex) * 0.46, -dFoldY * nAmp * 0.25, 0.0));`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vec3 clothWorldPos = ((modelMatrix * vec4(transformed, 1.0)).xyz - uGarmentOffset) / max(abs(uGarmentScale), vec3(0.25));
// Pin collar/shoulder yoke cleanly while releasing torso drape, lower hem & sleeves
float hemWeight = smoothstep(0.56, -0.96, clothWorldPos.y) * uClothFlex;
float sleeveSpan = smoothstep(0.36, 0.90, abs(clothWorldPos.x)) * uClothFlex;
float flexMask = max(hemWeight, sleeveSpan * 0.88);

float stiff = clamp(uFabricStiffness, 0.0, 1.0);
float stiffDamp = mix(1.12, 0.60, stiff);
float foldFreq = mix(4.6, 6.6, stiff);

float foldWave = sin(clothWorldPos.y * foldFreq + clothWorldPos.x * 4.4 - uTime * 2.5);
float flutterWave = cos(clothWorldPos.y * 9.2 - abs(clothWorldPos.x) * 7.0 - uTime * 11.2);
float shakeRipple = sin(clothWorldPos.y * 7.2 + clothWorldPos.x * 5.4 + uTime * 14.0);
float breezeMain = sin(clothWorldPos.x * 3.8 + clothWorldPos.y * 2.6 - uWindPhase);
float breezeFlutter = sin(clothWorldPos.x * 8.4 - clothWorldPos.y * 5.1 - uWindPhase * 1.85);
float strideDrape = sin(clothWorldPos.y * 4.2 + clothWorldPos.x * 3.6) * uStridePhase;
float motionMag = abs(uClothSway) + abs(uClothPitch) * 0.8 + abs(uClothShake) + abs(uStridePhase) * 0.55;

float foldTrough = clamp(0.5 - 0.5 * foldWave, 0.0, 1.0);
float gravityCrease = clamp(0.5 - 0.5 * sin(clothWorldPos.x * 7.8 + clothWorldPos.y * 2.4), 0.0, 1.0);
float foldAoDepth = (foldTrough * 0.085 + gravityCrease * 0.045) * (0.45 + 0.55 * flexMask) * (1.0 - stiff * 0.35);
vClothFoldAO = clamp(1.0 - foldAoDepth, 0.84, 1.0);

transformed.x += ((uClothSway * 0.24 * flexMask)
  + (foldWave * 0.008 * flexMask * (0.35 + motionMag * 6.5))
  + (breezeMain * 0.016 * uWindStrength * flexMask)
  + (shakeRipple * uClothShake * 0.055 * flexMask)) * stiffDamp
  + (strideDrape * 0.012 * flexMask);

transformed.z += ((uClothPitch * 0.20 * flexMask)
  + (foldWave * 0.016 * flexMask * (0.28 + motionMag * 8.5))
  + ((breezeMain * 0.024 + breezeFlutter * 0.008) * uWindStrength * flexMask)
  + (flutterWave * (abs(uClothSway) * 0.042 + abs(uClothShake) * 0.068) * (0.35 + sleeveSpan * 0.9))) * stiffDamp
  + (strideDrape * 0.022 * flexMask);

transformed.y += ((abs(uClothSway) * 0.022 + abs(uClothShake) * 0.026 + uWindStrength * 0.014)
  * (0.5 + 0.5 * sin(clothWorldPos.x * 4.2 + uTime * 3.0))
  + abs(uStridePhase) * 0.01)
  * flexMask * stiffDamp;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform float uFuzzStrength;
uniform vec3 uFuzzColor;
varying float vClothFoldAO;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
diffuseColor.rgb *= vClothFoldAO;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
float clothNdotV = clamp(dot(normalize(geometryNormal), normalize(geometryViewDir)), 0.0, 1.0);
float clothFuzzRim = pow(1.0 - clothNdotV, 3.4) * clamp(uFuzzStrength, 0.0, 1.25);
reflectedLight.indirectDiffuse += uFuzzColor * clothFuzzRim * 0.22;`,
    );
  };
}

/**
 * Single-pass dermal subsurface wrap-scattering shader for lifelike human skin
 * under studio softboxes (eliminates plastic CG look with zero extra render passes).
 */
export function attachSkinSubsurfaceShader(material: THREE.Material): void {
  material.customProgramCacheKey = () => 'ascent-skin-sss-v2';
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
float skinNdotV = clamp(dot(normalize(geometryNormal), normalize(geometryViewDir)), 0.0, 1.0);
float sssRim = pow(1.0 - skinNdotV, 2.55);
float sssMid = smoothstep(0.14, 0.76, 1.0 - skinNdotV);
vec3 sssHemoglobin = vec3(0.92, 0.44, 0.30) * diffuseColor.rgb;
reflectedLight.directDiffuse += sssHemoglobin * sssMid * 0.16;
reflectedLight.indirectDiffuse += mix(diffuseColor.rgb, vec3(0.96, 0.56, 0.42), 0.55) * sssRim * 0.14;`,
    );
  };
}
