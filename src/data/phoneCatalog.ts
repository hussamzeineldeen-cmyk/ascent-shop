export type PhoneBrandId =
  | 'apple'
  | 'samsung'
  | 'xiaomi'
  | 'redmi'
  | 'google'
  | 'oneplus'
  | 'oppo'
  | 'huawei'
  | 'honor'
  | 'vivo'
  | 'motorola'
  | 'other';

export type PhoneFormFactor = 'bar' | 'flip' | 'fold';

export type PhoneCameraLayout =
  | 'iphone_triangle'
  | 'visor_bar'
  | 'vertical_stack'
  | 'circle_halo';

export interface PhoneBrandGroup {
  id: PhoneBrandId;
  label: string;
  count: number;
}

export interface PhoneCaseModel {
  id: string;
  brand: PhoneBrandId;
  name: string;
  formFactor: PhoneFormFactor;
  cameraLayout: PhoneCameraLayout;
  widthScale: number;
  heightScale: number;
  cornerRadius: number;
  lensCount: number;
  isTriFold?: boolean;
}

export const DEFAULT_PHONE_MODEL_ID = 'iphone-17-pro-max';

export const PHONE_BRANDS: PhoneBrandGroup[] = [
  { id: 'apple', label: 'Apple iPhone', count: 15 },
  { id: 'samsung', label: 'Samsung Galaxy', count: 21 },
  { id: 'xiaomi', label: 'Xiaomi', count: 11 },
  { id: 'redmi', label: 'Redmi', count: 10 },
  { id: 'google', label: 'Google Pixel', count: 11 },
  { id: 'oneplus', label: 'OnePlus', count: 10 },
  { id: 'oppo', label: 'OPPO', count: 12 },
  { id: 'huawei', label: 'Huawei', count: 5 },
  { id: 'honor', label: 'Honor', count: 4 },
  { id: 'vivo', label: 'Vivo', count: 3 },
  { id: 'motorola', label: 'Motorola', count: 10 },
  { id: 'other', label: 'Other brands', count: 16 },
];

export const PHONE_CASE_MODELS: PhoneCaseModel[] = [
  // Apple iPhone (1–15)
  { id: 'iphone-17-pro-max', brand: 'apple', name: 'iPhone 17 Pro Max', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 1.03, heightScale: 1.03, cornerRadius: 0.115, lensCount: 3 },
  { id: 'iphone-17-pro', brand: 'apple', name: 'iPhone 17 Pro', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 0.97, heightScale: 0.97, cornerRadius: 0.11, lensCount: 3 },
  { id: 'iphone-17', brand: 'apple', name: 'iPhone 17', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.96, heightScale: 0.97, cornerRadius: 0.11, lensCount: 2 },
  { id: 'iphone-air', brand: 'apple', name: 'iPhone Air', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 0.99, heightScale: 1.01, cornerRadius: 0.115, lensCount: 1 },
  { id: 'iphone-16-pro-max', brand: 'apple', name: 'iPhone 16 Pro Max', formFactor: 'bar', cameraLayout: 'iphone_triangle', widthScale: 1.03, heightScale: 1.03, cornerRadius: 0.115, lensCount: 3 },
  { id: 'iphone-16-pro', brand: 'apple', name: 'iPhone 16 Pro', formFactor: 'bar', cameraLayout: 'iphone_triangle', widthScale: 0.97, heightScale: 0.97, cornerRadius: 0.11, lensCount: 3 },
  { id: 'iphone-16-plus', brand: 'apple', name: 'iPhone 16 Plus', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.02, heightScale: 1.02, cornerRadius: 0.115, lensCount: 2 },
  { id: 'iphone-16', brand: 'apple', name: 'iPhone 16', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.96, heightScale: 0.96, cornerRadius: 0.11, lensCount: 2 },
  { id: 'iphone-16e', brand: 'apple', name: 'iPhone 16e', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.96, heightScale: 0.95, cornerRadius: 0.11, lensCount: 1 },
  { id: 'iphone-15-pro-max', brand: 'apple', name: 'iPhone 15 Pro Max', formFactor: 'bar', cameraLayout: 'iphone_triangle', widthScale: 1.02, heightScale: 1.02, cornerRadius: 0.112, lensCount: 3 },
  { id: 'iphone-15-pro', brand: 'apple', name: 'iPhone 15 Pro', formFactor: 'bar', cameraLayout: 'iphone_triangle', widthScale: 0.96, heightScale: 0.96, cornerRadius: 0.108, lensCount: 3 },
  { id: 'iphone-15-plus', brand: 'apple', name: 'iPhone 15 Plus', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.01, heightScale: 1.01, cornerRadius: 0.112, lensCount: 2 },
  { id: 'iphone-15', brand: 'apple', name: 'iPhone 15', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.96, heightScale: 0.96, cornerRadius: 0.108, lensCount: 2 },
  { id: 'iphone-14-pro-max', brand: 'apple', name: 'iPhone 14 Pro Max', formFactor: 'bar', cameraLayout: 'iphone_triangle', widthScale: 1.02, heightScale: 1.02, cornerRadius: 0.11, lensCount: 3 },
  { id: 'iphone-14-pro', brand: 'apple', name: 'iPhone 14 Pro', formFactor: 'bar', cameraLayout: 'iphone_triangle', widthScale: 0.96, heightScale: 0.96, cornerRadius: 0.108, lensCount: 3 },

  // Samsung Galaxy (16–36)
  { id: 'samsung-s25-ultra', brand: 'samsung', name: 'Samsung Galaxy S25 Ultra', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.03, heightScale: 1.04, cornerRadius: 0.055, lensCount: 4 },
  { id: 'samsung-s25-plus', brand: 'samsung', name: 'Samsung Galaxy S25+', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.01, cornerRadius: 0.095, lensCount: 3 },
  { id: 'samsung-s25', brand: 'samsung', name: 'Samsung Galaxy S25', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.95, heightScale: 0.95, cornerRadius: 0.095, lensCount: 3 },
  { id: 'samsung-s24-ultra', brand: 'samsung', name: 'Samsung Galaxy S24 Ultra', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.04, heightScale: 1.04, cornerRadius: 0.032, lensCount: 4 },
  { id: 'samsung-s24-plus', brand: 'samsung', name: 'Samsung Galaxy S24+', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.01, cornerRadius: 0.095, lensCount: 3 },
  { id: 'samsung-s24', brand: 'samsung', name: 'Samsung Galaxy S24', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.95, heightScale: 0.95, cornerRadius: 0.095, lensCount: 3 },
  { id: 'samsung-s23-ultra', brand: 'samsung', name: 'Samsung Galaxy S23 Ultra', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.04, heightScale: 1.04, cornerRadius: 0.035, lensCount: 4 },
  { id: 'samsung-s23-plus', brand: 'samsung', name: 'Samsung Galaxy S23+', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.0, cornerRadius: 0.095, lensCount: 3 },
  { id: 'samsung-s23', brand: 'samsung', name: 'Samsung Galaxy S23', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.95, heightScale: 0.95, cornerRadius: 0.095, lensCount: 3 },
  { id: 'samsung-a56', brand: 'samsung', name: 'Samsung Galaxy A56', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.095, lensCount: 3 },
  { id: 'samsung-a36', brand: 'samsung', name: 'Samsung Galaxy A36', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.095, lensCount: 3 },
  { id: 'samsung-z-fold7', brand: 'samsung', name: 'Samsung Galaxy Z Fold7', formFactor: 'fold', cameraLayout: 'vertical_stack', widthScale: 1.32, heightScale: 1.0, cornerRadius: 0.065, lensCount: 3 },
  { id: 'samsung-z-fold6', brand: 'samsung', name: 'Samsung Galaxy Z Fold6', formFactor: 'fold', cameraLayout: 'vertical_stack', widthScale: 1.30, heightScale: 0.99, cornerRadius: 0.055, lensCount: 3 },
  { id: 'samsung-z-fold5', brand: 'samsung', name: 'Samsung Galaxy Z Fold5', formFactor: 'fold', cameraLayout: 'vertical_stack', widthScale: 1.28, heightScale: 0.99, cornerRadius: 0.068, lensCount: 3 },
  { id: 'samsung-z-flip7', brand: 'samsung', name: 'Samsung Galaxy Z Flip7', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.02, cornerRadius: 0.095, lensCount: 2 },
  { id: 'samsung-z-flip7-fe', brand: 'samsung', name: 'Samsung Galaxy Z Flip7 FE', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.97, heightScale: 1.01, cornerRadius: 0.095, lensCount: 2 },
  { id: 'samsung-z-flip6', brand: 'samsung', name: 'Samsung Galaxy Z Flip6', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.97, heightScale: 1.01, cornerRadius: 0.095, lensCount: 2 },
  { id: 'samsung-z-flip5', brand: 'samsung', name: 'Samsung Galaxy Z Flip5', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.97, heightScale: 1.01, cornerRadius: 0.095, lensCount: 2 },
  { id: 'samsung-z-flip4', brand: 'samsung', name: 'Samsung Galaxy Z Flip4', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.96, heightScale: 1.0, cornerRadius: 0.095, lensCount: 2 },
  { id: 'samsung-z-flip3', brand: 'samsung', name: 'Samsung Galaxy Z Flip3', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.96, heightScale: 1.0, cornerRadius: 0.095, lensCount: 2 },
  { id: 'samsung-z-flip-5g', brand: 'samsung', name: 'Samsung Galaxy Z Flip 5G', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.96, heightScale: 1.0, cornerRadius: 0.1, lensCount: 2 },

  // Xiaomi (37–47)
  { id: 'xiaomi-17-pro-max', brand: 'xiaomi', name: 'Xiaomi 17 Pro Max', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 1.03, heightScale: 1.03, cornerRadius: 0.105, lensCount: 3 },
  { id: 'xiaomi-17-pro', brand: 'xiaomi', name: 'Xiaomi 17 Pro', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 0.98, heightScale: 0.98, cornerRadius: 0.102, lensCount: 3 },
  { id: 'xiaomi-17', brand: 'xiaomi', name: 'Xiaomi 17', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.97, heightScale: 0.97, cornerRadius: 0.102, lensCount: 3 },
  { id: 'xiaomi-15-ultra', brand: 'xiaomi', name: 'Xiaomi 15 Ultra', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.02, heightScale: 1.03, cornerRadius: 0.1, lensCount: 4 },
  { id: 'xiaomi-15-pro', brand: 'xiaomi', name: 'Xiaomi 15 Pro', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.01, heightScale: 1.02, cornerRadius: 0.1, lensCount: 3 },
  { id: 'xiaomi-15', brand: 'xiaomi', name: 'Xiaomi 15', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.96, heightScale: 0.96, cornerRadius: 0.1, lensCount: 3 },
  { id: 'xiaomi-14-ultra', brand: 'xiaomi', name: 'Xiaomi 14 Ultra', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.02, heightScale: 1.03, cornerRadius: 0.1, lensCount: 4 },
  { id: 'xiaomi-14-pro', brand: 'xiaomi', name: 'Xiaomi 14 Pro', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.01, heightScale: 1.02, cornerRadius: 0.1, lensCount: 3 },
  { id: 'xiaomi-14', brand: 'xiaomi', name: 'Xiaomi 14', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.96, heightScale: 0.96, cornerRadius: 0.1, lensCount: 3 },
  { id: 'xiaomi-mix-flip-2', brand: 'xiaomi', name: 'Xiaomi Mix Flip 2', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.02, cornerRadius: 0.095, lensCount: 2 },
  { id: 'xiaomi-mix-flip', brand: 'xiaomi', name: 'Xiaomi Mix Flip', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.095, lensCount: 2 },

  // Redmi (48–57)
  { id: 'redmi-note-15-pro-plus', brand: 'redmi', name: 'Redmi Note 15 Pro+', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.01, heightScale: 1.03, cornerRadius: 0.1, lensCount: 3 },
  { id: 'redmi-note-15-pro', brand: 'redmi', name: 'Redmi Note 15 Pro', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.1, lensCount: 3 },
  { id: 'redmi-note-15', brand: 'redmi', name: 'Redmi Note 15', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.095, lensCount: 3 },
  { id: 'redmi-note-14-pro-plus', brand: 'redmi', name: 'Redmi Note 14 Pro+', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.01, heightScale: 1.03, cornerRadius: 0.1, lensCount: 3 },
  { id: 'redmi-note-14-pro', brand: 'redmi', name: 'Redmi Note 14 Pro', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.1, lensCount: 3 },
  { id: 'redmi-note-14', brand: 'redmi', name: 'Redmi Note 14', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.095, lensCount: 3 },
  { id: 'redmi-note-13-pro-plus', brand: 'redmi', name: 'Redmi Note 13 Pro+', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.095, lensCount: 3 },
  { id: 'redmi-note-13-pro', brand: 'redmi', name: 'Redmi Note 13 Pro', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.095, lensCount: 3 },
  { id: 'redmi-note-13', brand: 'redmi', name: 'Redmi Note 13', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.095, lensCount: 3 },
  { id: 'redmi-14c', brand: 'redmi', name: 'Redmi 14C', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.03, heightScale: 1.05, cornerRadius: 0.1, lensCount: 2 },

  // Google Pixel (58–68)
  { id: 'pixel-10-pro-xl', brand: 'google', name: 'Google Pixel 10 Pro XL', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 1.03, heightScale: 1.03, cornerRadius: 0.115, lensCount: 3 },
  { id: 'pixel-10-pro', brand: 'google', name: 'Google Pixel 10 Pro', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 0.97, heightScale: 0.97, cornerRadius: 0.11, lensCount: 3 },
  { id: 'pixel-10', brand: 'google', name: 'Google Pixel 10', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 0.97, heightScale: 0.97, cornerRadius: 0.11, lensCount: 2 },
  { id: 'pixel-9-pro-xl', brand: 'google', name: 'Google Pixel 9 Pro XL', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 1.03, heightScale: 1.03, cornerRadius: 0.115, lensCount: 3 },
  { id: 'pixel-9-pro', brand: 'google', name: 'Google Pixel 9 Pro', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 0.97, heightScale: 0.97, cornerRadius: 0.11, lensCount: 3 },
  { id: 'pixel-9', brand: 'google', name: 'Google Pixel 9', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 0.97, heightScale: 0.97, cornerRadius: 0.11, lensCount: 2 },
  { id: 'pixel-8-pro', brand: 'google', name: 'Google Pixel 8 Pro', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 1.02, heightScale: 1.02, cornerRadius: 0.11, lensCount: 3 },
  { id: 'pixel-8', brand: 'google', name: 'Google Pixel 8', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 0.96, heightScale: 0.96, cornerRadius: 0.11, lensCount: 2 },
  { id: 'pixel-8a', brand: 'google', name: 'Google Pixel 8a', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 0.96, heightScale: 0.95, cornerRadius: 0.12, lensCount: 2 },
  { id: 'pixel-9-pro-fold', brand: 'google', name: 'Google Pixel 9 Pro Fold', formFactor: 'fold', cameraLayout: 'visor_bar', widthScale: 1.36, heightScale: 1.0, cornerRadius: 0.085, lensCount: 3 },
  { id: 'pixel-fold', brand: 'google', name: 'Google Pixel Fold', formFactor: 'fold', cameraLayout: 'visor_bar', widthScale: 1.38, heightScale: 0.95, cornerRadius: 0.085, lensCount: 3 },

  // OnePlus (69–78)
  { id: 'oneplus-15', brand: 'oneplus', name: 'OnePlus 15', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.01, heightScale: 1.03, cornerRadius: 0.105, lensCount: 3 },
  { id: 'oneplus-13', brand: 'oneplus', name: 'OnePlus 13', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.02, heightScale: 1.03, cornerRadius: 0.105, lensCount: 3 },
  { id: 'oneplus-13r', brand: 'oneplus', name: 'OnePlus 13R', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.01, heightScale: 1.02, cornerRadius: 0.102, lensCount: 3 },
  { id: 'oneplus-12', brand: 'oneplus', name: 'OnePlus 12', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.01, heightScale: 1.03, cornerRadius: 0.102, lensCount: 3 },
  { id: 'oneplus-12r', brand: 'oneplus', name: 'OnePlus 12R', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.01, heightScale: 1.02, cornerRadius: 0.102, lensCount: 3 },
  { id: 'oneplus-open', brand: 'oneplus', name: 'OnePlus Open', formFactor: 'fold', cameraLayout: 'circle_halo', widthScale: 1.35, heightScale: 0.99, cornerRadius: 0.075, lensCount: 3 },
  { id: 'oneplus-nord-5', brand: 'oneplus', name: 'OnePlus Nord 5', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.098, lensCount: 2 },
  { id: 'oneplus-nord-4', brand: 'oneplus', name: 'OnePlus Nord 4', formFactor: 'bar', cameraLayout: 'visor_bar', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.098, lensCount: 2 },
  { id: 'oneplus-nord-ce5', brand: 'oneplus', name: 'OnePlus Nord CE5', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.098, lensCount: 2 },
  { id: 'oneplus-nord-ce4', brand: 'oneplus', name: 'OnePlus Nord CE4', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.098, lensCount: 2 },

  // OPPO (79–90)
  { id: 'oppo-find-x9-pro', brand: 'oppo', name: 'OPPO Find X9 Pro', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.02, heightScale: 1.03, cornerRadius: 0.105, lensCount: 4 },
  { id: 'oppo-find-x9', brand: 'oppo', name: 'OPPO Find X9', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 0.99, heightScale: 1.0, cornerRadius: 0.102, lensCount: 3 },
  { id: 'oppo-find-x8-pro', brand: 'oppo', name: 'OPPO Find X8 Pro', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.02, heightScale: 1.03, cornerRadius: 0.105, lensCount: 4 },
  { id: 'oppo-find-x8', brand: 'oppo', name: 'OPPO Find X8', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 0.98, heightScale: 0.99, cornerRadius: 0.102, lensCount: 3 },
  { id: 'oppo-reno-14-pro', brand: 'oppo', name: 'OPPO Reno 14 Pro', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.1, lensCount: 3 },
  { id: 'oppo-reno-14', brand: 'oppo', name: 'OPPO Reno 14', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.0, cornerRadius: 0.1, lensCount: 3 },
  { id: 'oppo-reno-13-pro', brand: 'oppo', name: 'OPPO Reno 13 Pro', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.1, lensCount: 3 },
  { id: 'oppo-reno-13', brand: 'oppo', name: 'OPPO Reno 13', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.0, cornerRadius: 0.1, lensCount: 3 },
  { id: 'oppo-a5-pro', brand: 'oppo', name: 'OPPO A5 Pro', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.1, lensCount: 2 },
  { id: 'oppo-a5', brand: 'oppo', name: 'OPPO A5', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.1, lensCount: 2 },
  { id: 'oppo-find-n3-flip', brand: 'oppo', name: 'OPPO Find N3 Flip', formFactor: 'flip', cameraLayout: 'circle_halo', widthScale: 0.98, heightScale: 1.02, cornerRadius: 0.095, lensCount: 3 },
  { id: 'oppo-find-n2-flip', brand: 'oppo', name: 'OPPO Find N2 Flip', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.095, lensCount: 2 },

  // Huawei (91–95)
  { id: 'huawei-pura-80-ultra', brand: 'huawei', name: 'Huawei Pura 80 Ultra', formFactor: 'bar', cameraLayout: 'iphone_triangle', widthScale: 1.01, heightScale: 1.02, cornerRadius: 0.105, lensCount: 3 },
  { id: 'huawei-mate-xt-ultimate', brand: 'huawei', name: 'Huawei Mate XT Ultimate', formFactor: 'fold', cameraLayout: 'circle_halo', widthScale: 1.48, heightScale: 1.01, cornerRadius: 0.06, lensCount: 3, isTriFold: true },
  { id: 'huawei-pocket-2', brand: 'huawei', name: 'Huawei Pocket 2', formFactor: 'flip', cameraLayout: 'circle_halo', widthScale: 0.98, heightScale: 1.02, cornerRadius: 0.098, lensCount: 4 },
  { id: 'huawei-p50-pocket', brand: 'huawei', name: 'Huawei P50 Pocket', formFactor: 'flip', cameraLayout: 'circle_halo', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.098, lensCount: 3 },
  { id: 'huawei-nova-flip', brand: 'huawei', name: 'Huawei Nova Flip', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.098, lensCount: 2 },

  // Honor (96–99)
  { id: 'honor-magic7-pro', brand: 'honor', name: 'Honor Magic7 Pro', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.02, heightScale: 1.02, cornerRadius: 0.105, lensCount: 3 },
  { id: 'honor-magic-v5', brand: 'honor', name: 'Honor Magic V5', formFactor: 'fold', cameraLayout: 'circle_halo', widthScale: 1.34, heightScale: 1.0, cornerRadius: 0.07, lensCount: 3 },
  { id: 'honor-magic-v-flip2', brand: 'honor', name: 'Honor Magic V Flip2', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.02, cornerRadius: 0.095, lensCount: 2 },
  { id: 'honor-magic-v-flip', brand: 'honor', name: 'Honor Magic V Flip', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.095, lensCount: 2 },

  // Vivo (100–102)
  { id: 'vivo-x200-pro', brand: 'vivo', name: 'Vivo X200 Pro', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.02, heightScale: 1.03, cornerRadius: 0.102, lensCount: 3 },
  { id: 'vivo-x200', brand: 'vivo', name: 'Vivo X200', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 0.99, heightScale: 1.0, cornerRadius: 0.1, lensCount: 3 },
  { id: 'vivo-v50', brand: 'vivo', name: 'Vivo V50', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.102, lensCount: 2 },

  // Motorola (103–112)
  { id: 'motorola-razr-60-ultra', brand: 'motorola', name: 'Motorola Razr 60 Ultra', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.02, cornerRadius: 0.1, lensCount: 2 },
  { id: 'motorola-razr-60', brand: 'motorola', name: 'Motorola Razr 60', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.02, cornerRadius: 0.1, lensCount: 2 },
  { id: 'motorola-razr-50-ultra', brand: 'motorola', name: 'Motorola Razr 50 Ultra', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.02, cornerRadius: 0.1, lensCount: 2 },
  { id: 'motorola-razr-50', brand: 'motorola', name: 'Motorola Razr 50', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.02, cornerRadius: 0.1, lensCount: 2 },
  { id: 'motorola-razr-40-ultra', brand: 'motorola', name: 'Motorola Razr 40 Ultra', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.1, lensCount: 2 },
  { id: 'motorola-razr-40', brand: 'motorola', name: 'Motorola Razr 40', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.1, lensCount: 2 },
  { id: 'motorola-razr-2022', brand: 'motorola', name: 'Motorola Razr 2022', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.0, cornerRadius: 0.1, lensCount: 2 },
  { id: 'motorola-razr-5g', brand: 'motorola', name: 'Motorola Razr 5G', formFactor: 'flip', cameraLayout: 'circle_halo', widthScale: 0.97, heightScale: 0.99, cornerRadius: 0.11, lensCount: 1 },
  { id: 'motorola-razr-2019', brand: 'motorola', name: 'Motorola Razr 2019', formFactor: 'flip', cameraLayout: 'circle_halo', widthScale: 0.97, heightScale: 0.99, cornerRadius: 0.11, lensCount: 1 },
  { id: 'motorola-edge-60-pro', brand: 'motorola', name: 'Motorola Edge 60 Pro', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.99, heightScale: 1.02, cornerRadius: 0.1, lensCount: 3 },

  // Other brands (113–128)
  { id: 'nothing-phone-3', brand: 'other', name: 'Nothing Phone (3)', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.01, heightScale: 1.02, cornerRadius: 0.11, lensCount: 3 },
  { id: 'nothing-phone-3a-pro', brand: 'other', name: 'Nothing Phone (3a) Pro', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.01, heightScale: 1.02, cornerRadius: 0.11, lensCount: 3 },
  { id: 'asus-rog-phone-9-pro', brand: 'other', name: 'ASUS ROG Phone 9 Pro', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.02, heightScale: 1.04, cornerRadius: 0.075, lensCount: 3 },
  { id: 'asus-zenfone-12-ultra', brand: 'other', name: 'ASUS Zenfone 12 Ultra', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.01, heightScale: 1.03, cornerRadius: 0.09, lensCount: 3 },
  { id: 'sony-xperia-1-vii', brand: 'other', name: 'Sony Xperia 1 VII', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 0.94, heightScale: 1.05, cornerRadius: 0.06, lensCount: 3 },
  { id: 'realme-gt-7-pro', brand: 'other', name: 'Realme GT 7 Pro', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.01, heightScale: 1.03, cornerRadius: 0.1, lensCount: 3 },
  { id: 'realme-gt-7', brand: 'other', name: 'Realme GT 7', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.0, heightScale: 1.02, cornerRadius: 0.1, lensCount: 3 },
  { id: 'infinix-zero-40', brand: 'other', name: 'Infinix Zero 40', formFactor: 'bar', cameraLayout: 'circle_halo', widthScale: 1.0, heightScale: 1.03, cornerRadius: 0.1, lensCount: 3 },
  { id: 'tecno-phantom-v-fold2', brand: 'other', name: 'Tecno Phantom V Fold2', formFactor: 'fold', cameraLayout: 'visor_bar', widthScale: 1.35, heightScale: 1.0, cornerRadius: 0.075, lensCount: 3 },
  { id: 'tecno-phantom-v-flip2', brand: 'other', name: 'Tecno Phantom V Flip2', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.02, cornerRadius: 0.095, lensCount: 2 },
  { id: 'tecno-phantom-v-flip', brand: 'other', name: 'Tecno Phantom V Flip', formFactor: 'flip', cameraLayout: 'circle_halo', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.095, lensCount: 2 },
  { id: 'nubia-flip-2', brand: 'other', name: 'Nubia Flip 2', formFactor: 'flip', cameraLayout: 'vertical_stack', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.095, lensCount: 2 },
  { id: 'nubia-flip-5g', brand: 'other', name: 'Nubia Flip 5G', formFactor: 'flip', cameraLayout: 'circle_halo', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.095, lensCount: 2 },
  { id: 'zte-libero-flip', brand: 'other', name: 'ZTE Libero Flip', formFactor: 'flip', cameraLayout: 'circle_halo', widthScale: 0.98, heightScale: 1.01, cornerRadius: 0.095, lensCount: 2 },
  { id: 'zte-nubia-z70-ultra', brand: 'other', name: 'ZTE Nubia Z70 Ultra', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.02, heightScale: 1.04, cornerRadius: 0.035, lensCount: 3 },
  { id: 'redmagic-10-pro', brand: 'other', name: 'RedMagic 10 Pro', formFactor: 'bar', cameraLayout: 'vertical_stack', widthScale: 1.02, heightScale: 1.04, cornerRadius: 0.035, lensCount: 3 },
];

export function getPhoneCaseModel(modelId?: string): PhoneCaseModel {
  if (!modelId) {
    return PHONE_CASE_MODELS[0];
  }
  return (
    PHONE_CASE_MODELS.find((m) => m.id === modelId) ?? PHONE_CASE_MODELS[0]
  );
}
