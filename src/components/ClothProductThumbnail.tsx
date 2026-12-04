import { useEffect, useState } from 'react';
import {
  getClothMockupSliceUrl,
  hasPhotoClothMockup,
  subscribePhotoMockupsReady,
} from '../data/photoClothAssets';
import type { GarmentColor, GarmentType } from '../types/studio';
import { GarmentSilhouetteIcon } from './GarmentSilhouetteIcon';

interface ClothProductThumbnailProps {
  garment: GarmentType;
  color?: GarmentColor;
  side?: 'front' | 'back';
  className?: string;
  iconClassName?: string;
  alt?: string;
}

export function ClothProductThumbnail({
  garment,
  color = 'black',
  side = 'front',
  className = 'w-full h-full object-cover rounded-lg',
  iconClassName = 'w-5 h-5 shrink-0',
  alt,
}: ClothProductThumbnailProps) {
  const [, setReadyTick] = useState(0);

  useEffect(() => {
    if (!hasPhotoClothMockup(garment)) return;
    return subscribePhotoMockupsReady(() => setReadyTick((n) => n + 1));
  }, [garment]);

  if (hasPhotoClothMockup(garment)) {
    const sliceUrl = getClothMockupSliceUrl(garment, color, side, 240);
    if (sliceUrl) {
      return (
        <img
          src={sliceUrl}
          alt={alt ?? `${color} ${garment}`}
          className={className}
        />
      );
    }
  }

  return <GarmentSilhouetteIcon garment={garment} className={iconClassName} />;
}
