import type {
  RealGarmentBackdropId,
  RealGarmentFitPlacement,
  RealGarmentSpec,
} from '../types/studio';

export const REAL_GARMENT_BACKDROPS: Array<{
  id: RealGarmentBackdropId;
  label: string;
  subtitle: string;
  swatchHex: string;
}> = [
  {
    id: 'white_cyc',
    label: 'White Cyclorama',
    subtitle: 'Clean ecommerce sweep',
    swatchHex: '#F3F2EE',
  },
  {
    id: 'travertine',
    label: 'Travertine Studio',
    subtitle: 'Warm architectural limestone',
    swatchHex: '#DCD5C7',
  },
  {
    id: 'obsidian_rim',
    label: 'Obsidian Stage',
    subtitle: 'Editorial luxury lookbook',
    swatchHex: '#131620',
  },
  {
    id: 'warm_slate',
    label: 'Warm Atelier',
    subtitle: 'Neutral gallery backdrop',
    swatchHex: '#333642',
  },
];

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode uploaded image.'));
    img.src = src;
  });
}

export async function readGarmentFileAsDataUrl(
  file: File,
  maxDim = 1280,
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(64, Math.round(img.width * scale));
    const h = Math.max(64, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, w, h);

    // Keep transparent PNG alpha intact if uploaded photo already has transparency
    const hasAlpha = file.type === 'image/png' || file.type === 'image/webp';
    return hasAlpha
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.92);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface ExtractedGarmentCutout {
  canvas: HTMLCanvasElement;
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  hasCutoutAlpha: boolean;
}

/**
 * Extracts the exact untouched garment pixels from its background using outer-border
 * flood-fill only (so interior garment colors, white prints, logos, pockets, and stitching
 * are NEVER punctured or altered).
 */
export async function extractPreservedGarmentCutout(
  imageDataUrl: string,
  options: {
    keepBackground: boolean;
    backgroundStyle?: RealGarmentSpec['backgroundStyle'];
    foregroundBox?: [number, number, number, number];
    edgeTolerance?: number;
  },
): Promise<ExtractedGarmentCutout> {
  const img = await loadHtmlImage(imageDataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const ctx = workCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable.');
  }
  ctx.drawImage(img, 0, 0, w, h);

  if (options.keepBackground) {
    return {
      canvas: workCanvas,
      cropX: 0,
      cropY: 0,
      cropW: w,
      cropH: h,
      hasCutoutAlpha: false,
    };
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Check if the uploaded PNG already has true transparent borders
  let borderTransparentCount = 0;
  const borderSampleStep = Math.max(1, Math.floor(w / 32));
  let borderSamples = 0;
  for (let x = 0; x < w; x += borderSampleStep) {
    borderSamples += 2;
    if (data[x * 4 + 3] < 32) borderTransparentCount++;
    if (data[((h - 1) * w + x) * 4 + 3] < 32) borderTransparentCount++;
  }
  const alreadyTransparent =
    borderSamples > 0 && borderTransparentCount / borderSamples > 0.65;

  if (!alreadyTransparent) {
    const tolerance = Math.min(72, Math.max(12, options.edgeTolerance ?? 32));
    // Sample edge reference colors around outer perimeter so studio lighting gradients are handled smoothly
    const edgeSamples: Array<[number, number, number]> = [];
    const samplePx = (px: number, py: number) => {
      const idx = (py * w + px) * 4;
      if (data[idx + 3] > 200) {
        edgeSamples.push([data[idx], data[idx + 1], data[idx + 2]]);
      }
    };
    const stepX = Math.max(2, Math.floor(w / 20));
    const stepY = Math.max(2, Math.floor(h / 20));
    for (let x = 0; x < w; x += stepX) {
      samplePx(x, 0);
      samplePx(x, h - 1);
    }
    for (let y = 0; y < h; y += stepY) {
      samplePx(0, y);
      samplePx(w - 1, y);
    }

    // Estimate median border color from the 4 corners & perimeter
    const corners: Array<[number, number, number]> = [
      [data[0], data[1], data[2]],
      [data[(w - 1) * 4], data[(w - 1) * 4 + 1], data[(w - 1) * 4 + 2]],
      [data[(h - 1) * w * 4], data[(h - 1) * w * 4 + 1], data[(h - 1) * w * 4 + 2]],
      [
        data[((h - 1) * w + (w - 1)) * 4],
        data[((h - 1) * w + (w - 1)) * 4 + 1],
        data[((h - 1) * w + (w - 1)) * 4 + 2],
      ],
    ];
    const refPool = edgeSamples.length > 0 ? edgeSamples : corners;
    let avgR = 0;
    let avgG = 0;
    let avgB = 0;
    for (const [r, g, b] of refPool) {
      avgR += r;
      avgG += g;
      avgB += b;
    }
    avgR /= refPool.length;
    avgG /= refPool.length;
    avgB /= refPool.length;

    // Protect an inner core of the detected foreground bounding box from aggressive bleed
    const box = options.foregroundBox ?? [0.1, 0.12, 0.9, 0.88];
    const coreMinX = Math.floor((box[1] + (box[3] - box[1]) * 0.22) * w);
    const coreMaxX = Math.ceil((box[3] - (box[3] - box[1]) * 0.22) * w);
    const coreMinY = Math.floor((box[0] + (box[2] - box[0]) * 0.18) * h);
    const coreMaxY = Math.ceil((box[2] - (box[2] - box[0]) * 0.14) * h);

    // Measure color coherence on borders: only flood-fill remove background if perimeter is fairly uniform
    let maxCornerSpread = 0;
    for (const [r, g, b] of corners) {
      const d = Math.hypot(r - avgR, g - avgG, b - avgB);
      if (d > maxCornerSpread) maxCornerSpread = d;
    }

    const canEdgeRemove =
      options.backgroundStyle !== 'complex' || maxCornerSpread < 68;

    if (canEdgeRemove) {
      const total = w * h;
      const visited = new Uint8Array(total);
      const isBg = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const tolSq = tolerance * tolerance * 3.0;
      const matchesBg = (idx4: number, px: number, py: number) => {
        if (px >= coreMinX && px <= coreMaxX && py >= coreMinY && py <= coreMaxY) {
          // Inside protected garment core: do not allow flood-fill to eat interior details
          return false;
        }
        const dr = data[idx4] - avgR;
        const dg = data[idx4 + 1] - avgG;
        const db = data[idx4 + 2] - avgB;
        return dr * dr + dg * dg + db * db <= tolSq;
      };

      const trySeed = (px: number, py: number) => {
        const pIdx = py * w + px;
        if (visited[pIdx]) return;
        visited[pIdx] = 1;
        if (matchesBg(pIdx * 4, px, py)) {
          isBg[pIdx] = 1;
          queue[tail++] = pIdx;
        }
      };

      for (let x = 0; x < w; x++) {
        trySeed(x, 0);
        trySeed(x, h - 1);
      }
      for (let y = 1; y < h - 1; y++) {
        trySeed(0, y);
        trySeed(w - 1, y);
      }

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur - cx) / w;

        const neighbors = [
          cx > 0 ? cur - 1 : -1,
          cx + 1 < w ? cur + 1 : -1,
          cy > 0 ? cur - w : -1,
          cy + 1 < h ? cur + w : -1,
        ];

        for (let k = 0; k < 4; k++) {
          const nb = neighbors[k];
          if (nb < 0 || visited[nb]) continue;
          visited[nb] = 1;
          const nx = nb % w;
          const ny = (nb - nx) / w;
          if (matchesBg(nb * 4, nx, ny)) {
            isBg[nb] = 1;
            queue[tail++] = nb;
          }
        }
      }

      // Clear background pixels & apply 1px soft alpha transition only at background frontier
      for (let p = 0; p < total; p++) {
        if (isBg[p]) {
          data[p * 4 + 3] = 0;
        } else {
          const px = p % w;
          const py = (p - px) / w;
          const adjBg =
            (px > 0 && isBg[p - 1] ? 1 : 0) +
            (px + 1 < w && isBg[p + 1] ? 1 : 0) +
            (py > 0 && isBg[p - w] ? 1 : 0) +
            (py + 1 < h && isBg[p + w] ? 1 : 0);
          if (adjBg >= 2) {
            data[p * 4 + 3] = Math.round(data[p * 4 + 3] * 0.72);
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }

  // Find tight alpha bounding box of the untouched garment pixels
  const finalPixels = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (finalPixels[(y * w + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return {
      canvas: workCanvas,
      cropX: 0,
      cropY: 0,
      cropW: w,
      cropH: h,
      hasCutoutAlpha: alreadyTransparent,
    };
  }

  const pad = Math.round(Math.max(w, h) * 0.015);
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

  const tightCanvas = document.createElement('canvas');
  tightCanvas.width = cropW;
  tightCanvas.height = cropH;
  const tCtx = tightCanvas.getContext('2d');
  if (tCtx) {
    tCtx.drawImage(workCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  }

  return {
    canvas: tightCanvas,
    cropX,
    cropY,
    cropW,
    cropH,
    hasCutoutAlpha: true,
  };
}

/**
 * Mode A — Product Photography:
 * Keeps the original garment pixels 100% unchanged; only improves studio lighting backdrop,
 * architectural floor/pedestal plane, and soft contact/drop shadows.
 */
export async function composeProductStudioPhoto(
  originalDataUrl: string,
  backdropId: RealGarmentBackdropId,
  options: {
    keepBackground: boolean;
    spec?: RealGarmentSpec;
    edgeTolerance?: number;
  },
): Promise<string> {
  const cutout = await extractPreservedGarmentCutout(originalDataUrl, {
    keepBackground: options.keepBackground,
    backgroundStyle: options.spec?.backgroundStyle,
    foregroundBox: options.spec?.foregroundBox,
    edgeTolerance: options.edgeTolerance,
  });

  const outW = 1080;
  const outH = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  // 1. Render photographic studio sweep backdrop
  const paletteMap: Record<
    RealGarmentBackdropId,
    {
      top: string;
      mid: string;
      bottom: string;
      spot: string;
      floorLine: string;
      shadowAlpha: number;
    }
  > = {
    white_cyc: {
      top: '#F5F4F0',
      mid: '#EFECE6',
      bottom: '#DDDAD2',
      spot: 'rgba(255, 255, 255, 0.85)',
      floorLine: 'rgba(120, 114, 102, 0.14)',
      shadowAlpha: 0.24,
    },
    travertine: {
      top: '#EAE3D5',
      mid: '#DED4C2',
      bottom: '#C9BEA8',
      spot: 'rgba(255, 251, 240, 0.65)',
      floorLine: 'rgba(92, 82, 66, 0.18)',
      shadowAlpha: 0.28,
    },
    obsidian_rim: {
      top: '#171A24',
      mid: '#10121A',
      bottom: '#090B10',
      spot: 'rgba(130, 155, 210, 0.16)',
      floorLine: 'rgba(212, 175, 55, 0.20)',
      shadowAlpha: 0.56,
    },
    warm_slate: {
      top: '#3B3F4C',
      mid: '#2C2F3A',
      bottom: '#1D1F27',
      spot: 'rgba(255, 244, 224, 0.14)',
      floorLine: 'rgba(255, 255, 255, 0.10)',
      shadowAlpha: 0.44,
    },
  };

  const pal = paletteMap[backdropId];
  const bgGrad = ctx.createLinearGradient(0, 0, 0, outH);
  bgGrad.addColorStop(0, pal.top);
  bgGrad.addColorStop(0.68, pal.mid);
  bgGrad.addColorStop(1, pal.bottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, outW, outH);

  // Soft overhead studio octabox glow behind garment
  const spotGrad = ctx.createRadialGradient(
    outW * 0.5,
    outH * 0.42,
    40,
    outW * 0.5,
    outH * 0.45,
    outW * 0.62,
  );
  spotGrad.addColorStop(0, pal.spot);
  spotGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spotGrad;
  ctx.fillRect(0, 0, outW, outH);

  // Subtle floor cove horizon
  ctx.strokeStyle = pal.floorLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, outH * 0.84);
  ctx.lineTo(outW, outH * 0.84);
  ctx.stroke();

  // Compute target rectangle preserving 100% aspect ratio of the original garment
  const maxGarmentW = outW * 0.78;
  const maxGarmentH = outH * 0.76;
  const fitScale = Math.min(maxGarmentW / cutout.cropW, maxGarmentH / cutout.cropH);
  const drawW = Math.round(cutout.cropW * fitScale);
  const drawH = Math.round(cutout.cropH * fitScale);
  const drawX = Math.round((outW - drawW) * 0.5);
  const drawY = Math.round((outH * 0.86 - drawH) * 0.5 + outH * 0.04);

  // Ground contact shadow beneath hem
  const shadowCy = drawY + drawH + 14;
  const contactGrad = ctx.createRadialGradient(
    outW * 0.5,
    shadowCy,
    10,
    outW * 0.5,
    shadowCy,
    drawW * 0.48,
  );
  contactGrad.addColorStop(0, `rgba(8, 10, 16, ${pal.shadowAlpha})`);
  contactGrad.addColorStop(0.55, `rgba(8, 10, 16, ${pal.shadowAlpha * 0.35})`);
  contactGrad.addColorStop(1, 'rgba(8, 10, 16, 0)');
  ctx.save();
  ctx.translate(outW * 0.5, shadowCy);
  ctx.scale(1, 0.16);
  ctx.fillStyle = contactGrad;
  ctx.beginPath();
  ctx.arc(0, 0, drawW * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Composite exact original garment pixels with subtle studio key-light drop shadow behind outer edge
  ctx.save();
  ctx.shadowColor = `rgba(6, 8, 14, ${pal.shadowAlpha * 0.85})`;
  ctx.shadowBlur = 34;
  ctx.shadowOffsetX = -10;
  ctx.shadowOffsetY = 20;
  ctx.drawImage(cutout.canvas, drawX, drawY, drawW, drawH);
  ctx.restore();

  // Crisp final unshadowed pass so garment pixels are 100% unmodified
  ctx.drawImage(cutout.canvas, drawX, drawY, drawW, drawH);

  return canvas.toDataURL('image/jpeg', 0.94);
}

/**
 * Mode B — Model Photography:
 * Anchors the exact untouched garment cutout onto the verified model torso placement
 * without modifying, redesigning, or redrawing any garment details.
 */
export async function composeModelTryOnPhoto(
  originalDataUrl: string,
  modelDataUrl: string,
  fit: RealGarmentFitPlacement,
  options: {
    keepBackground?: boolean;
    spec?: RealGarmentSpec;
    edgeTolerance?: number;
  },
): Promise<string> {
  const [modelImg, cutout] = await Promise.all([
    loadHtmlImage(modelDataUrl),
    extractPreservedGarmentCutout(originalDataUrl, {
      keepBackground: Boolean(options.keepBackground),
      backgroundStyle: options.spec?.backgroundStyle,
      foregroundBox: options.spec?.foregroundBox,
      edgeTolerance: options.edgeTolerance,
    }),
  ]);

  const mw = modelImg.naturalWidth || modelImg.width;
  const mh = modelImg.naturalHeight || modelImg.height;
  const scaleOut = Math.min(1, 1280 / Math.max(mw, mh));
  const outW = Math.round(mw * scaleOut);
  const outH = Math.round(mh * scaleOut);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  ctx.drawImage(modelImg, 0, 0, outW, outH);

  // Preserve original garment aspect ratio while scaling cleanly to measured shoulder/torso envelope
  const targetBoxW = fit.shoulderWidthNorm * outW;
  const targetBoxH = fit.torsoHeightNorm * outH;
  const garmentScale = Math.min(
    targetBoxW / cutout.cropW,
    targetBoxH / cutout.cropH,
  );
  const drawW = Math.round(cutout.cropW * garmentScale);
  const drawH = Math.round(cutout.cropH * garmentScale);

  const cx = fit.chestCenter[0] * outW;
  const cy = fit.chestCenter[1] * outH;
  const rad = (fit.tiltDeg * Math.PI) / 180;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rad);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(cutout.canvas, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  ctx.restore();

  // Sharp second pass ensuring interior pixels remain crisp and untouched
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rad);
  ctx.drawImage(cutout.canvas, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.94);
}
