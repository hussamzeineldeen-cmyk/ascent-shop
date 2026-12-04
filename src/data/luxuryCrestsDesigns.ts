import type { GarmentColor } from '../types/studio';
import type { DesignCategory, PrintFinish } from './designs';

export type CrestMotif =
  | 'winged_shield'
  | 'compass_rose'
  | 'crowned_crest'
  | 'liquid_chrome_sigil'
  | 'architect_seal'
  | 'serpent_sword'
  | 'laurel_monogram'
  | 'celestial_astrolabe'
  | 'falcon_insignia'
  | 'gothic_cross_emblem';

export interface LuxuryCrestSpec {
  number: number;
  name: string;
  styleTitle: string;
  category: Exclude<DesignCategory, 'all'>;
  finish: PrintFinish;
  motif: CrestMotif;
  palette: 'platinum' | 'gilded' | 'gunmetal' | 'rose_chrome' | 'emerald_gold';
  subtitle: string;
  monogram: string;
  slug: string;
}

export const LUXURY_CREST_SPECS: LuxuryCrestSpec[] = [
  {
    number: 154,
    name: 'Aurelia Winged Crest',
    styleTitle: 'Liquid Chrome · Mirror Winged Shield',
    category: 'emblem',
    finish: 'metallic',
    motif: 'winged_shield',
    palette: 'platinum',
    subtitle: 'ATELIER MMXXVI',
    monogram: 'A',
    slug: 'aurelia-winged-crest',
  },
  {
    number: 155,
    name: 'Sovereign Crown Seal',
    styleTitle: '24K Gilded Chrome · Royal Insignia',
    category: 'emblem',
    finish: 'metallic',
    motif: 'crowned_crest',
    palette: 'gilded',
    subtitle: 'MAISON ASCENT',
    monogram: 'S',
    slug: 'sovereign-crown-seal',
  },
  {
    number: 156,
    name: 'Nocturne Compass Rose',
    styleTitle: 'Brushed Steel · Celestial Navigation Seal',
    category: 'geometric',
    finish: 'metallic',
    motif: 'compass_rose',
    palette: 'gunmetal',
    subtitle: 'TRUE NORTH · 00',
    monogram: 'N',
    slug: 'nocturne-compass-rose',
  },
  {
    number: 157,
    name: 'Quicksilver Cyber Sigil',
    styleTitle: 'Molten Chrome · Symmetrical Tribal Spike',
    category: 'featured',
    finish: 'metallic',
    motif: 'liquid_chrome_sigil',
    palette: 'platinum',
    subtitle: 'CHROME DIVISION',
    monogram: 'X',
    slug: 'quicksilver-cyber-sigil',
  },
  {
    number: 158,
    name: 'Archon Keystone Seal',
    styleTitle: 'Architectural Brass · Precision Medallion',
    category: 'geometric',
    finish: 'embossed',
    motif: 'architect_seal',
    palette: 'gilded',
    subtitle: 'PROPORTIO · I',
    monogram: 'K',
    slug: 'archon-keystone-seal',
  },
  {
    number: 159,
    name: 'Ouroboros Blade Crest',
    styleTitle: 'Rose Chrome · Serpent & Rapier Emblem',
    category: 'street',
    finish: 'metallic',
    motif: 'serpent_sword',
    palette: 'rose_chrome',
    subtitle: 'INFINITUM',
    monogram: 'O',
    slug: 'ouroboros-blade-crest',
  },
  {
    number: 160,
    name: 'Imperial Laurel Monogram',
    styleTitle: 'Botanical Gold · Hand-Engraved Wreath',
    category: 'botanical',
    finish: 'embossed',
    motif: 'laurel_monogram',
    palette: 'emerald_gold',
    subtitle: 'VICTORIA · ASCENT',
    monogram: 'AS',
    slug: 'imperial-laurel-monogram',
  },
  {
    number: 161,
    name: 'Eclipse Astrolabe',
    styleTitle: 'Orbital Platinum · Armillary Ring Seal',
    category: 'geometric',
    finish: 'metallic',
    motif: 'celestial_astrolabe',
    palette: 'platinum',
    subtitle: 'SOLSTICE · IX',
    monogram: 'E',
    slug: 'eclipse-astrolabe',
  },
  {
    number: 162,
    name: 'Peregrine Falcon Crest',
    styleTitle: 'Specular Titanium · Aerodynamic Emblem',
    category: 'emblem',
    finish: 'metallic',
    motif: 'falcon_insignia',
    palette: 'gunmetal',
    subtitle: 'APEX STUDIO',
    monogram: 'F',
    slug: 'peregrine-falcon-crest',
  },
  {
    number: 163,
    name: 'Cathedral Chrome Cross',
    styleTitle: 'Sterling Foil · Faceted Relic Seal',
    category: 'featured',
    finish: 'embossed',
    motif: 'gothic_cross_emblem',
    palette: 'platinum',
    subtitle: 'SANCTUM · 163',
    monogram: 'V',
    slug: 'cathedral-chrome-cross',
  },
  {
    number: 164,
    name: 'Valkyrie Pinion Crest',
    styleTitle: 'Champagne Foil · Dual-Winged Heraldry',
    category: 'emblem',
    finish: 'metallic',
    motif: 'winged_shield',
    palette: 'gilded',
    subtitle: 'VALKYRIE · ATELIER',
    monogram: 'V',
    slug: 'valkyrie-pinion-crest',
  },
  {
    number: 165,
    name: 'Meridian Gold Compass',
    styleTitle: 'Engraved Brass · Meridian Star Seal',
    category: 'geometric',
    finish: 'metallic',
    motif: 'compass_rose',
    palette: 'gilded',
    subtitle: 'LONGITUDE · 36',
    monogram: 'M',
    slug: 'meridian-gold-compass',
  },
  {
    number: 166,
    name: 'Obsidian Crown Diadem',
    styleTitle: 'Rose Alloy · Atelier Couture Seal',
    category: 'typography',
    finish: 'embossed',
    motif: 'crowned_crest',
    palette: 'rose_chrome',
    subtitle: 'HAUTE · EDITION',
    monogram: 'C',
    slug: 'obsidian-crown-diadem',
  },
  {
    number: 167,
    name: 'Mercury Fluid Emblem',
    styleTitle: 'Mirror Liquid Chrome · Y2K Metal Glyph',
    category: 'street',
    finish: 'metallic',
    motif: 'liquid_chrome_sigil',
    palette: 'gunmetal',
    subtitle: 'LIQUID ARCHIVE',
    monogram: 'Q',
    slug: 'mercury-fluid-emblem',
  },
  {
    number: 168,
    name: 'Vespera Olive Crest',
    styleTitle: 'Emerald & Gold · Engraved Flora Seal',
    category: 'botanical',
    finish: 'embossed',
    motif: 'laurel_monogram',
    palette: 'gilded',
    subtitle: 'VERDANT · NO. 168',
    monogram: 'VE',
    slug: 'vespera-olive-crest',
  },
  {
    number: 169,
    name: 'chronos Brass Seal',
    styleTitle: 'Architectural Steel · Sundial Insignia',
    category: 'typography',
    finish: 'metallic',
    motif: 'architect_seal',
    palette: 'platinum',
    subtitle: 'TEMPUS · MMXXVI',
    monogram: 'T',
    slug: 'chronos-brass-seal',
  },
  {
    number: 170,
    name: 'Talon Apex Signet',
    styleTitle: 'Liquid Gold · Heraldic Wing Signet',
    category: 'featured',
    finish: 'metallic',
    motif: 'falcon_insignia',
    palette: 'gilded',
    subtitle: 'ASCENT · 170',
    monogram: 'A',
    slug: 'talon-apex-signet',
  },
  {
    number: 171,
    name: 'Vanguard Blade Seal',
    styleTitle: 'Brushed Platinum · Dual-Edge Emblem',
    category: 'street',
    finish: 'metallic',
    motif: 'serpent_sword',
    palette: 'platinum',
    subtitle: 'VANGUARD',
    monogram: 'VG',
    slug: 'vanguard-blade-seal',
  },
  {
    number: 172,
    name: 'Celestial Orbit Seal',
    styleTitle: 'Rose Gold · Planetary Crest Ring',
    category: 'geometric',
    finish: 'metallic',
    motif: 'celestial_astrolabe',
    palette: 'rose_chrome',
    subtitle: 'ORBITAL · Atelier',
    monogram: 'R',
    slug: 'celestial-orbit-seal',
  },
  {
    number: 173,
    name: 'grand Atelier Escutcheon',
    styleTitle: 'Crown Platinum & Gold · Collectors Seal',
    category: 'emblem',
    finish: 'metallic',
    motif: 'gothic_cross_emblem',
    palette: 'gilded',
    subtitle: 'COLLECTOR · 173',
    monogram: 'A·173',
    slug: 'grand-atelier-escutcheon',
  },
];

interface ChromePalette {
  hi: string;
  mid: string;
  lo: string;
  ink: string;
  rim: string;
}

function resolvePalette(
  palette: LuxuryCrestSpec['palette'],
  clothColor: GarmentColor,
): ChromePalette {
  const onBlack = clothColor === 'black';
  switch (palette) {
    case 'gilded':
      return {
        hi: '#FFF3C4',
        mid: '#D4AF37',
        lo: onBlack ? '#6E5211' : '#7D5C13',
        ink: onBlack ? '#121318' : '#1E1A11',
        rim: onBlack ? '#FBE396' : '#4C390B',
      };
    case 'rose_chrome':
      return {
        hi: '#FCE3D8',
        mid: '#C7856E',
        lo: onBlack ? '#583024' : '#6B3B2D',
        ink: onBlack ? '#171112' : '#261816',
        rim: onBlack ? '#F5C4B3' : '#532A20',
      };
    case 'emerald_gold':
      return {
        hi: '#E9F5EC',
        mid: '#D4AF37',
        lo: onBlack ? '#1B5E42' : '#144B34',
        ink: onBlack ? '#0E1F17' : '#10281D',
        rim: '#D4AF37',
      };
    case 'gunmetal':
      return {
        hi: onBlack ? '#EEF2FA' : '#9AA3B5',
        mid: onBlack ? '#8B94A7' : '#3C4252',
        lo: onBlack ? '#2A303E' : '#13161E',
        ink: onBlack ? '#0E1016' : '#E9ECF2',
        rim: onBlack ? '#D4DAE6' : '#181B24',
      };
    case 'platinum':
    default:
      return {
        hi: onBlack ? '#FFFFFF' : '#E2E6F0',
        mid: onBlack ? '#B9C1D1' : '#5E6678',
        lo: onBlack ? '#424959' : '#191D26',
        ink: onBlack ? '#0D0F14' : '#F4F5F8',
        rim: onBlack ? '#F2F5FA' : '#232834',
      };
  }
}

function makeChromeGrad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  pal: ChromePalette,
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, pal.hi);
  g.addColorStop(0.28, pal.mid);
  g.addColorStop(0.52, pal.hi);
  g.addColorStop(0.76, pal.lo);
  g.addColorStop(1.0, pal.mid);
  return g;
}

function drawMicroCaption(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  s: number,
  pal: ChromePalette,
) {
  ctx.save();
  ctx.font = `700 ${Math.round(s * 0.044)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.hi;
  ctx.strokeStyle = pal.lo;
  ctx.lineWidth = s * 0.004;
  ctx.strokeText(text, cx, y);
  ctx.fillText(text, cx, y);
  ctx.restore();
}

export function renderLuxuryCrestDesign(
  ctx: CanvasRenderingContext2D,
  s: number,
  spec: LuxuryCrestSpec,
  clothColor: GarmentColor,
): void {
  const pal = resolvePalette(spec.palette, clothColor);
  const cx = s * 0.5;
  const cy = s * 0.48;
  const gradMain = makeChromeGrad(ctx, s * 0.16, s * 0.14, s * 0.84, s * 0.86, pal);
  const gradVert = makeChromeGrad(ctx, cx, s * 0.12, cx, s * 0.88, pal);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (spec.motif) {
    case 'winged_shield': {
      // Swept sculpted feathers on both flanks
      [-1, 1].forEach((side) => {
        for (let i = 0; i < 4; i++) {
          const y0 = cy - s * 0.09 + i * s * 0.055;
          const span = s * (0.37 - i * 0.045);
          ctx.beginPath();
          ctx.moveTo(cx + side * s * 0.12, y0);
          ctx.quadraticCurveTo(
            cx + side * (span * 0.72),
            y0 - s * 0.08,
            cx + side * span,
            y0 - s * 0.13 + i * s * 0.03,
          );
          ctx.quadraticCurveTo(
            cx + side * (span * 0.65),
            y0 + s * 0.025,
            cx + side * s * 0.12,
            y0 + s * 0.032,
          );
          ctx.closePath();
          ctx.fillStyle = gradMain;
          ctx.fill();
          ctx.strokeStyle = pal.rim;
          ctx.lineWidth = s * 0.006;
          ctx.stroke();
        }
      });

      // Central beveled heraldic shield
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.24);
      ctx.lineTo(cx + s * 0.15, cy - s * 0.19);
      ctx.quadraticCurveTo(cx + s * 0.155, cy + s * 0.09, cx, cy + s * 0.26);
      ctx.quadraticCurveTo(cx - s * 0.155, cy + s * 0.09, cx - s * 0.15, cy - s * 0.19);
      ctx.closePath();
      ctx.fillStyle = pal.ink;
      ctx.fill();
      ctx.lineWidth = s * 0.022;
      ctx.strokeStyle = gradVert;
      ctx.stroke();

      // Inner split facet & bold monogram
      ctx.font = `700 ${Math.round(s * 0.19)}px "Cormorant Garamond", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = gradVert;
      ctx.fillText(spec.monogram, cx, cy + s * 0.01);
      break;
    }

    case 'crowned_crest': {
      // Three-peak articulated crown perched above oval escutcheon
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.14, cy - s * 0.20);
      ctx.lineTo(cx - s * 0.18, cy - s * 0.34);
      ctx.lineTo(cx - s * 0.07, cy - s * 0.26);
      ctx.lineTo(cx, cy - s * 0.38);
      ctx.lineTo(cx + s * 0.07, cy - s * 0.26);
      ctx.lineTo(cx + s * 0.18, cy - s * 0.34);
      ctx.lineTo(cx + s * 0.14, cy - s * 0.20);
      ctx.closePath();
      ctx.fillStyle = gradMain;
      ctx.fill();
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = s * 0.008;
      ctx.stroke();

      // Beaded ring frame
      ctx.beginPath();
      ctx.arc(cx, cy + s * 0.03, s * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = pal.ink;
      ctx.fill();
      ctx.lineWidth = s * 0.024;
      ctx.strokeStyle = gradMain;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy + s * 0.03, s * 0.17, 0, Math.PI * 2);
      ctx.lineWidth = s * 0.005;
      ctx.strokeStyle = pal.hi;
      ctx.stroke();

      ctx.font = `700 ${Math.round(s * 0.20)}px "Cormorant Garamond", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = gradVert;
      ctx.fillText(spec.monogram, cx, cy + s * 0.04);
      break;
    }

    case 'compass_rose': {
      // Precision nautical & celestial 8-point star
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.28, 0, Math.PI * 2);
      ctx.lineWidth = s * 0.016;
      ctx.strokeStyle = gradMain;
      ctx.stroke();

      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const rIn = i % 3 === 0 ? s * 0.225 : s * 0.245;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        ctx.lineTo(cx + Math.cos(a) * s * 0.27, cy + Math.sin(a) * s * 0.27);
        ctx.lineWidth = i % 3 === 0 ? s * 0.008 : s * 0.004;
        ctx.strokeStyle = pal.hi;
        ctx.stroke();
      }

      const drawFourPoints = (outerR: number, innerR: number, rot: number) => {
        for (let i = 0; i < 4; i++) {
          const a = rot + (i * Math.PI) / 2;
          const aL = a - Math.PI / 4;
          const aR = a + Math.PI / 4;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
          ctx.lineTo(cx + Math.cos(aL) * innerR, cy + Math.sin(aL) * innerR);
          ctx.closePath();
          ctx.fillStyle = pal.hi;
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
          ctx.lineTo(cx + Math.cos(aR) * innerR, cy + Math.sin(aR) * innerR);
          ctx.closePath();
          ctx.fillStyle = pal.lo;
          ctx.fill();
        }
      };

      drawFourPoints(s * 0.24, s * 0.065, Math.PI / 4);
      drawFourPoints(s * 0.35, s * 0.08, 0);

      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.05, 0, Math.PI * 2);
      ctx.fillStyle = pal.ink;
      ctx.fill();
      ctx.lineWidth = s * 0.01;
      ctx.strokeStyle = pal.hi;
      ctx.stroke();
      break;
    }

    case 'liquid_chrome_sigil': {
      // Symmetrical molten Y2K chrome blade emblem
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.33);
        ctx.bezierCurveTo(
          cx + side * s * 0.09,
          cy - s * 0.18,
          cx + side * s * 0.36,
          cy - s * 0.22,
          cx + side * s * 0.40,
          cy - s * 0.06,
        );
        ctx.bezierCurveTo(
          cx + side * s * 0.25,
          cy - s * 0.05,
          cx + side * s * 0.21,
          cy + s * 0.05,
          cx + side * s * 0.33,
          cy + s * 0.16,
        );
        ctx.bezierCurveTo(
          cx + side * s * 0.16,
          cy + s * 0.12,
          cx + side * s * 0.08,
          cy + s * 0.22,
          cx,
          cy + s * 0.34,
        );
        ctx.closePath();
        ctx.fillStyle = gradMain;
        ctx.fill();
        ctx.strokeStyle = pal.rim;
        ctx.lineWidth = s * 0.008;
        ctx.stroke();
      });

      // Center specular diamond core
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.16);
      ctx.lineTo(cx + s * 0.08, cy);
      ctx.lineTo(cx, cy + s * 0.16);
      ctx.lineTo(cx - s * 0.08, cy);
      ctx.closePath();
      ctx.fillStyle = pal.ink;
      ctx.fill();
      ctx.lineWidth = s * 0.014;
      ctx.strokeStyle = pal.hi;
      ctx.stroke();
      break;
    }

    case 'architect_seal': {
      // Octagonal architectural frame + golden ratio arcs
      const r = s * 0.30;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = pal.ink;
      ctx.fill();
      ctx.lineWidth = s * 0.022;
      ctx.strokeStyle = gradMain;
      ctx.stroke();

      // Concentric calibrated rings + rotated square
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = gradVert;
      ctx.lineWidth = s * 0.012;
      ctx.strokeRect(-s * 0.16, -s * 0.16, s * 0.32, s * 0.32);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.145, 0, Math.PI * 2);
      ctx.lineWidth = s * 0.01;
      ctx.strokeStyle = pal.hi;
      ctx.stroke();

      ctx.font = `700 ${Math.round(s * 0.17)}px "Cormorant Garamond", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = gradMain;
      ctx.fillText(spec.monogram, cx, cy + s * 0.01);
      break;
    }

    case 'serpent_sword': {
      // Vertical steel blade
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.36);
      ctx.lineTo(cx + s * 0.032, cy - s * 0.25);
      ctx.lineTo(cx + s * 0.022, cy + s * 0.18);
      ctx.lineTo(cx - s * 0.022, cy + s * 0.18);
      ctx.lineTo(cx - s * 0.032, cy - s * 0.25);
      ctx.closePath();
      ctx.fillStyle = gradVert;
      ctx.fill();
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = s * 0.006;
      ctx.stroke();

      // Crossguard & hilt
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.14, cy + s * 0.17);
      ctx.quadraticCurveTo(cx, cy + s * 0.21, cx + s * 0.14, cy + s * 0.17);
      ctx.lineTo(cx + s * 0.11, cy + s * 0.21);
      ctx.quadraticCurveTo(cx, cy + s * 0.24, cx - s * 0.11, cy + s * 0.21);
      ctx.closePath();
      ctx.fillStyle = gradMain;
      ctx.fill();

      ctx.fillRect(cx - s * 0.014, cy + s * 0.21, s * 0.028, s * 0.12);
      ctx.beginPath();
      ctx.arc(cx, cy + s * 0.35, s * 0.032, 0, Math.PI * 2);
      ctx.fillStyle = gradMain;
      ctx.fill();

      // Coiling metallic serpent S-curve
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.09, cy - s * 0.22);
      ctx.bezierCurveTo(
        cx + s * 0.19,
        cy - s * 0.17,
        cx - s * 0.19,
        cy - s * 0.02,
        cx + s * 0.14,
        cy + s * 0.08,
      );
      ctx.bezierCurveTo(
        cx + s * 0.04,
        cy + s * 0.14,
        cx - s * 0.10,
        cy + s * 0.10,
        cx - s * 0.06,
        cy + s * 0.02,
      );
      ctx.lineWidth = s * 0.036;
      ctx.strokeStyle = gradMain;
      ctx.stroke();
      ctx.lineWidth = s * 0.012;
      ctx.strokeStyle = pal.hi;
      ctx.stroke();
      break;
    }

    case 'laurel_monogram': {
      // Paired sculpted laurel branches curving around medallion
      [-1, 1].forEach((side) => {
        for (let i = 0; i < 8; i++) {
          const t = i / 7;
          const ang = Math.PI * 0.62 - t * Math.PI * 0.92;
          const lx = cx + side * Math.sin(ang) * s * 0.25;
          const ly = cy + Math.cos(ang) * s * 0.25;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(side * (-ang + 0.55));
          ctx.beginPath();
          ctx.ellipse(0, 0, s * 0.024, s * 0.056, 0, 0, Math.PI * 2);
          ctx.fillStyle = i % 2 === 0 ? gradMain : pal.hi;
          ctx.fill();
          ctx.strokeStyle = pal.lo;
          ctx.lineWidth = s * 0.005;
          ctx.stroke();
          ctx.restore();
        }
      });

      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = pal.ink;
      ctx.fill();
      ctx.lineWidth = s * 0.016;
      ctx.strokeStyle = gradMain;
      ctx.stroke();

      ctx.font = `700 ${Math.round(s * 0.145)}px "Cormorant Garamond", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = gradVert;
      ctx.fillText(spec.monogram, cx, cy + s * 0.008);
      break;
    }

    case 'celestial_astrolabe': {
      // Tilted elliptical orbital bands + central sun core
      [0.36, -0.36, 0.98, -0.98].forEach((tilt, idx) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tilt);
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.34, s * (0.11 + (idx % 2) * 0.05), 0, 0, Math.PI * 2);
        ctx.lineWidth = s * 0.014;
        ctx.strokeStyle = idx % 2 === 0 ? gradMain : pal.hi;
        ctx.stroke();
        ctx.restore();
      });

      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.125, 0, Math.PI * 2);
      ctx.fillStyle = gradMain;
      ctx.fill();
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = s * 0.008;
      ctx.stroke();

      ctx.font = `700 ${Math.round(s * 0.12)}px "Cormorant Garamond", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.ink;
      ctx.fillText(spec.monogram, cx, cy + s * 0.005);
      break;
    }

    case 'falcon_insignia': {
      // Geometric aerodynamic swept-wing falcon silhouette
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy + s * 0.18);
        ctx.lineTo(cx + side * s * 0.39, cy - s * 0.22);
        ctx.lineTo(cx + side * s * 0.31, cy - s * 0.04);
        ctx.lineTo(cx + side * s * 0.35, cy - s * 0.02);
        ctx.lineTo(cx + side * s * 0.22, cy + s * 0.09);
        ctx.lineTo(cx + side * s * 0.07, cy + s * 0.25);
        ctx.closePath();
        ctx.fillStyle = gradMain;
        ctx.fill();
        ctx.strokeStyle = pal.rim;
        ctx.lineWidth = s * 0.007;
        ctx.stroke();
      });

      // Falcon center crest diamond
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.32);
      ctx.lineTo(cx + s * 0.075, cy - s * 0.10);
      ctx.lineTo(cx, cy + s * 0.29);
      ctx.lineTo(cx - s * 0.075, cy - s * 0.10);
      ctx.closePath();
      ctx.fillStyle = pal.ink;
      ctx.fill();
      ctx.lineWidth = s * 0.016;
      ctx.strokeStyle = pal.hi;
      ctx.stroke();
      break;
    }

    case 'gothic_cross_emblem': {
      // Faceted heirloom chrome relic cross + octagonal halo
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.23, 0, Math.PI * 2);
      ctx.lineWidth = s * 0.016;
      ctx.strokeStyle = gradMain;
      ctx.stroke();

      const arm = s * 0.30;
      const flare = s * 0.095;
      const neck = s * 0.042;
      ctx.beginPath();
      ctx.moveTo(cx - flare, cy - arm);
      ctx.lineTo(cx + flare, cy - arm);
      ctx.lineTo(cx + neck, cy - neck);
      ctx.lineTo(cx + arm, cy - flare);
      ctx.lineTo(cx + arm, cy + flare);
      ctx.lineTo(cx + neck, cy + neck);
      ctx.lineTo(cx + flare, cy + arm);
      ctx.lineTo(cx - flare, cy + arm);
      ctx.lineTo(cx - neck, cy + neck);
      ctx.lineTo(cx - arm, cy + flare);
      ctx.lineTo(cx - arm, cy - flare);
      ctx.lineTo(cx - neck, cy - neck);
      ctx.closePath();
      ctx.fillStyle = gradMain;
      ctx.fill();
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = s * 0.008;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.085, 0, Math.PI * 2);
      ctx.fillStyle = pal.ink;
      ctx.fill();
      ctx.lineWidth = s * 0.012;
      ctx.strokeStyle = pal.hi;
      ctx.stroke();

      ctx.font = `700 ${Math.round(s * 0.08)}px "Cormorant Garamond", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.hi;
      ctx.fillText(spec.monogram, cx, cy + s * 0.005);
      break;
    }
  }

  drawMicroCaption(ctx, spec.subtitle, cx, s * 0.885, s, pal);
  ctx.restore();
}
