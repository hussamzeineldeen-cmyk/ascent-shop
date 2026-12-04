import type { GarmentColor, GarmentType } from '../types/studio';

export const PHOTO_MOCKUP_GRID_URL =
  '/assets/aistudio/Minimal_Apparel_Mockup_Grid_4a0521fb.png';
export const PHOTO_SLEEVE_REF_URL =
  '/assets/aistudio/Image_November_23__2026_-_6_17PM_84fc92f8';
export const PHOTO_CHEST_REF_URL =
  '/assets/aistudio/Image_November_23__2026_-_6_18PM_3eb602e9';

export type PhotoMockupGarment = 'tshirt' | 'hoodie';

const ROW_INDEX_BY_GARMENT: Record<PhotoMockupGarment, number> = {
  tshirt: 0,
  hoodie: 2,
};

let gridImage: HTMLImageElement | null = null;
let gridLoaded = false;
let gridFailed = false;

const sliceCache = new Map<string, string>();
const readyListeners = new Set<() => void>();

export function hasPhotoClothMockup(
  garment: GarmentType,
): garment is PhotoMockupGarment {
  return garment === 'tshirt' || garment === 'hoodie';
}

export function subscribePhotoMockupsReady(cb: () => void): () => void {
  readyListeners.add(cb);
  return () => {
    readyListeners.delete(cb);
  };
}

function ensureMockupGridLoaded(): void {
  if (typeof window === 'undefined' || gridImage || gridFailed) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    gridLoaded = true;
    sliceCache.clear();
    readyListeners.forEach((cb) => cb());
  };
  img.onerror = () => {
    gridFailed = true;
  };
  img.src = PHOTO_MOCKUP_GRID_URL;
  gridImage = img;
}

if (typeof window !== 'undefined') {
  ensureMockupGridLoaded();
}

/**
 * Slices the user's 3x4 studio apparel mockup sheet into an individual square garment card
 * for Hoodie, T-Shirt, or Shirt in Black or White (front or back view).
 */
export function getClothMockupSliceUrl(
  garment: PhotoMockupGarment,
  color: GarmentColor,
  side: 'front' | 'back' = 'front',
  size = 240,
): string | null {
  if (typeof document === 'undefined') return null;
  ensureMockupGridLoaded();
  if (!gridLoaded || !gridImage || gridImage.naturalWidth === 0) {
    return null;
  }

  const key = `${garment}-${color}-${side}-${size}`;
  const cached = sliceCache.get(key);
  if (cached) return cached;

  const row = ROW_INDEX_BY_GARMENT[garment];
  const col = (color === 'black' ? 0 : 2) + (side === 'back' ? 1 : 0);

  const imgW = gridImage.naturalWidth;
  const imgH = gridImage.naturalHeight;
  const cellW = imgW / 4;
  const cellH = imgH / 3;

  // Small inset avoids cross-column sleeve artifacts while preserving full drop shoulders
  const padX = cellW * 0.012;
  const padY = cellH * 0.018;
  const sx = col * cellW + padX;
  const sy = row * cellH + padY;
  const sw = cellW - padX * 2;
  const sh = cellH - padY * 2;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Studio neutral slate ground matches the backdrop behind every garment cell
  ctx.fillStyle = color === 'black' ? '#5F6166' : '#585A5F';
  ctx.fillRect(0, 0, size, size);

  const aspect = sw / sh;
  let dw = size;
  let dh = size;
  if (aspect > 1) {
    dh = size / aspect;
  } else {
    dw = size * aspect;
  }
  const dx = (size - dw) * 0.5;
  const dy = (size - dh) * 0.5;
  ctx.drawImage(gridImage, sx, sy, sw, sh, dx, dy, dw, dh);

  const url = canvas.toDataURL('image/png');
  sliceCache.set(key, url);
  return url;
}
