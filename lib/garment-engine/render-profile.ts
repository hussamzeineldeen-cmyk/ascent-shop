import type { MobileRenderProfile } from './types.ts';

export interface RenderProfileInput {
  viewportWidth: number;
  devicePixelRatio?: number;
  isTouchDevice?: boolean;
  isSoftwareWebGL?: boolean;
}

/**
 * Selects a bounded WebGL rendering profile (P8-14, P8-15) so low-end Android
 * and iPhone Safari stay responsive without exceeding GPU texture/memory limits.
 */
export function resolveRenderProfile(input: RenderProfileInput): MobileRenderProfile {
  if (input.isSoftwareWebGL) {
    return {
      tier: 'software_fallback',
      maxDpr: 1,
      textureSize: 512,
      shadowMapSize: 512,
      anisotropy: 1,
      enableShadows: false,
      enableClothShader: false,
    };
  }

  const isMobile = Boolean(input.isTouchDevice) || input.viewportWidth < 768;
  const rawDpr = input.devicePixelRatio ?? 1;

  if (isMobile) {
    return {
      tier: 'mobile',
      maxDpr: Math.min(1.5, Math.max(1, rawDpr)),
      textureSize: 512,
      shadowMapSize: 1024,
      anisotropy: 2,
      enableShadows: true,
      enableClothShader: true,
    };
  }

  return {
    tier: 'desktop',
    maxDpr: Math.min(2, Math.max(1, rawDpr)),
    textureSize: 1024,
    shadowMapSize: 2048,
    anisotropy: 4,
    enableShadows: true,
    enableClothShader: true,
  };
}
