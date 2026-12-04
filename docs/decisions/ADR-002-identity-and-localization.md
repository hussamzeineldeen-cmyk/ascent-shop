# ADR-002: Customer Identity Ownership & Multilingual/RTL Architecture

**Status:** Proposed for Phase 1 PoC Approval (`P1-07`, `P1-10`)  
**Date:** 2026-12-04

---

## 1. Customer Identity Ownership (`P1-07`)

### Decision
**Medusa Customer Auth Module is the sole owner of customer identity.**

- Registration, password hashing, login, JWT/session issuance, password resets, and saved customer addresses are handled exclusively by the Commerce Engine (`apps/commerce`).
- **Retired systems:** Firebase Authentication, Firestore `users/{uid}` profiles, `email_directory`, and `localStorage` fallback credentials (`registerLocalCredential`) will not be migrated.
- **Session transport:** Next.js storefront stores the Medusa customer auth token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie via Next.js Route Handlers / Server Actions so client JavaScript never handles raw auth secrets and SSR pages know the authenticated customer.
- **Guest-to-Customer continuity:** Guest carts (`medusa_cart_id` cookie) and guest `design_project` drafts (`draft_token`) attach seamlessly to the customer record upon login or registration without losing customized items.
- **Phone handling:** Iraqi & international phone numbers are validated with `libphonenumber-js` (reused from the current repo) and stored on the Medusa Customer/Address record.

---

## 2. Localization & RTL Architecture (`P1-10`)

### Supported Locales (Phase 4 Launch)
| Locale | Language | Direction | URL Prefix |
|---|---|---|---|
| `en` | English | `ltr` | `/en/...` |
| `ar` | Arabic | `rtl` | `/ar/...` |
| `ckb` | Sorani Kurdish (`ckb-IQ`) | `rtl` | `/ckb/...` |

### Key Rules
1. **Routing & Cart Continuity:**
   - All customer routes live under `/[locale]/...` via `next-intl`.
   - Cart ID and auth session live in path-agnostic cookies (`Path=/`), so switching `/en/studio` → `/ckb/studio` preserves the active cart, studio project, and checkout progress.
2. **RTL-First Styling:**
   - `<html lang={locale} dir={locale === 'en' ? 'ltr' : 'rtl'}>`
   - Mandate Tailwind CSS logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`, `rounded-s-*`, `rounded-e-*`, `border-s`, `border-e`). Physical `left`/`right` classes are banned in UI components.
   - Keep 3D garment anatomy coordinates (`front`, `back`, `left_sleeve`, `right_sleeve`) invariant across locales; translate only user-facing labels.
3. **Typography & Sorani Glyph Coverage:**
   - Verify Sorani-specific Arabic-script glyphs (`ڕ`, `ژ`, `ڤ`, `گ`, `ڵ`, `ۆ`, `ی`, `ێ`, `ە`) render cleanly without fallback font mismatch (e.g., *Vazirmatn* / *Noto Sans Arabic* / *IBM Plex Sans Arabic* evaluated in Phase 4).
4. **Database Translation Separation:**
   - Product IDs, SKUs, and variant codes remain language-neutral.
   - Localized strings (`title`, `description`, `fabric_notes`, `seo_title`, `seo_description`) are stored in translation tables/JSONB keyed by `locale` (`en`, `ar`, `ckb`), allowing additional languages (e.g., `kmr`, `tr`) later without altering core commerce schemas.
5. **Number & Currency Formatting:**
   - Use explicit `USD` (`$10.00`) and `IQD` (`15,000 IQD` / localized numeral formatting policy) helpers in `packages/pricing` + `packages/localization` so prices remain unambiguous across RTL/LTR contexts.
