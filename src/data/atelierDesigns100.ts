import type { GarmentColor } from '../types/studio';

export type Atelier100Collection = 'street51' | 'cyber76' | 'botanical101' | 'heritage126';
export type Atelier100Category = 'featured' | 'street' | 'emblem' | 'geometric' | 'typography' | 'botanical';
export type Atelier100Finish = 'metallic' | 'embossed' | 'satin';

export interface Atelier100Spec {
  number: number;
  name: string;
  styleTitle: string;
  collection: Atelier100Collection;
  category: Atelier100Category;
  finish: Atelier100Finish;
  accentColor: string;
  secondaryColor: string;
  motif: number;
  seed: number;
  codeTag: string;
}

const STREET_NAMES = [
  'Voxel Crest', 'Block District', 'Pixel Strike', 'Gridlock Armor', 'Heavyweight 84',
  'Nocturne Cube', 'Arcade Monolith', 'Concrete Pulse', 'Oversized Lab', 'Steel Matrix',
  'Neon District', 'Studio Drop X', 'Shadow Glyph', 'Metro Shard', 'Kinetic Core',
  'Urban Relic', 'Cipher Shield', 'Midnight Grid', 'Raw Jersey', 'Cobalt Signal',
  'Tarmac Star', 'Vector Frame', 'Static Horizon', 'Craftsman Seal', 'Subway Emblem',
];

const CYBER_NAMES = [
  'Chrome Halo', 'Orbital Wing', 'Prism Core', 'Titanium Arc', 'Binary Lotus',
  'Hyperion Blade', 'Aero Spire', 'Flux Compass', 'Sonar Horizon', 'Alloy Crescent',
  'Cyber Serpent', 'Quicksilver Eye', 'Phase Shifter', 'Nova Delta', 'Machined Crest',
  'Vertex Crown', 'Pulse Reactor', 'Aether Ring', 'Helios Ray', 'Obsidian Prism',
  'Orbit Lock', 'Laser Rune', 'Silver Wing', 'Mirror Lattice', 'Circuit Falcon',
];

const BOTANICAL_NAMES = [
  'Ink Sakura', 'Thorn Crown', 'Wild Agave', 'Crane Horizon', 'Storm Wave',
  'Monsoon Leaf', 'Koi Spiral', 'Cedar Silhouette', 'Alpine Ridge', 'Sunburst Fern',
  'Moonlit Lotus', 'Viper Orchid', 'Bonsai Frame', 'Tidepool Seal', 'Desert Sun',
  'Canyon Peak', 'Midnight Poppy', 'Bamboo Axis', 'Coral Lattice', 'Solstice Bloom',
  'Pine Summit', 'Willow Arch', 'Flora Sigil', 'Ginkgo Cut', 'Eucalyptus Mark',
];

const HERITAGE_NAMES = [
  'Atelier Sovereign', 'Royal Axis', 'Nordic Star', 'Foundry Stamp', 'Maison Crest',
  'Archival Scroll', 'Satin Seal', 'Vault Key', 'Monarch Dagger', 'Legacy Pillar',
  'Compass North', 'Crown Numeral', 'Studio Proof', 'Guild Shield', 'Velvet Emblem',
  'Heraldic Flame', 'Noir Atelier', 'Grand Reserve', 'Chronicle Mark', 'Signet Gold',
  'Crafted Edition', 'Atelier Ribbon', 'Double Diamond', 'Imperial Arch', 'Prime Meridian',
];

const BLACK_ACCENTS = ['#D4AF37', '#F5F4EE', '#60A5FA', '#EF4444', '#A7F3D0', '#F59E0B'];
const WHITE_ACCENTS = ['#111216', '#9A7418', '#1D4ED8', '#B91C1C', '#0F766E', '#7C2D12'];

function buildSpecs(): Atelier100Spec[] {
  const list: Atelier100Spec[] = [];

  for (let i = 0; i < 25; i++) {
    const num = 51 + i;
    list.push({
      number: num,
      name: STREET_NAMES[i],
      styleTitle: 'Zero-BG Streetwear Print',
      collection: 'street51',
      category: i % 3 === 0 ? 'street' : i % 3 === 1 ? 'typography' : 'featured',
      finish: i % 2 === 0 ? 'embossed' : 'satin',
      accentColor: BLACK_ACCENTS[i % BLACK_ACCENTS.length],
      secondaryColor: WHITE_ACCENTS[i % WHITE_ACCENTS.length],
      motif: i % 6,
      seed: num * 17,
      codeTag: `ST-${num}`,
    });
  }

  for (let i = 0; i < 25; i++) {
    const num = 76 + i;
    list.push({
      number: num,
      name: CYBER_NAMES[i],
      styleTitle: 'Chrome & Geometric Plate',
      collection: 'cyber76',
      category: i % 2 === 0 ? 'geometric' : 'emblem',
      finish: 'metallic',
      accentColor: BLACK_ACCENTS[(i + 2) % BLACK_ACCENTS.length],
      secondaryColor: WHITE_ACCENTS[(i + 2) % WHITE_ACCENTS.length],
      motif: 6 + (i % 6),
      seed: num * 23,
      codeTag: `CY-${num}`,
    });
  }

  for (let i = 0; i < 25; i++) {
    const num = 101 + i;
    list.push({
      number: num,
      name: BOTANICAL_NAMES[i],
      styleTitle: 'Isolated Ink & Botanical',
      collection: 'botanical101',
      category: 'botanical',
      finish: 'satin',
      accentColor: BLACK_ACCENTS[(i + 4) % BLACK_ACCENTS.length],
      secondaryColor: WHITE_ACCENTS[(i + 4) % WHITE_ACCENTS.length],
      motif: 12 + (i % 6),
      seed: num * 31,
      codeTag: `BT-${num}`,
    });
  }

  for (let i = 0; i < 25; i++) {
    const num = 126 + i;
    list.push({
      number: num,
      name: HERITAGE_NAMES[i],
      styleTitle: 'Atelier Crest & Typography',
      collection: 'heritage126',
      category: i % 2 === 0 ? 'emblem' : 'typography',
      finish: i % 2 === 0 ? 'metallic' : 'embossed',
      accentColor: BLACK_ACCENTS[(i + 1) % BLACK_ACCENTS.length],
      secondaryColor: WHITE_ACCENTS[(i + 1) % WHITE_ACCENTS.length],
      motif: 18 + (i % 6),
      seed: num * 37,
      codeTag: `HR-${num}`,
    });
  }

  return list;
}

export const ATELIER_100_SPECS: Atelier100Spec[] = buildSpecs();

/**
 * Deterministic transparent RGBA Canvas renderer for Designs #51–#150.
 * Zero box backgrounds — all ink floats cleanly on any fabric, phone case, or lighter.
 */
export function renderAtelier100Design(
  ctx: CanvasRenderingContext2D,
  size: number,
  spec: Atelier100Spec,
  clothColor: GarmentColor,
): void {
  const s = size;
  const cx = s * 0.5;
  const cy = s * 0.5;
  const primary = clothColor === 'black' ? '#F5F4EE' : '#111216';
  const accent = clothColor === 'black' ? spec.accentColor : spec.secondaryColor;
  const muted = clothColor === 'black' ? 'rgba(245,244,238,0.48)' : 'rgba(17,18,22,0.42)';

  ctx.save();
  ctx.clearRect(0, 0, s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const rot = ((spec.seed % 7) - 3) * 0.04;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.translate(-cx, -cy);

  const family = Math.floor(spec.motif / 6);
  const variant = spec.motif % 6;

  if (family === 0) {
    // Streetwear / Voxel Block & Bold Graphic Plates (#51-#75)
    const unit = s * 0.082;
    const cols = 5;
    const rows = 4;
    const startX = cx - (cols * unit) / 2;
    const startY = cy - (rows * unit) / 2 - s * 0.04;

    if (variant % 2 === 0) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const hash = (spec.seed + r * 11 + c * 7) % 5;
          if (hash === 0) continue;
          ctx.fillStyle = hash === 1 ? accent : primary;
          ctx.fillRect(
            startX + c * unit + 2,
            startY + r * unit + 2,
            unit - 4,
            unit - 4,
          );
        }
      }
    } else {
      ctx.strokeStyle = primary;
      ctx.lineWidth = s * 0.022;
      ctx.strokeRect(s * 0.16, s * 0.22, s * 0.68, s * 0.42);
      ctx.fillStyle = accent;
      for (let b = 0; b < 5; b++) {
        const bw = s * (0.04 + ((spec.seed + b * 3) % 4) * 0.015);
        ctx.fillRect(s * (0.22 + b * 0.115), s * 0.29, bw, s * 0.26);
      }
    }

    // Crisp streetwear label
    ctx.fillStyle = accent;
    ctx.font = `800 ${Math.round(s * 0.095)}px Outfit, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.name.toUpperCase(), cx, s * 0.75, s * 0.78);

    ctx.fillStyle = muted;
    ctx.font = `700 ${Math.round(s * 0.045)}px "JetBrains Mono", monospace`;
    ctx.fillText(`ASCENT DROP // ${spec.number}`, cx, s * 0.85, s * 0.7);
  } else if (family === 1) {
    // Cyber & Chrome Symmetry (#76-#100)
    const rings = 2 + (variant % 3);
    ctx.strokeStyle = primary;
    ctx.lineWidth = s * 0.014;
    for (let r = 0; r < rings; r++) {
      const rad = s * (0.14 + r * 0.095);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0.25 * r, Math.PI * 1.65 + 0.25 * r);
      ctx.stroke();
    }

    // Precision crosshairs & radial spikes
    const spokes = 4 + (variant % 4) * 2;
    ctx.strokeStyle = accent;
    ctx.lineWidth = s * 0.016;
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * Math.PI * 2 + (spec.seed % 5) * 0.12;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * s * 0.09, cy + Math.sin(a) * s * 0.09);
      ctx.lineTo(cx + Math.cos(a) * s * 0.37, cy + Math.sin(a) * s * 0.37);
      ctx.stroke();
    }

    // Chrome diamond center
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.14);
    ctx.lineTo(cx + s * 0.1, cy);
    ctx.lineTo(cx, cy + s * 0.14);
    ctx.lineTo(cx - s * 0.1, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = primary;
    ctx.font = `700 ${Math.round(s * 0.046)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(`#${spec.number} ${spec.name.toUpperCase()}`, cx, s * 0.90, s * 0.82);
  } else if (family === 2) {
    // Botanical & Ink Wash (#101-#125)
    ctx.strokeStyle = accent;
    ctx.lineWidth = s * 0.022;
    ctx.beginPath();
    ctx.arc(cx, cy * 0.92, s * 0.26, Math.PI * 0.18, Math.PI * 1.88);
    ctx.stroke();

    // Organic leaf / ridge strokes
    const leaves = 5 + (variant % 4);
    for (let l = 0; l < leaves; l++) {
      const t = l / Math.max(1, leaves - 1);
      const lx = cx + Math.sin(t * Math.PI - 1.1) * s * 0.18;
      const ly = s * 0.72 - t * s * 0.44;
      const side = l % 2 === 0 ? 1 : -1;
      ctx.fillStyle = l % 3 === 0 ? accent : primary;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * (0.45 + (variant % 3) * 0.15));
      ctx.beginPath();
      ctx.ellipse(side * s * 0.06, 0, s * 0.085, s * 0.028, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Central stem
    ctx.strokeStyle = primary;
    ctx.lineWidth = s * 0.015;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.03, s * 0.76);
    ctx.quadraticCurveTo(cx + s * 0.06, cy, cx - s * 0.01, s * 0.24);
    ctx.stroke();

    ctx.fillStyle = primary;
    ctx.font = `700 ${Math.round(s * 0.072)}px Outfit, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(spec.name, cx, s * 0.88, s * 0.8);
  } else {
    // Heritage Crests & Marks (#126-#150)
    ctx.strokeStyle = accent;
    ctx.lineWidth = s * 0.022;
    ctx.beginPath();
    ctx.moveTo(cx, s * 0.14);
    ctx.lineTo(s * 0.80, s * 0.26);
    ctx.quadraticCurveTo(s * 0.78, s * 0.62, cx, s * 0.78);
    ctx.quadraticCurveTo(s * 0.22, s * 0.62, s * 0.20, s * 0.26);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = primary;
    ctx.lineWidth = s * 0.01;
    ctx.beginPath();
    ctx.moveTo(cx, s * 0.20);
    ctx.lineTo(s * 0.73, s * 0.30);
    ctx.quadraticCurveTo(s * 0.71, s * 0.58, cx, s * 0.71);
    ctx.quadraticCurveTo(s * 0.29, s * 0.58, s * 0.27, s * 0.30);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = primary;
    ctx.font = `800 ${Math.round(s * 0.16)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${spec.number}`, cx, cy * 0.92);

    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.round(s * 0.064)}px Outfit, sans-serif`;
    ctx.fillText(spec.name.toUpperCase(), cx, s * 0.86, s * 0.82);
  }

  ctx.restore();
}
