import type { PrintFinish } from '../data/designs';
import type {
  BodyScanProportions,
  FaceLandmarks,
  GarmentColor,
  GarmentSize,
  GarmentType,
  RealGarmentAuditResult,
  RealGarmentFitPlacement,
  RealGarmentSpec,
  StudioConfig,
} from '../types/studio';

export interface ScanBody3DResponse {
  skinToneHex: string;
  hairToneHex: string;
  proportions: BodyScanProportions;
  faceLandmarks: FaceLandmarks;
}

export interface AiGeneratedPrintResponse {
  title: string;
  finish: PrintFinish;
  suggestedScale: number;
  suggestedRotation: number;
  styleNotes: string;
  svgMarkup: string;
  edition: GarmentColor;
}

export interface AiStylistLookResponse {
  headline: string;
  reply: string;
  recommendedLook: {
    garment: GarmentType;
    color: GarmentColor;
    size: GarmentSize;
    frontDesignId: string;
    backDesignId: string;
    frontScale: number;
    backScale: number;
  };
}

export async function scanBodyFor3D(
  imageDataUrl: string,
): Promise<ScanBody3DResponse> {
  const mimeMatch = imageDataUrl.match(/^data:([^;]+);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  const res = await fetch('/api/ai/scan-body', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: imageDataUrl,
      mimeType,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<ScanBody3DResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `3D body scan failed (${res.status})`);
  }
  if (!data.proportions || !data.faceLandmarks) {
    throw new Error('Incomplete 3D body scan data returned by server.');
  }
  return data as ScanBody3DResponse;
}

export async function analyzeFaceFor3DHead(
  imageDataUrl: string,
): Promise<FaceLandmarks> {
  const mimeMatch = imageDataUrl.match(/^data:([^;]+);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  const res = await fetch('/api/ai/analyze-face', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: imageDataUrl,
      mimeType,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<FaceLandmarks> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Face analysis failed (${res.status})`);
  }
  return {
    skinToneHex: data.skinToneHex || '#D8A47F',
    hairToneHex: data.hairToneHex || '#1C1A19',
    leftEye: data.leftEye ?? [0.39, 0.43],
    rightEye: data.rightEye ?? [0.61, 0.43],
    noseTip: data.noseTip ?? [0.5, 0.56],
    mouthCenter: data.mouthCenter ?? [0.5, 0.7],
    jawWidth: data.jawWidth ?? 1.0,
    noseDepth: data.noseDepth ?? 1.05,
    cheekProminence: data.cheekProminence ?? 1.0,
    browThickness: data.browThickness ?? 1.0,
    expression: data.expression || 'neutral',
  };
}

export async function generateAiPrint(params: {
  prompt: string;
  color: GarmentColor;
  garment: GarmentType;
  finish: PrintFinish;
}): Promise<AiGeneratedPrintResponse> {
  const res = await fetch('/api/ai/generate-print', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<AiGeneratedPrintResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `AI print generation failed (${res.status})`);
  }
  if (!data.svgMarkup || !data.title) {
    throw new Error('Incomplete AI graphic returned by server.');
  }
  return data as AiGeneratedPrintResponse;
}

export async function askAiStylist(params: {
  prompt: string;
  currentConfig: StudioConfig;
  availableDesigns: Array<{
    id: string;
    name: string;
    edition: GarmentColor;
    category: string;
  }>;
}): Promise<AiStylistLookResponse> {
  const res = await fetch('/api/ai/stylist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: params.prompt,
      currentConfig: {
        garment: params.currentConfig.garment,
        color: params.currentConfig.color,
        size: params.currentConfig.size,
      },
      availableDesigns: params.availableDesigns,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<AiStylistLookResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `AI stylist failed (${res.status})`);
  }
  if (!data.recommendedLook || !data.reply) {
    throw new Error('Incomplete AI styling response returned by server.');
  }
  return data as AiStylistLookResponse;
}

export async function inspectRealGarment(
  frontImageDataUrl: string,
  backImageDataUrl?: string | null,
): Promise<RealGarmentSpec> {
  const res = await fetch('/api/ai/real-garment/inspect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      frontImageBase64: frontImageDataUrl,
      backImageBase64: backImageDataUrl ?? null,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<RealGarmentSpec> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Garment inspection failed (${res.status})`);
  }
  if (!data.title || !Array.isArray(data.foregroundBox)) {
    throw new Error('Incomplete garment specification returned by server.');
  }
  return data as RealGarmentSpec;
}

export async function fitRealGarmentToModel(
  garmentImageDataUrl: string,
  modelImageDataUrl: string,
): Promise<RealGarmentFitPlacement> {
  const res = await fetch('/api/ai/real-garment/fit-model', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      garmentImageBase64: garmentImageDataUrl,
      modelImageBase64: modelImageDataUrl,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<RealGarmentFitPlacement> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Model pose analysis failed (${res.status})`);
  }
  return {
    compatible: Boolean(data.compatible),
    reason: data.reason || 'Pose analyzed.',
    chestCenter: data.chestCenter ?? [0.5, 0.56],
    shoulderWidthNorm: data.shoulderWidthNorm ?? 0.52,
    torsoHeightNorm: data.torsoHeightNorm ?? 0.52,
    tiltDeg: data.tiltDeg ?? 0,
    neckY: data.neckY ?? 0.3,
  };
}

export async function auditRealGarmentPreservation(params: {
  originalImageDataUrl: string;
  candidateImageDataUrl: string;
  mode: 'product' | 'model';
}): Promise<RealGarmentAuditResult> {
  const res = await fetch('/api/ai/real-garment/audit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      originalImageBase64: params.originalImageDataUrl,
      candidateImageBase64: params.candidateImageDataUrl,
      mode: params.mode,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<RealGarmentAuditResult> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Preservation verification failed (${res.status})`);
  }
  return {
    preserved: Boolean(data.preserved),
    overallScore: data.overallScore ?? 0,
    shapeFit: data.shapeFit ?? 0,
    fabricTexture: data.fabricTexture ?? 0,
    structuralDetails: data.structuralDetails ?? 0,
    colorMatch: data.colorMatch ?? 0,
    graphicsAndLogos: data.graphicsAndLogos ?? 0,
    summary: data.summary || 'Verification completed.',
    driftReasons: Array.isArray(data.driftReasons) ? data.driftReasons : [],
  };
}
