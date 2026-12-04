import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  calculateGarmentCustomizationPrice,
  validateAndRecomputeCartOrder,
} from './src/lib/pricing';
import type { GarmentColor, GarmentSize, GarmentType, PlacedDesign } from './src/types/studio';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const PRICING_SIGNING_KEY =
  process.env.PRICING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY is not configured. Add your API key in Settings > Secrets.'),
      { statusCode: 500 },
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /429|503|UNAVAILABLE|RESOURCE_EXHAUSTED|timeout/i.test(msg);
      if (!isTransient || attempt === maxAttempts) break;
      await new Promise((r) => setTimeout(r, 700 * attempt));
    }
  }
  throw lastErr;
}

function sanitizeSvgMarkup(raw: string): string {
  const trimmed = raw.trim();
  const svgStart = trimmed.indexOf('<svg');
  const svgEnd = trimmed.lastIndexOf('</svg>');
  if (svgStart === -1 || svgEnd === -1) {
    throw new Error('AI did not return a valid SVG graphic.');
  }

  let svg = trimmed.slice(svgStart, svgEnd + 6);
  // Strip potentially unsafe elements or event attributes
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed|link|meta)[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/(href|xlink:href)\s*=\s*["']https?:\/\/[^"']*["']/gi, '');

  if (!/viewBox\s*=/i.test(svg)) {
    svg = svg.replace('<svg', '<svg viewBox="0 0 512 512"');
  }
  if (!/xmlns\s*=/i.test(svg)) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

function extractErrorDetails(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object' && 'statusCode' in err) {
    const code = Number((err as { statusCode?: number }).statusCode) || 500;
    const msg = err instanceof Error ? err.message : 'AI service error.';
    return { status: code, message: msg };
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (/PERMISSION_DENIED|403/i.test(msg)) {
    return {
      status: 403,
      message: 'Gemini API permission denied. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/API_KEY_INVALID|400/i.test(msg) && /key/i.test(msg)) {
    return {
      status: 400,
      message: 'Gemini API key is invalid. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return {
      status: 429,
      message: 'Gemini rate limit reached. Please wait a moment and try again.',
    };
  }
  return { status: 500, message: msg || 'Failed to generate AI response.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '14mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, model: 'gemini-4-hydrogen' });
  });

  // Server-authoritative live clothing customization price calculation
  app.post('/api/pricing/calculate', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        garment?: GarmentType;
        color?: GarmentColor;
        size?: GarmentSize;
        layers?: PlacedDesign[];
        lighterColorHex?: string;
      };
      const breakdown = calculateGarmentCustomizationPrice({
        garment: body.garment ?? 'tshirt',
        color: body.color,
        size: body.size,
        layers: Array.isArray(body.layers) ? body.layers : [],
        lighterColorHex: body.lighterColorHex,
      });
      res.json({ ok: true, breakdown });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to calculate customization price.',
      });
    }
  });

  // Server-authoritative checkout validation & HMAC pricing signature (ignores any client-manipulated prices)
  app.post('/api/orders/validate-checkout', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        items?: Array<{
          id?: string;
          quantity?: number;
          config?: {
            garment?: GarmentType;
            color?: GarmentColor;
            size?: GarmentSize;
            layers?: PlacedDesign[];
            lighterColorHex?: string;
          };
          garment?: GarmentType;
          color?: GarmentColor;
          size?: GarmentSize;
          layers?: PlacedDesign[];
          lighterColorHex?: string;
        }>;
      };

      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Cart is empty. Add at least one product before checkout.' });
        return;
      }

      const validated = validateAndRecomputeCartOrder(rawItems);
      if (validated.items.length === 0 || validated.totalAmount <= 0) {
        res.status(400).json({ error: 'No valid products found in checkout payload.' });
        return;
      }

      const canonicalPayload = JSON.stringify({
        itemsCount: validated.itemsCount,
        basePriceTotal: validated.basePriceTotal,
        designsTotal: validated.designsTotal,
        namesTotal: validated.namesTotal,
        totalAmount: validated.totalAmount,
        items: validated.items.map((it) => ({
          id: it.id,
          garment: it.garment,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        })),
      });

      const verificationSignature = crypto
        .createHmac('sha256', PRICING_SIGNING_KEY)
        .update(canonicalPayload)
        .digest('hex')
        .slice(0, 32);

      res.json({
        ok: true,
        ...validated,
        verificationSignature,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Server checkout validation failed.',
      });
    }
  });

  // 0. AI 3D Face Landmark & Skin-Tone Analyzer for Sculpted 3D Head Projection
  app.post('/api/ai/analyze-face', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Face photo data is required.' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      const cleanMime =
        typeof mimeType === 'string' && mimeType.startsWith('image/')
          ? mimeType
          : 'image/jpeg';

      const ai = createGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: cleanBase64,
                },
              },
              {
                text: 'Analyze the human face in this image for 3D sculpted mannequin head mapping. Estimate normalized [x, y] coordinates (0..1 from top-left) for leftEye, rightEye, noseTip, mouthCenter, plus natural skinToneHex, hairToneHex, and 3D sculptural proportions (jawWidth 0.8..1.2, noseDepth 0.8..1.35, cheekProminence 0.8..1.25).',
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                skinToneHex: { type: Type.STRING },
                hairToneHex: { type: Type.STRING },
                leftEye: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                rightEye: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                noseTip: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                mouthCenter: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                jawWidth: { type: Type.NUMBER },
                noseDepth: { type: Type.NUMBER },
                cheekProminence: { type: Type.NUMBER },
                browThickness: { type: Type.NUMBER },
                expression: { type: Type.STRING },
              },
              required: [
                'skinToneHex',
                'hairToneHex',
                'leftEye',
                'rightEye',
                'noseTip',
                'mouthCenter',
                'jawWidth',
                'noseDepth',
                'cheekProminence',
              ],
            },
          },
        }),
      );

      const rawJson = (response.text ?? '').trim();
      const parsed = JSON.parse(rawJson || '{}') as Record<string, unknown>;
      const clampPt = (val: unknown, def: [number, number]): [number, number] => {
        if (!Array.isArray(val) || val.length < 2) return def;
        const x = Math.min(0.85, Math.max(0.15, Number(val[0]) || def[0]));
        const y = Math.min(0.88, Math.max(0.15, Number(val[1]) || def[1]));
        return [x, y];
      };
      const cleanHex = (val: unknown, fallback: string) =>
        typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())
          ? val.trim()
          : fallback;

      res.json({
        skinToneHex: cleanHex(parsed.skinToneHex, '#D8A47F'),
        hairToneHex: cleanHex(parsed.hairToneHex, '#1C1A19'),
        leftEye: clampPt(parsed.leftEye, [0.39, 0.43]),
        rightEye: clampPt(parsed.rightEye, [0.61, 0.43]),
        noseTip: clampPt(parsed.noseTip, [0.5, 0.56]),
        mouthCenter: clampPt(parsed.mouthCenter, [0.5, 0.70]),
        jawWidth: Math.min(1.2, Math.max(0.82, Number(parsed.jawWidth) || 1.0)),
        noseDepth: Math.min(1.35, Math.max(0.82, Number(parsed.noseDepth) || 1.05)),
        cheekProminence: Math.min(1.25, Math.max(0.82, Number(parsed.cheekProminence) || 1.0)),
        browThickness: Math.min(1.4, Math.max(0.7, Number(parsed.browThickness) || 1.0)),
        expression: typeof parsed.expression === 'string' ? parsed.expression : 'neutral',
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // 0b. AI 3D Full-Upper-Body Scan & Tailored Proportion Analyzer
  app.post('/api/ai/scan-body', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Camera frame or body photo is required.' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      const cleanMime =
        typeof mimeType === 'string' && mimeType.startsWith('image/')
          ? mimeType
          : 'image/jpeg';

      const ai = createGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: cleanBase64,
                },
              },
              {
                text: `Analyze the person in this camera frame or photo for a tailored 3D virtual clothing avatar.
Estimate anatomical proportions relative to a standard M mannequin baseline (1.0):
- shoulderWidthRatio (0.86 narrow .. 1.18 broad athletic)
- chestDepthRatio (0.86 slim .. 1.20 muscular/deep)
- waistRatio (0.82 slim taper .. 1.18 relaxed)
- torsoLengthRatio (0.90 compact .. 1.12 tall)
- armLengthRatio (0.90 .. 1.12)
- neckThicknessRatio (0.88 .. 1.18)
- recommendedSize ("XS" | "S" | "M" | "L" | "XL" | "XXL")
- buildSummary (concise 1-sentence tailoring note describing shoulders, chest, and recommended shirt fit)
Also estimate normalized facial coordinates (0..1 from top-left): leftEye, rightEye, noseTip, mouthCenter, jawWidth (0.82..1.2), noseDepth (0.82..1.35), cheekProminence (0.82..1.25), browThickness (0.7..1.4), skinToneHex, hairToneHex.`,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                skinToneHex: { type: Type.STRING },
                hairToneHex: { type: Type.STRING },
                shoulderWidthRatio: { type: Type.NUMBER },
                chestDepthRatio: { type: Type.NUMBER },
                waistRatio: { type: Type.NUMBER },
                torsoLengthRatio: { type: Type.NUMBER },
                armLengthRatio: { type: Type.NUMBER },
                neckThicknessRatio: { type: Type.NUMBER },
                recommendedSize: { type: Type.STRING },
                buildSummary: { type: Type.STRING },
                leftEye: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                rightEye: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                noseTip: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                mouthCenter: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                jawWidth: { type: Type.NUMBER },
                noseDepth: { type: Type.NUMBER },
                cheekProminence: { type: Type.NUMBER },
                browThickness: { type: Type.NUMBER },
              },
              required: [
                'skinToneHex',
                'hairToneHex',
                'shoulderWidthRatio',
                'chestDepthRatio',
                'waistRatio',
                'torsoLengthRatio',
                'armLengthRatio',
                'neckThicknessRatio',
                'recommendedSize',
                'buildSummary',
                'leftEye',
                'rightEye',
                'noseTip',
                'mouthCenter',
              ],
            },
          },
        }),
      );

      const rawJson = (response.text ?? '').trim();
      const parsed = JSON.parse(rawJson || '{}') as Record<string, unknown>;
      const clampNum = (val: unknown, min: number, max: number, def: number) => {
        const n = Number(val);
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
      };
      const clampPt = (val: unknown, def: [number, number]): [number, number] => {
        if (!Array.isArray(val) || val.length < 2) return def;
        const x = Math.min(0.85, Math.max(0.15, Number(val[0]) || def[0]));
        const y = Math.min(0.88, Math.max(0.15, Number(val[1]) || def[1]));
        return [x, y];
      };
      const cleanHex = (val: unknown, fallback: string) =>
        typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())
          ? val.trim()
          : fallback;
      const validSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
      const recSize = validSizes.includes(String(parsed.recommendedSize))
        ? String(parsed.recommendedSize)
        : 'M';

      res.json({
        skinToneHex: cleanHex(parsed.skinToneHex, '#D8A47F'),
        hairToneHex: cleanHex(parsed.hairToneHex, '#1C1A19'),
        proportions: {
          shoulderWidthRatio: clampNum(parsed.shoulderWidthRatio, 0.86, 1.18, 1.0),
          chestDepthRatio: clampNum(parsed.chestDepthRatio, 0.86, 1.2, 1.0),
          waistRatio: clampNum(parsed.waistRatio, 0.82, 1.18, 1.0),
          torsoLengthRatio: clampNum(parsed.torsoLengthRatio, 0.9, 1.12, 1.0),
          armLengthRatio: clampNum(parsed.armLengthRatio, 0.9, 1.12, 1.0),
          neckThicknessRatio: clampNum(parsed.neckThicknessRatio, 0.88, 1.18, 1.0),
          recommendedSize: recSize,
          buildSummary:
            typeof parsed.buildSummary === 'string' && parsed.buildSummary.trim()
              ? parsed.buildSummary.trim().slice(0, 180)
              : 'Balanced upper-body proportions tailored to your frame.',
          scannedAt: Date.now(),
        },
        faceLandmarks: {
          skinToneHex: cleanHex(parsed.skinToneHex, '#D8A47F'),
          hairToneHex: cleanHex(parsed.hairToneHex, '#1C1A19'),
          leftEye: clampPt(parsed.leftEye, [0.39, 0.43]),
          rightEye: clampPt(parsed.rightEye, [0.61, 0.43]),
          noseTip: clampPt(parsed.noseTip, [0.5, 0.56]),
          mouthCenter: clampPt(parsed.mouthCenter, [0.5, 0.7]),
          jawWidth: clampNum(parsed.jawWidth, 0.82, 1.2, 1.0),
          noseDepth: clampNum(parsed.noseDepth, 0.82, 1.35, 1.05),
          cheekProminence: clampNum(parsed.cheekProminence, 0.82, 1.25, 1.0),
          browThickness: clampNum(parsed.browThickness, 0.7, 1.4, 1.0),
          expression: 'neutral',
        },
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // 1. AI Custom Streetwear Print Forge
  app.post('/api/ai/generate-print', async (req: Request, res: Response) => {
    try {
      const { prompt, color, garment, finish } = req.body as {
        prompt?: string;
        color?: 'black' | 'white';
        garment?: string;
        finish?: 'metallic' | 'embossed' | 'satin';
      };

      const cleanPrompt = (prompt ?? '').trim();
      if (!cleanPrompt) {
        res.status(400).json({ error: 'Please describe the graphic print you want to create.' });
        return;
      }

      const clothColor: 'black' | 'white' = color === 'white' ? 'white' : 'black';
      const targetGarment = typeof garment === 'string' && garment ? garment : 'tshirt';
      const requestedFinish: 'metallic' | 'embossed' | 'satin' =
        finish === 'embossed' || finish === 'satin' ? finish : 'metallic';

      const ai = createGeminiClient();

      const paletteDirection =
        clothColor === 'black'
          ? 'Designed for BLACK obsidian finish: use luminous metallic gold (#F5D061 -> #D4AF37 -> #9A7418), champagne ivory (#F5F5F0), electric cobalt (#60A5FA), or crimson accents with transparent background. Avoid dark fills that vanish on black.'
          : 'Designed for WHITE optical finish: use crisp charcoal obsidian (#141518), burnished bronze-gold (#B45309 -> #D4AF37), deep cobalt (#1D4ED8), or crimson accents with transparent background. Avoid pure white outer areas that vanish on white.';

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Create a high-craft luxury graphic print for a ${clothColor} ${targetGarment} featuring a ${requestedFinish} finish. User concept: "${cleanPrompt}".`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `You are the Creative Graphic Director at Ascent Shop, a luxury apparel and object atelier.
Return JSON matching the schema with a rich, multi-layered, transparent-background SVG graphic inside viewBox="0 0 512 512".
Rules for svgMarkup:
- Keep background completely transparent (NO full-canvas background <rect>).
- Center composition cleanly inside x: 48..464, y: 48..464 so it sits naturally in 3D.
- Use <defs> with rich <linearGradient> or <radialGradient> stops, bold geometric frames, intricate linework, emblem silhouettes, botanical or celestial accents, and sharp display lettering if text fits the prompt.
- ${paletteDirection}
- Produce clean, valid XML SVG with balanced double quotes and no scripts or external image URLs.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: 'Short 2 to 3 word luxury print title.',
                },
                finish: {
                  type: Type.STRING,
                  description: 'One of: metallic, embossed, satin.',
                },
                suggestedScale: {
                  type: Type.NUMBER,
                  description: 'Recommended print scale between 0.75 and 1.15.',
                },
                suggestedRotation: {
                  type: Type.NUMBER,
                  description: 'Recommended rotation in degrees between -12 and 12.',
                },
                styleNotes: {
                  type: Type.STRING,
                  description: 'Concise 1-sentence note describing the print craftsmanship.',
                },
                svgMarkup: {
                  type: Type.STRING,
                  description: 'Valid standalone <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">...</svg> artwork with transparent background.',
                },
              },
              required: [
                'title',
                'finish',
                'suggestedScale',
                'suggestedRotation',
                'styleNotes',
                'svgMarkup',
              ],
            },
          },
        }),
      );

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        throw new Error('Gemini returned an empty response.');
      }

      const parsed = JSON.parse(rawJson) as {
        title?: string;
        finish?: string;
        suggestedScale?: number;
        suggestedRotation?: number;
        styleNotes?: string;
        svgMarkup?: string;
      };

      const sanitizedSvg = sanitizeSvgMarkup(parsed.svgMarkup ?? '');
      const normalizedFinish: 'metallic' | 'embossed' | 'satin' =
        parsed.finish === 'embossed' || parsed.finish === 'satin'
          ? parsed.finish
          : 'metallic';

      res.json({
        title: (parsed.title || 'Atelier AI Print').slice(0, 32),
        finish: normalizedFinish,
        suggestedScale: Math.min(1.25, Math.max(0.65, Number(parsed.suggestedScale) || 0.92)),
        suggestedRotation: Math.min(25, Math.max(-25, Number(parsed.suggestedRotation) || 0)),
        styleNotes: parsed.styleNotes || 'Custom AI-forged streetwear graphic.',
        svgMarkup: sanitizedSvg,
        edition: clothColor,
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. AI Lookbook Stylist
  app.post('/api/ai/stylist', async (req: Request, res: Response) => {
    try {
      const { prompt, currentConfig, availableDesigns } = req.body as {
        prompt?: string;
        currentConfig?: {
          garment?: string;
          color?: string;
          size?: string;
        };
        availableDesigns?: Array<{
          id: string;
          name: string;
          edition: 'black' | 'white';
          category: string;
        }>;
      };

      const cleanPrompt = (prompt ?? '').trim();
      if (!cleanPrompt) {
        res.status(400).json({ error: 'Please ask the AI Stylist for a look or styling direction.' });
        return;
      }

      const designsList = Array.isArray(availableDesigns) ? availableDesigns : [];
      const blackDesigns = designsList.filter((d) => d.edition === 'black');
      const whiteDesigns = designsList.filter((d) => d.edition === 'white');

      const ai = createGeminiClient();

      const designCatalogText = [
        'BLACK EDITION DESIGNS (only use when color="black"):',
        blackDesigns.slice(0, 80).map((d) => `- ${d.id} (${d.name}, ${d.category})`).join('\n'),
        '',
        'WHITE EDITION DESIGNS (only use when color="white"):',
        whiteDesigns.slice(0, 80).map((d) => `- ${d.id} (${d.name}, ${d.category})`).join('\n'),
      ].join('\n');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Current studio selection: ${JSON.stringify(currentConfig ?? {})}.
User styling request: "${cleanPrompt}"

Choose the ideal product, color edition, size, and matching design IDs strictly from the catalog below:
${designCatalogText}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `You are the Head Luxury Atelier Stylist for Ascent Shop (unisex clothing, winterwear, lighters, glassware & lifestyle merch).
Catalog rules (STRICT):
- Valid products ONLY:
  * Clothes: "tshirt" ($10, XS..XXL), "polo" ($18, XS..XXL), "longsleeve" ($22, XS..XXL), "shirt" ($26, XS..XXL), "jeans" ($34, XS..XXL), "cargo_pants" ($36, XS..XXL), "pant" ($22, XS..XXL), "joggers" ($26, XS..XXL), "sweatpants" ($28, XS..XXL), "shorts" ($18, XS..XXL), "dress" ($42, XS..XXL), "skirt" ($26, XS..XXL), "cap" ($22, "OS")
  * Winter: "hoodie" ($25, XS..XXL), "zip_hoodie" ($29, XS..XXL), "sweatshirt" ($24, XS..XXL), "jacket" ($48, XS..XXL), "varsity_jacket" ($54, XS..XXL), "puffer_jacket" ($62, XS..XXL), "sweater" ($36, XS..XXL), "fleece" ($38, XS..XXL), "overcoat" ($74, XS..XXL), "beanie" ($20, "OS"), "scarf" ($24, "OS")
  * Glass & Cups: "mug" ($18, "OS"), "coffee_cup" ($22, "OS"), "glass_tumbler" ($20, "OS"), "iced_glass" ($22, "OS"), "thermo_cup" ($28, "OS"), "wine_glass" ($26, "OS")
  * Lighters & Tech/Bags: "lighter" ($28, "OS"), "phone" ($26, "OS"), "purse" ($35, "OS"), "tote" ($24, "OS")
- Valid colors: "black" | "white"
- Color lock rule: If color is "black", frontDesignId and backDesignId MUST come from BLACK EDITION DESIGNS. If color is "white", they MUST come from WHITE EDITION DESIGNS. Use "" for backDesignId if minimal back fits better.
- Keep reply warm, editorial, and concise (2-3 sentences).`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: {
                  type: Type.STRING,
                  description: 'Editorial look name (3 to 5 words).',
                },
                reply: {
                  type: Type.STRING,
                  description: 'Concise 2-sentence styling rationale.',
                },
                recommendedLook: {
                  type: Type.OBJECT,
                  properties: {
                    garment: { type: Type.STRING },
                    color: { type: Type.STRING },
                    size: { type: Type.STRING },
                    frontDesignId: { type: Type.STRING },
                    backDesignId: { type: Type.STRING },
                    frontScale: { type: Type.NUMBER },
                    backScale: { type: Type.NUMBER },
                  },
                  required: [
                    'garment',
                    'color',
                    'size',
                    'frontDesignId',
                    'backDesignId',
                    'frontScale',
                    'backScale',
                  ],
                },
              },
              required: ['headline', 'reply', 'recommendedLook'],
            },
          },
        }),
      );

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        throw new Error('Gemini Stylist returned an empty response.');
      }

      const parsed = JSON.parse(rawJson) as {
        headline?: string;
        reply?: string;
        recommendedLook?: {
          garment?: string;
          color?: string;
          size?: string;
          frontDesignId?: string;
          backDesignId?: string;
          frontScale?: number;
          backScale?: number;
        };
      };

      const look = parsed.recommendedLook ?? {};
      const validGarments = [
        'tshirt', 'polo', 'longsleeve', 'shirt', 'jeans', 'cargo_pants', 'pant', 'joggers', 'sweatpants', 'shorts', 'dress', 'skirt', 'cap',
        'hoodie', 'zip_hoodie', 'sweatshirt', 'jacket', 'varsity_jacket', 'puffer_jacket', 'sweater', 'fleece', 'overcoat', 'beanie', 'scarf',
        'lighter', 'mug', 'coffee_cup', 'glass_tumbler', 'iced_glass', 'thermo_cup', 'wine_glass',
        'phone', 'purse', 'tote',
      ];
      const oneSizeProducts = new Set([
        'cap', 'beanie', 'scarf', 'phone', 'lighter', 'purse', 'tote',
        'mug', 'coffee_cup', 'glass_tumbler', 'iced_glass', 'thermo_cup', 'wine_glass',
      ]);
      const validGarment = validGarments.includes(look.garment ?? '')
        ? (look.garment as string)
        : 'tshirt';
      const validColor = look.color === 'white' ? 'white' : 'black';
      const validSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
      const validSize = oneSizeProducts.has(validGarment)
        ? 'OS'
        : validSizes.includes(look.size ?? '')
          ? (look.size as string)
          : 'M';

      const pool = validColor === 'black' ? blackDesigns : whiteDesigns;
      const frontMatch = pool.find((d) => d.id === look.frontDesignId) ?? pool[0];
      const backMatch = look.backDesignId
        ? pool.find((d) => d.id === look.backDesignId) ?? null
        : null;

      res.json({
        headline: parsed.headline || 'Curated Atelier Look',
        reply: parsed.reply || 'Here is a balanced look sculpted for your selected item.',
        recommendedLook: {
          garment: validGarment,
          color: validColor,
          size: validSize,
          frontDesignId: frontMatch ? frontMatch.id : '',
          backDesignId: backMatch ? backMatch.id : '',
          frontScale: Math.min(1.35, Math.max(0.65, Number(look.frontScale) || 0.92)),
          backScale: Math.min(1.35, Math.max(0.65, Number(look.backScale) || 0.88)),
        },
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // 3a. Real Garment Source-of-Truth Inspector (no redesign, strict detail lock)
  app.post('/api/ai/real-garment/inspect', async (req: Request, res: Response) => {
    try {
      const { frontImageBase64, backImageBase64 } = req.body as {
        frontImageBase64?: string;
        backImageBase64?: string | null;
      };
      if (!frontImageBase64 || typeof frontImageBase64 !== 'string') {
        res.status(400).json({ error: 'Uploaded front garment photo is required.' });
        return;
      }

      const parseDataUrl = (raw: string) => {
        const mimeMatch = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
        return {
          mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg',
          data: raw.replace(/^data:[^;]+;base64,/, ''),
        };
      };

      const frontPart = parseDataUrl(frontImageBase64);
      const parts: Array<
        { inlineData: { mimeType: string; data: string } } | { text: string }
      > = [{ inlineData: frontPart }];

      if (backImageBase64 && typeof backImageBase64 === 'string') {
        parts.push({ inlineData: parseDataUrl(backImageBase64) });
      }

      parts.push({
        text: `Inspect this real uploaded garment photo (front${backImageBase64 ? ' and back' : ''}) strictly as a source-of-truth product archive.
DO NOT invent features not clearly visible. Extract:
- title: concise 2-5 word factual product name (e.g. "Washed Charcoal Heavyweight Hoodie")
- category: one of "tshirt" | "hoodie" | "shirt" | "jacket" | "sweater" | "pants" | "dress" | "other"
- colorNotes: exact observed garment color(s) and wash/trim shade
- fabricDetails: observed knit/weave texture, thickness, stitching, rib cuffs/hem
- structuralDetails: exact collar, sleeves, cuffs, hood, pockets, zipper/buttons, and cut/fit
- graphicsSummary: exact logos, badges, prints, or text and their placement (or "Solid blank with no graphics")
- backgroundStyle: "solid_light" (white/off-white studio background) | "solid_dark" (dark studio background) | "complex" (lifestyle/cluttered/on-person background)
- foregroundBox: tight normalized bounding box [ymin, xmin, ymax, xmax] (each 0..1) enclosing the entire garment cleanly including collar, sleeves, cuffs, hood, and hem.`,
      });

      const ai = createGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                category: { type: Type.STRING },
                colorNotes: { type: Type.STRING },
                fabricDetails: { type: Type.STRING },
                structuralDetails: { type: Type.STRING },
                graphicsSummary: { type: Type.STRING },
                backgroundStyle: { type: Type.STRING },
                foregroundBox: { type: Type.ARRAY, items: { type: Type.NUMBER } },
              },
              required: [
                'title',
                'category',
                'colorNotes',
                'fabricDetails',
                'structuralDetails',
                'graphicsSummary',
                'backgroundStyle',
                'foregroundBox',
              ],
            },
          },
        }),
      );

      const rawJson = (response.text ?? '').trim();
      const parsed = JSON.parse(rawJson || '{}') as Record<string, unknown>;
      const validCategories = [
        'tshirt',
        'hoodie',
        'shirt',
        'jacket',
        'sweater',
        'pants',
        'dress',
        'other',
      ];
      const category = validCategories.includes(String(parsed.category))
        ? String(parsed.category)
        : 'other';
      const bgStyleRaw = String(parsed.backgroundStyle);
      const backgroundStyle =
        bgStyleRaw === 'solid_light' || bgStyleRaw === 'solid_dark'
          ? bgStyleRaw
          : 'complex';

      const rawBox = Array.isArray(parsed.foregroundBox) ? parsed.foregroundBox : [];
      const clamp01 = (v: unknown, def: number) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.min(0.99, Math.max(0.01, n)) : def;
      };
      const ymin = clamp01(rawBox[0], 0.06);
      const xmin = clamp01(rawBox[1], 0.08);
      const ymax = Math.max(ymin + 0.12, clamp01(rawBox[2], 0.94));
      const xmax = Math.max(xmin + 0.12, clamp01(rawBox[3], 0.92));

      res.json({
        title:
          typeof parsed.title === 'string' && parsed.title.trim()
            ? parsed.title.trim().slice(0, 64)
            : 'Uploaded Real Garment',
        category,
        colorNotes:
          typeof parsed.colorNotes === 'string' && parsed.colorNotes.trim()
            ? parsed.colorNotes.trim().slice(0, 140)
            : 'Original uploaded colorway',
        fabricDetails:
          typeof parsed.fabricDetails === 'string' && parsed.fabricDetails.trim()
            ? parsed.fabricDetails.trim().slice(0, 160)
            : 'Preserved original fabric weave and stitching',
        structuralDetails:
          typeof parsed.structuralDetails === 'string' && parsed.structuralDetails.trim()
            ? parsed.structuralDetails.trim().slice(0, 180)
            : 'Exact original collar, sleeves, seams, and hem',
        graphicsSummary:
          typeof parsed.graphicsSummary === 'string' && parsed.graphicsSummary.trim()
            ? parsed.graphicsSummary.trim().slice(0, 180)
            : 'Preserved original logos and graphic placement',
        backgroundStyle,
        foregroundBox: [ymin, xmin, Math.min(0.99, ymax), Math.min(0.99, xmax)],
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // 3b. Real Garment Model-Photo Alignment & Pose Preservation Gate
  app.post('/api/ai/real-garment/fit-model', async (req: Request, res: Response) => {
    try {
      const { garmentImageBase64, modelImageBase64 } = req.body as {
        garmentImageBase64?: string;
        modelImageBase64?: string;
      };
      if (!garmentImageBase64 || !modelImageBase64) {
        res.status(400).json({ error: 'Both original garment photo and model photo are required.' });
        return;
      }

      const parseDataUrl = (raw: string) => {
        const mimeMatch = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
        return {
          mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg',
          data: raw.replace(/^data:[^;]+;base64,/, ''),
        };
      };

      const ai = createGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              { inlineData: parseDataUrl(garmentImageBase64) },
              { inlineData: parseDataUrl(modelImageBase64) },
              {
                text: `Image 1 is the EXACT real garment to preserve untouched.
Image 2 is the target model/person photo.
Determine whether Image 1's garment can be faithfully placed onto Image 2's upper body without distorting its collar, sleeves, pockets, graphics, or proportions.
Set compatible=false ONLY if:
- Image 2 does not clearly show a person's shoulders & torso facing mostly forward (e.g., side profile, back turned when garment is front, cropped chest, heavy arm-crossing blocking >40% of chest graphics, or multiple overlapping people), OR
- Image 1 is full-length pants/skirt while Image 2 is a close-up headshot without legs.

If compatible=true, estimate normalized 0..1 coordinates on Image 2:
- chestCenter: [x, y] center of torso where the garment center should sit
- shoulderWidthNorm: outer garment width / model image width (typically 0.28..0.85)
- torsoHeightNorm: outer garment height / model image height (typically 0.30..0.75)
- tiltDeg: shoulder tilt angle in degrees (-18..18)
- neckY: top neck/collar anchor Y on Image 2 (0.10..0.55)
- reason: short 1-sentence explanation.`,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                compatible: { type: Type.BOOLEAN },
                reason: { type: Type.STRING },
                chestCenter: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                shoulderWidthNorm: { type: Type.NUMBER },
                torsoHeightNorm: { type: Type.NUMBER },
                tiltDeg: { type: Type.NUMBER },
                neckY: { type: Type.NUMBER },
              },
              required: [
                'compatible',
                'reason',
                'chestCenter',
                'shoulderWidthNorm',
                'torsoHeightNorm',
                'tiltDeg',
                'neckY',
              ],
            },
          },
        }),
      );

      const rawJson = (response.text ?? '').trim();
      const parsed = JSON.parse(rawJson || '{}') as Record<string, unknown>;
      const clampNum = (v: unknown, min: number, max: number, def: number) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
      };
      const rawCenter = Array.isArray(parsed.chestCenter) ? parsed.chestCenter : [];
      const cx = clampNum(rawCenter[0], 0.15, 0.85, 0.5);
      const cy = clampNum(rawCenter[1], 0.25, 0.82, 0.56);

      res.json({
        compatible: Boolean(parsed.compatible),
        reason:
          typeof parsed.reason === 'string' && parsed.reason.trim()
            ? parsed.reason.trim().slice(0, 200)
            : Boolean(parsed.compatible)
              ? 'Front torso alignment verified for exact garment transfer.'
              : 'Model pose or framing prevents exact garment preservation; displaying original photo.',
        chestCenter: [cx, cy],
        shoulderWidthNorm: clampNum(parsed.shoulderWidthNorm, 0.2, 0.92, 0.52),
        torsoHeightNorm: clampNum(parsed.torsoHeightNorm, 0.22, 0.88, 0.52),
        tiltDeg: clampNum(parsed.tiltDeg, -20, 20, 0),
        neckY: clampNum(parsed.neckY, 0.08, 0.6, 0.3),
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // 3c. Real Garment Preservation Vision Fidelity Audit Gate
  app.post('/api/ai/real-garment/audit', async (req: Request, res: Response) => {
    try {
      const { originalImageBase64, candidateImageBase64, mode } = req.body as {
        originalImageBase64?: string;
        candidateImageBase64?: string;
        mode?: 'product' | 'model';
      };
      if (!originalImageBase64 || !candidateImageBase64) {
        res.status(400).json({ error: 'Original garment photo and rendered candidate are required.' });
        return;
      }

      const parseDataUrl = (raw: string) => {
        const mimeMatch = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
        return {
          mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg',
          data: raw.replace(/^data:[^;]+;base64,/, ''),
        };
      };

      const ai = createGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              { inlineData: parseDataUrl(originalImageBase64) },
              { inlineData: parseDataUrl(candidateImageBase64) },
              {
                text: `Strict garment preservation audit (${mode === 'model' ? 'Model Try-On Photography' : 'Studio Product Photography'}).
Image 1 = ORIGINAL SOURCE-OF-TRUTH GARMENT.
Image 2 = GENERATED / COMPOSITED PRESENTATION OUTPUT.

Compare Image 2's garment directly against Image 1 and score each strictly 0..100:
- shapeFit: exact silhouette, proportions, sleeve length, hem shape, no clipped/warped edges
- fabricTexture: exact material texture, seams, stitching, thickness preserved
- structuralDetails: exact collar, hood, cuffs, pockets, closures preserved without inventing extras
- colorMatch: exact hue, wash, and trim color preserved
- graphicsAndLogos: exact logos, prints, text, and placement intact with zero missing letters or background cutouts inside logos
- preserved: true ONLY if the garment in Image 2 looks unmistakably identical to Image 1 with no redesign, reinterpretation, missing sleeve/collar clipping, or invented details.
- summary: concise 1-sentence verification note
- driftReasons: array of concrete issues if any score < 90 (empty array if cleanly preserved).`,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                preserved: { type: Type.BOOLEAN },
                overallScore: { type: Type.NUMBER },
                shapeFit: { type: Type.NUMBER },
                fabricTexture: { type: Type.NUMBER },
                structuralDetails: { type: Type.NUMBER },
                colorMatch: { type: Type.NUMBER },
                graphicsAndLogos: { type: Type.NUMBER },
                summary: { type: Type.STRING },
                driftReasons: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'preserved',
                'overallScore',
                'shapeFit',
                'fabricTexture',
                'structuralDetails',
                'colorMatch',
                'graphicsAndLogos',
                'summary',
                'driftReasons',
              ],
            },
          },
        }),
      );

      const rawJson = (response.text ?? '').trim();
      const parsed = JSON.parse(rawJson || '{}') as Record<string, unknown>;
      const clampScore = (v: unknown, def: number) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : def;
      };

      const shapeFit = clampScore(parsed.shapeFit, 95);
      const fabricTexture = clampScore(parsed.fabricTexture, 95);
      const structuralDetails = clampScore(parsed.structuralDetails, 95);
      const colorMatch = clampScore(parsed.colorMatch, 95);
      const graphicsAndLogos = clampScore(parsed.graphicsAndLogos, 95);
      const overallScore = clampScore(
        parsed.overallScore,
        Math.round(
          (shapeFit + fabricTexture + structuralDetails + colorMatch + graphicsAndLogos) / 5,
        ),
      );
      const minAxis = Math.min(
        shapeFit,
        fabricTexture,
        structuralDetails,
        colorMatch,
        graphicsAndLogos,
      );
      const driftReasons = Array.isArray(parsed.driftReasons)
        ? parsed.driftReasons
            .map((r) => String(r).trim())
            .filter(Boolean)
            .slice(0, 5)
        : [];

      const strictlyPreserved =
        Boolean(parsed.preserved) &&
        minAxis >= 90 &&
        overallScore >= 90 &&
        driftReasons.length === 0;

      res.json({
        preserved: strictlyPreserved,
        overallScore,
        shapeFit,
        fabricTexture,
        structuralDetails,
        colorMatch,
        graphicsAndLogos,
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim().slice(0, 200)
            : strictlyPreserved
              ? 'Exact garment geometry, color, fabric, and graphics verified (>= 90%) against original.'
              : 'Preservation check fell below 90% threshold; displaying untouched original product photo.',
        driftReasons,
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  const mediapipeWasmDir = path.resolve(
    process.cwd(),
    'node_modules/@mediapipe/tasks-vision/wasm',
  );
  if (fs.existsSync(mediapipeWasmDir)) {
    app.use('/mediapipe-wasm', express.static(mediapipeWasmDir));
  }

  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ascent Shop full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Ascent Shop server:', err);
  process.exit(1);
});
