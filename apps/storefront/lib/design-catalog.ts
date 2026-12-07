export type DesignCategoryId =
  | 'all'
  | 'brand'
  | 'mythic'
  | 'neon'
  | 'sports'
  | 'gaming'
  | 'japanese'
  | 'retro'
  | 'gothic'
  | 'scifi'
  | 'street';

export interface DemoDesignItem {
  id: string;
  label: string;
  category: Exclude<DesignCategoryId, 'all'>;
  artworkSrc: string;
  blendScreenOnDark?: boolean;
}

const CATEGORY_RANGES: Array<{ category: Exclude<DesignCategoryId, 'all'>; labelPrefix: string }> = [
  { category: 'brand', labelPrefix: 'Ascent Brand' },
  { category: 'mythic', labelPrefix: 'Mythic & Art' },
  { category: 'neon', labelPrefix: 'Neon & Cyber' },
  { category: 'sports', labelPrefix: 'Fitness & Sports' },
  { category: 'gaming', labelPrefix: 'Gaming & Fantasy' },
  { category: 'japanese', labelPrefix: 'Japanese Ink' },
  { category: 'retro', labelPrefix: 'Retro & Travel' },
  { category: 'gothic', labelPrefix: 'Dark & Gothic' },
  { category: 'scifi', labelPrefix: 'Sci-Fi & Abstract' },
  { category: 'street', labelPrefix: 'Street & Culture' },
];

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const VECTOR_STUDIO_DESIGNS: DemoDesignItem[] = [
  {
    id: 'ascent-03',
    label: '#03 Crowned Lion Crest',
    category: 'brand',
    artworkSrc: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><circle cx="128" cy="128" r="96" fill="none" stroke="#D4AF37" stroke-width="8"/><path d="M68 112 L88 76 L112 100 L128 66 L144 100 L168 76 L188 112 Z" fill="#D4AF37"/><path d="M84 128 H172 L156 176 L128 192 L100 176 Z" fill="#F5F4EE"/><text x="128" y="220" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="700" fill="#D4AF37" letter-spacing="4">ASCENT 03</text></svg>',
    ),
  },
  {
    id: 'ascent-10',
    label: '#10 Apex Triangle A',
    category: 'brand',
    artworkSrc: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><polygon points="128,34 220,196 180,196 128,104 76,196 36,196" fill="#F5F4EE"/><polygon points="128,128 160,186 96,186" fill="#D4AF37"/><text x="128" y="226" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="700" fill="#D4AF37" letter-spacing="5">APEX 10</text></svg>',
    ),
  },
  {
    id: 'ascent-41',
    label: '#41 Monochrome Atelier',
    category: 'brand',
    artworkSrc: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect x="44" y="34" width="168" height="188" rx="84" fill="none" stroke="#F5F4EE" stroke-width="6"/><rect x="58" y="48" width="140" height="160" rx="70" fill="none" stroke="#D4AF37" stroke-width="3"/><text x="128" y="122" text-anchor="middle" font-family="serif" font-size="42" font-weight="700" fill="#F5F4EE">41</text><text x="128" y="156" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="600" fill="#D4AF37" letter-spacing="4">ATELIER</text></svg>',
    ),
  },
];

const SHEET_DESIGNS: DemoDesignItem[] = Array.from({ length: 100 }, (_, i) => {
  const num = i + 1;
  const bucket = CATEGORY_RANGES[Math.floor(i / 10)] ?? { category: 'brand' as const, labelPrefix: 'Ascent Brand' };
  const padded = String(num).padStart(3, '0');
  return {
    id: `pack-${padded}`,
    label: `#${num} ${bucket.labelPrefix}`,
    category: bucket.category,
    artworkSrc: `/images/designs/${padded}.jpg`,
    blendScreenOnDark: true,
  };
});

export const DEMO_DESIGN_CATALOG: DemoDesignItem[] = [
  ...VECTOR_STUDIO_DESIGNS,
  ...SHEET_DESIGNS,
];
