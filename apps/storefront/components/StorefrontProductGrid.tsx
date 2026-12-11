import { getTranslations } from 'next-intl/server';
import {
  GARMENT_MODEL_REGISTRY,
  type GarmentCategoryId,
  type GarmentTypeId,
} from '@ascent/garment-engine';
import {
  StorefrontProductGridClient,
  type ProductCategoryTab,
  type ProductGridItem,
} from './StorefrontProductGridClient';

const CATEGORY_ORDER: Array<'all' | GarmentCategoryId> = [
  'all',
  'summer',
  'winter',
  'football',
  'basketball',
  'caps',
  'accessories',
];

export async function StorefrontProductGrid() {
  const t = await getTranslations('catalog');
  const garmentNames = await getTranslations('poc.garments');
  const categoryNames = await getTranslations('poc.categories');
  const garmentIds = Object.keys(GARMENT_MODEL_REGISTRY) as GarmentTypeId[];

  const items: ProductGridItem[] = garmentIds.map((id) => ({
    id,
    category: GARMENT_MODEL_REGISTRY[id].category,
    name: garmentNames(id),
    basePriceUsd: (GARMENT_MODEL_REGISTRY[id].basePriceUsdCents / 100).toFixed(0),
  }));

  const categories: ProductCategoryTab[] = CATEGORY_ORDER.map((id) => ({
    id,
    label: categoryNames(id),
  }));

  return (
    <StorefrontProductGridClient
      items={items}
      categories={categories}
      labels={{
        ariaLabel: t('title'),
        madeForYou: t('madeForYou'),
        atelierCollection: t('atelierCollection'),
        from: t('from'),
        cardDescription: t('cardDescription'),
        viewPiece: t('viewPiece'),
      }}
    />
  );
}
