import type { GarmentColor } from '../types/studio';
import type { DesignCategory, DesignCollection, PrintFinish } from './designs';

export interface PhotoDropDesignSpec {
  number: number;
  name: string;
  slug: string;
  styleTitle: string;
  collection: Exclude<DesignCollection, 'all'>;
  category: Exclude<DesignCategory, 'all'>;
  finish: PrintFinish;
  variant: 'laboratory_99' | 'craft_sleeve' | 'pixel_cubes';
}

export const PHOTO_DROP_SPECS: PhotoDropDesignSpec[] = [
  {
    number: 151,
    name: 'Laboratory 99 Varsity',
    slug: 'laboratory-99-varsity',
    styleTitle: 'Photo Drop · Script & Red 99 Chest',
    collection: 'drop',
    category: 'street',
    finish: 'embossed',
    variant: 'laboratory_99',
  },
  {
    number: 152,
    name: 'Craft Block Sleeve',
    slug: 'craft-block-sleeve',
    styleTitle: 'Photo Drop · Metallic Pixel Wordmark',
    collection: 'drop',
    category: 'typography',
    finish: 'metallic',
    variant: 'craft_sleeve',
  },
  {
    number: 153,
    name: 'Pixel Creeper Tiles',
    slug: 'pixel-creeper-tiles',
    styleTitle: 'Photo Drop · Cube Block Badges',
    collection: 'drop',
    category: 'geometric',
    finish: 'satin',
    variant: 'pixel_cubes',
  },
];

function drawPixelCreeperSquare(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  boxSize: number,
  angleRad: number,
  strokeInk: string,
  fillMid: string,
  accentDark: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);

  const half = boxSize / 2;
  ctx.fillStyle = fillMid;
  ctx.strokeStyle = strokeInk;
  ctx.lineWidth = Math.max(2, boxSize * 0.06);
  ctx.fillRect(-half, -half, boxSize, boxSize);
  ctx.strokeRect(-half, -half, boxSize, boxSize);

  const inner = boxSize * 0.8;
  ctx.strokeRect(-inner / 2, -inner / 2, inner, inner);

  // Classic 8x8 stylized creeper / voxel grid cutouts
  const unit = (boxSize * 0.62) / 6;
  const ox = -unit * 3;
  const oy = -unit * 3;
  ctx.fillStyle = accentDark;
  // Two eyes
  ctx.fillRect(ox + unit * 0.6, oy + unit * 1, unit * 1.6, unit * 1.6);
  ctx.fillRect(ox + unit * 3.8, oy + unit * 1, unit * 1.6, unit * 1.6);
  // Center bridge + mouth
  ctx.fillRect(ox + unit * 2.2, oy + unit * 2.5, unit * 1.6, unit * 1.7);
  ctx.fillRect(ox + unit * 1.4, oy + unit * 3.3, unit * 3.2, unit * 1.4);
  ctx.fillRect(ox + unit * 1.4, oy + unit * 4.4, unit * 1.0, unit * 1.1);
  ctx.fillRect(ox + unit * 3.6, oy + unit * 4.4, unit * 1.0, unit * 1.1);

  ctx.restore();
}

/**
 * Renders transparent RGBA cutouts faithfully recreated from the user's attached
 * street shirt & pixel sleeve photos — zero background fill.
 */
export function renderPhotoDropDesign(
  ctx: CanvasRenderingContext2D,
  size: number,
  spec: PhotoDropDesignSpec,
  clothColor: GarmentColor,
): void {
  const s = size;
  const cx = s * 0.5;
  const cy = s * 0.5;

  const primaryInk = clothColor === 'black' ? '#F7F7F2' : '#14151B';
  const keylineInk = clothColor === 'black' ? '#F5F5F0' : '#111216';
  const crimson = '#DC2626';
  const crimsonDeep = '#991B1B';

  ctx.save();
  ctx.clearRect(0, 0, s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (spec.variant === 'laboratory_99') {
    // Upper-left white italic brush "Laboratory" script
    ctx.save();
    ctx.translate(s * 0.34, s * 0.27);
    ctx.rotate(-0.07);
    ctx.font = `italic 700 ${Math.round(s * 0.088)}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = s * 0.012;
    ctx.strokeStyle = clothColor === 'black' ? '#121318' : 'rgba(255,255,255,0.85)';
    ctx.strokeText('Laboratory', 0, 0);
    ctx.fillStyle = primaryInk;
    ctx.fillText('Laboratory', 0, 0);
    ctx.restore();

    // Bold crimson varsity athletic "99" with crisp white/obsidian outer outline
    ctx.save();
    ctx.translate(cx, s * 0.57);
    ctx.rotate(-0.04);
    ctx.font = `900 ${Math.round(s * 0.48)}px "Outfit", "Arial Black", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Outer white / obsidian varsity outline
    ctx.lineWidth = s * 0.056;
    ctx.strokeStyle = keylineInk;
    ctx.strokeText('99', 0, 0);

    // Rich crimson fill gradient
    const numGrad = ctx.createLinearGradient(0, -s * 0.24, 0, s * 0.24);
    numGrad.addColorStop(0, '#EF4444');
    numGrad.addColorStop(0.55, crimson);
    numGrad.addColorStop(1, crimsonDeep);
    ctx.fillStyle = numGrad;
    ctx.fillText('99', 0, 0);

    // Subtle inner bevel hairline
    ctx.lineWidth = s * 0.01;
    ctx.strokeStyle =
      clothColor === 'black'
        ? 'rgba(255,255,255,0.36)'
        : 'rgba(17,18,22,0.28)';
    ctx.strokeText('99', 0, 0);
    ctx.restore();
  } else if (spec.variant === 'craft_sleeve') {
    // Diagonal metallic outlined blocky MINECRAFT sleeve graphic + pixel cubes
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(0.24);

    // Upper right floating creeper cube
    drawPixelCreeperSquare(
      ctx,
      s * 0.14,
      -s * 0.21,
      s * 0.16,
      0.34,
      clothColor === 'black' ? '#D4D9E3' : '#1E222D',
      clothColor === 'black' ? '#2A2E3A' : '#CBD1DC',
      clothColor === 'black' ? '#ECEFF4' : '#111216',
    );

    // Lower trailing creeper cube
    drawPixelCreeperSquare(
      ctx,
      -s * 0.17,
      s * 0.23,
      s * 0.145,
      -0.28,
      clothColor === 'black' ? '#D4D9E3' : '#1E222D',
      clothColor === 'black' ? '#252935' : '#D5DBE5',
      clothColor === 'black' ? '#ECEFF4' : '#111216',
    );

    // Blocky arched wordmark strip
    ctx.font = `900 ${Math.round(s * 0.135)}px "Outfit", "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Outer metallic halo stroke
    ctx.lineWidth = s * 0.032;
    ctx.strokeStyle = clothColor === 'black' ? '#B9C0CC' : '#181A22';
    ctx.strokeText('MINECRAFT', 0, 0, s * 0.86);

    // Inner brushed steel fill
    const steelGrad = ctx.createLinearGradient(0, -s * 0.09, 0, s * 0.09);
    if (clothColor === 'black') {
      steelGrad.addColorStop(0, '#6B7280');
      steelGrad.addColorStop(0.5, '#374151');
      steelGrad.addColorStop(1, '#1F2937');
    } else {
      steelGrad.addColorStop(0, '#4B5563');
      steelGrad.addColorStop(0.5, '#1F2937');
      steelGrad.addColorStop(1, '#111827');
    }
    ctx.fillStyle = steelGrad;
    ctx.fillText('MINECRAFT', 0, 0, s * 0.86);

    // Crisp rim highlight
    ctx.lineWidth = s * 0.008;
    ctx.strokeStyle = clothColor === 'black' ? '#F3F4F6' : '#E5E7EB';
    ctx.strokeText('MINECRAFT', 0, 0, s * 0.86);

    // Signature curved lower underline accent from sleeve photo
    ctx.strokeStyle = clothColor === 'black' ? '#D1D5DB' : '#1F2937';
    ctx.lineWidth = s * 0.012;
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, s * 0.11);
    ctx.quadraticCurveTo(0, s * 0.15, s * 0.36, s * 0.105);
    ctx.stroke();

    ctx.restore();
  } else {
    // Stacked trio of pixel creeper & block tiles
    const inkStroke = clothColor === 'black' ? '#E2E6EE' : '#14151B';
    const tileFill = clothColor === 'black' ? '#252934' : '#E5E7EB';
    const tileInner = clothColor === 'black' ? '#F3F4F6' : '#111216';

    drawPixelCreeperSquare(ctx, s * 0.36, s * 0.28, s * 0.25, -0.22, inkStroke, tileFill, tileInner);
    drawPixelCreeperSquare(ctx, s * 0.62, s * 0.49, s * 0.27, 0.24, inkStroke, tileFill, tileInner);
    drawPixelCreeperSquare(ctx, s * 0.38, s * 0.72, s * 0.24, -0.16, inkStroke, tileFill, tileInner);
  }

  ctx.restore();
}
