import type { GarmentTypeId } from '@ascent/garment-engine';

const SVG_GARMENTS = new Set<GarmentTypeId>([
  'basketball_jersey',
  'snapback_cap',
  'lighter',
  'glass',
]);

export function getGarmentImageSrc(garmentId: GarmentTypeId): string {
  const ext = SVG_GARMENTS.has(garmentId) ? 'svg' : 'jpg';
  return `/images/garments/${garmentId}.${ext}`;
}
