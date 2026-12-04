import type { GarmentType } from '../types/studio';

interface GarmentSilhouetteIconProps {
  garment: GarmentType;
  className?: string;
}

export function GarmentSilhouetteIcon({
  garment,
  className = 'w-14 h-14',
}: GarmentSilhouetteIconProps) {
  switch (garment) {
    case 'tshirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L10 18L15 29L21 26V54H43V26L49 29L54 18L42 10C40 14 36 16 32 16C28 16 24 14 22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M25 11.5C27 14 29.5 15 32 15C34.5 15 37 14 39 11.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'longsleeve':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L11 16L6 45L13 46L18 26V54H46V26L51 46L58 45L53 16L42 10C40 14 36 16 32 16C28 16 24 14 22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M7.5 41H14M50 41H56.5" stroke="currentColor" strokeWidth="1.7" />
          <path d="M24 11C26.5 14 29 15 32 15C35 15 37.5 14 40 11" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'shirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 9L11 15L6 45L13 46.5L18 27V53.5C22.5 55.5 27.5 56 32 56C36.5 56 41.5 55.5 46 53.5V27L51 46.5L58 45L53 15L41 9L32 16.5L23 9Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M23 9L25.5 19.5L32 16.5L38.5 19.5L41 9" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M24 10.5C26.5 13 29.2 14 32 14C34.8 14 37.5 13 40 10.5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M32 16.5V55.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M7.5 41.5L14 42.5M50 42.5L56.5 41.5" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="32" cy="23.5" r="1.15" fill="currentColor" />
          <circle cx="32" cy="30.5" r="1.15" fill="currentColor" />
          <circle cx="32" cy="37.5" r="1.15" fill="currentColor" />
          <circle cx="32" cy="44.5" r="1.15" fill="currentColor" />
        </svg>
      );
    case 'hoodie':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M21 15C21 9 25.5 6 32 6C38.5 6 43 9 43 15L54 20L56 43L48 44L45 27V54H19V27L16 44L8 43L10 20L21 15Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 15C24.5 19 28 21 32 21C36 21 39.5 19 42 15" stroke="currentColor" strokeWidth="1.8" />
          <path d="M28 20V29M36 20V29" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M22 48L24 38H40L42 48H22Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'jacket':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L10 17L7 45L15 46L19 27V54H45V27L49 46L57 45L54 17L42 10L37 15H27L22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 15V54" stroke="currentColor" strokeWidth="1.8" />
          <path d="M19 50H45" stroke="currentColor" strokeWidth="1.8" />
          <path d="M24 34L27 42M40 34L37 42" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'pant':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M19 10H45L48 54H36L32 29L28 54H16L19 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18.5 16H45.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M32 16V24" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'cap':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M14 36C14 23 22 15 32 15C42 15 50 23 50 36"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M12 36H50C54 36 57 38.5 57 41.5C57 44 53 45 48 44.5C41 43.8 32 42 14 42C11 42 9.5 39 12 36Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 15C28 21 26 28 26 36" stroke="currentColor" strokeWidth="1.5" />
          <path d="M32 15C36 21 38 28 38 36" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="32" cy="13.5" r="2" fill="currentColor" />
        </svg>
      );
    case 'phone':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect
            x="18"
            y="8"
            width="28"
            height="48"
            rx="6"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <rect
            x="22"
            y="12"
            width="11"
            height="11"
            rx="2.5"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <circle cx="25.5" cy="15.5" r="1.4" fill="currentColor" />
          <circle cx="25.5" cy="19.5" r="1.4" fill="currentColor" />
          <circle cx="29.5" cy="17.5" r="1.4" fill="currentColor" />
          <circle cx="32" cy="36" r="5" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'lighter':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect
            x="19"
            y="24"
            width="26"
            height="30"
            rx="4"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <path
            d="M19 24L13 13C12.2 11.4 13.3 9.5 15.1 9.5H31C32.5 9.5 33.8 10.6 34 12.1L35 19"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M36 24V15H42V24"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M39 7C37 10 36 12 39 14C42 12 41 10 39 7Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'purse':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 24V19C23 14 27 10 32 10C37 10 41 14 41 19V24"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M15 24H49L52 50C52 51.5 50.8 53 49 53H15C13.2 53 12 51.5 12 50L15 24Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M14.5 29L32 37L49.5 29" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="29" y="34" width="6" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'tote':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 24V17C22 11.5 26.5 8 32 8C37.5 8 42 11.5 42 17V24"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M15 24H49L47 54H17L15 24Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 24V29M42 24V29" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'mug':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect
            x="14"
            y="16"
            width="28"
            height="36"
            rx="4"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <path
            d="M42 23H48C51.5 23 54 26 54 30V38C54 42 51.5 45 48 45H42"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M21 11C21 9 23 8 23 6M28 11C28 9 30 8 30 6M35 11C35 9 37 8 37 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'shorts':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M17 14H47L51 44H36L32 31L28 44H13L17 14Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M16.5 20H47.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M32 20V28" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'puffer_jacket':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M21 9H43L55 18L57 44L49 46L45 27V54H19V27L15 46L7 44L9 18L21 9Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 9V54M19 25H45M19 35H45M19 45H45" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'sweater':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 11L10 17L6 45L14 46L19 27V53H45V27L50 46L58 45L54 17L42 11C39.5 15 36 16.5 32 16.5C28 16.5 24.5 15 22 11Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M19 49H45M7 42H14M50 42H57" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'fleece':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 9H41L43 14L54 19L56 44L48 45L45 27V53H19V27L16 45L8 44L10 19L21 14L23 9Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 9V28M21 14H43" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'overcoat':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 9L10 16L7 42L14 43L18 26L15 57H49L46 26L50 43L57 42L54 16L42 9L32 18L22 9Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 18V57M23 11L27 25L32 22L37 25L41 11" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="28" cy="34" r="1.2" fill="currentColor" />
          <circle cx="36" cy="34" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'beanie':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" />
          <path
            d="M15 39C15 24 22 17 32 17C42 17 49 24 49 39"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <rect x="13" y="39" width="38" height="11" rx="4" stroke="currentColor" strokeWidth="2.2" />
          <path d="M23 39V50M32 39V50M41 39V50" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'scarf':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect x="16" y="13" width="32" height="12" rx="6" stroke="currentColor" strokeWidth="2.2" />
          <path d="M21 25V51H32V25M36 25V46H45V25" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M23 51V55M27 51V55M30 51V55M38 46V50M43 46V50" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'coffee_cup':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 24H42L39 43C38.5 46 35.5 48 32 48H26C22.5 48 19.5 46 19 43L16 24Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M42 27H47C50 27 51.5 29 51.5 32C51.5 35 49.5 37 46 37H41" stroke="currentColor" strokeWidth="2" />
          <path d="M11 51H47" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M24 17C24 14.5 26 14 26 12M31 17C31 14.5 33 14 33 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'glass_tumbler':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 14H46L42 52H22L18 14Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22.5 46H41.5M20 24H44" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'iced_glass':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M20 18H44L40 54H24L20 18Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M35 6L30 48" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <rect x="25" y="25" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.4" />
          <rect x="33" y="29" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'thermo_cup':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M20 19H44L40 53H24L20 19Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="18" y="13" width="28" height="6" rx="2.5" stroke="currentColor" strokeWidth="2" />
          <path d="M26 10H31V13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'polo':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L10 18L15 29L21 26V54H43V26L49 29L54 18L42 10L32 16L22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 10L26 19L32 16L38 19L42 10" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M32 16V27" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="32" cy="20" r="1.1" fill="currentColor" />
          <circle cx="32" cy="24.5" r="1.1" fill="currentColor" />
        </svg>
      );
    case 'sweatshirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 11L10 17L6 45L14 46L19 27V53H45V27L50 46L58 45L54 17L42 11C39.5 15 36 16.5 32 16.5C28 16.5 24.5 15 22 11Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M28 16L32 21L36 16" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M19 49H45M7 42H14M50 42H57" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'zip_hoodie':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M21 15C21 9 25.5 6 32 6C38.5 6 43 9 43 15L54 20L56 43L48 44L45 27V54H19V27L16 44L8 43L10 20L21 15Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 15C24.5 19 28 21 32 21C36 21 39.5 19 42 15" stroke="currentColor" strokeWidth="1.8" />
          <path d="M32 21V54" stroke="currentColor" strokeWidth="1.8" />
          <path d="M22 48L24 39H30V48H22ZM34 39H40L42 48H34V39Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'varsity_jacket':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 10L11 17L7 45L15 46L19 27V53H45V27L49 46L57 45L53 17L41 10C39 14 35.5 16 32 16C28.5 16 25 14 23 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 16V53" stroke="currentColor" strokeWidth="1.6" />
          <path d="M19 49H45M8 42H15M49 42H56" stroke="currentColor" strokeWidth="1.8" />
          <path d="M24 35L27 42M40 35L37 42" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="32" cy="23" r="1.2" fill="currentColor" />
          <circle cx="32" cy="31" r="1.2" fill="currentColor" />
          <circle cx="32" cy="39" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'jeans':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M19 10H45L48 54H36L32 29L28 54H16L19 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18.5 16H45.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M32 16V24" stroke="currentColor" strokeWidth="1.6" />
          <path d="M19 21C22 21 24.5 19 25 16M45 21C42 21 39.5 19 39 16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M24 10V16M40 10V16" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'cargo_pants':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 10H46L49 54H36L32 29L28 54H15L18 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M17.5 16H46.5" stroke="currentColor" strokeWidth="1.8" />
          <rect x="14.5" y="27" width="8" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="41.5" y="27" width="8" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M14.5 31H22.5M41.5 31H49.5" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'joggers':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M19 10H45L47 49H36L32 28L28 49H17L19 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M19 15H45M29 15V22M35 15V22" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="17" y="49" width="11" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
          <rect x="36" y="49" width="11" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'sweatpants':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 10H46L50 54H36L32 29L28 54H14L18 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18 16H46M29 16L27 23M35 16L37 23" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'dress':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 10L12 16L16 25L22 23L24 31L13 55H51L40 31L42 23L48 25L52 16L41 10C39 14 35.5 16 32 16C28.5 16 25 14 23 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M24 31H40" stroke="currentColor" strokeWidth="1.6" />
          <path d="M27 31L22 55M32 31V55M37 31L42 55" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
    case 'skirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M21 15H43L52 51H12L21 15Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M20 21H44" stroke="currentColor" strokeWidth="1.7" />
          <path d="M26 21L21 51M32 21V51M38 21L43 51" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'wine_glass':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M21 11H43L44 23C44 31 38.5 36 32 36C25.5 36 20 31 20 23L21 11Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 36V53M21 53H43" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
}
