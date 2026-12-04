# Ascent Customization Module Boundaries & API Communication Spec

**Tasks covered:** `P1-05`, `P1-06`, `P1-11` (Contract Spec)  
**Date:** 2026-12-04

---

## 1. Module Boundaries (`P1-05`)

### Ownership Split
| Concern | Owner | Notes |
|---|---|---|
| Products, SKUs, size/color variants, inventory | **Medusa Commerce Engine** | Standard Medusa Product & Inventory modules |
| Customers, auth sessions, saved addresses | **Medusa Customer & Auth Modules** | Single customer identity source |
| Carts, line items, orders, payments, fulfillments | **Medusa Cart / Order Modules** | Stores `design_project_id` & `order_design_snapshot_id` in line-item metadata/links |
| Garment print templates & printable zones | **Ascent Design Module (`ascent_design`)** | Maps `garment_template_id` → `front`/`back`/`left_sleeve`/`right_sleeve` physical bounds |
| Editable customer design projects & layers | **Ascent Design Module (`ascent_design`)** | Drafts saved per customer or guest token; freely editable |
| Immutable order design snapshots & print files | **Ascent Design Module (`ascent_design`)** | Frozen at checkout; never mutated if the customer later edits their saved project |
| Base/tier charges & USD/IQD exchange rates | **Ascent Pricing Module (`packages/pricing` + DB)** | Recomputed server-side in integer minor units |
| 3D rendering, PBR textures, cloth sway | **`packages/garment-engine`** | Pure Three.js package; consumes template + layer JSON |
| Live camera pose tracking & occlusion | **`packages/ar-engine`** | Pure MediaPipe + Three.js package; degrades gracefully |
| Payment, Courier, AI, Object Storage providers | **`packages/integrations`** | Replaceable adapter interfaces |

---

## 2. Core Data Contracts (Design Project vs. Order Snapshot)

### `DesignProject` (Mutable Draft)
- `id`: UUID
- `customer_id`: string | null
- `guest_token`: string | null
- `product_id`: string (Medusa Product ID)
- `variant_id`: string (Medusa Variant ID — e.g. T-Shirt / Black / M)
- `garment_template_id`: string (e.g. `tpl_tshirt_v1`)
- `template_version`: number
- `layers`: `PlacedDesignLayer[]`
  - `id`: string
  - `kind`: `'design' | 'custom_name' | 'text'`
  - `side`: `'front' | 'back' | 'left_sleeve' | 'right_sleeve'`
  - `asset_key`: string | null (S3/Supabase Storage immutable object key for uploaded images)
  - `template_design_id`: string | null (catalog design ID)
  - `custom_text`: string | null
  - `font_family`: string | null
  - `size_tier`: `'small' | 'medium' | 'large' | 'xlarge'`
  - `x`: number (`-1..1` normalized inside print zone)
  - `y`: number (`-1..1` normalized inside print zone)
  - `scale`: number
  - `rotation_deg`: number
  - `z_index`: number
- `preview_image_key`: string | null
- `updated_at`: timestamp

### `OrderDesignSnapshot` (Immutable Production Truth)
Created atomically when `POST /store/ascent/checkout/complete` (or Medusa `completeCartWorkflow`) runs:
- `id`: UUID
- `order_id`: string (Medusa Order ID)
- `order_line_item_id`: string
- `source_design_project_id`: string
- `garment_template_id`: string
- `template_version`: number
- `variant_snapshot`: `{ product_id, variant_id, sku, color, size }`
- `layers_snapshot`: deep-frozen JSONB copy of `layers` + pinned `asset_key` URLs
- `pricing_snapshot`: `{ currency_code, exchange_rate_iqd_per_usd, base_amount_minor, designs_amount_minor, names_amount_minor, total_unit_minor, line_charges }`
- `preview_image_key`: string
- `production_file_key`: string | null (populated synchronously or by Redis worker)
- `production_status`: `'pending_render' | 'ready' | 'approved' | 'rejected'`
- `created_at`: timestamp

---

## 3. API Communication Architecture (`P1-06`)

### Flow: Storefront → Backend
All browser traffic routes either to Next.js Server Actions / Route Handlers (for auth-cookie attachment, rate-limiting, and localized SSR) or directly to Medusa Store APIs with the `x-publishable-api-key` header.

| Endpoint | Caller | Purpose |
|---|---|---|
| `POST /store/ascent/uploads/presign` | Storefront (authenticated or guest) | Validates MIME/size, returns short-lived presigned upload URL for object storage |
| `POST /store/ascent/designs` | Storefront Studio | Create/save a `DesignProject` draft |
| `PATCH /store/ascent/designs/:id` | Storefront Studio (autosave) | Update layers/placements on mutable draft |
| `POST /store/ascent/pricing/quote` | Storefront Studio | Server-computed itemized breakdown in `USD` or `IQD` minor units |
| `POST /store/carts/:id/line-items` | Storefront Studio → Medusa | Adds variant + `metadata: { design_project_id }`; Medusa pricing workflow recomputes unit price from `DesignProject` |
| `POST /store/carts/:id/complete` | Checkout → Medusa | Validates stock, locks active USD/IQD rate, creates `Order`, freezes `OrderDesignSnapshot`, triggers COD/PSP payment & production render job |
| `GET /admin/ascent/orders/:id/production` | Commerce Admin | Returns order line items, frozen `OrderDesignSnapshot`, and signed production-file download URLs |
| `POST /admin/ascent/exchange-rates` | Commerce Admin (Owner/Finance) | Updates manual `USD -> IQD` rate and appends immutable audit log entry |

---

## 4. Phase 1 Proof-of-Concept T-Shirt Vertical Slice (`P1-11`)
1. Seed 1 Medusa product: **Ascent Heavyweight T-Shirt** (`Black` / `White`, sizes `S`, `M`, `L`, `XL`, base `$10.00` = `1000` cents) + 1 `garment_template` (`tpl_tshirt_v1` with `front` zone).
2. Storefront selects T-shirt (`Black`, `M`), uploads/selects a front graphic (`medium` tier = `+$4.00`), saves `DesignProject`, and previews quote (`$14.00` / `1400` cents or converted IQD).
3. Storefront adds item to Medusa cart (`metadata.design_project_id`); server workflow recalculates `unit_price = 1400` cents (ignoring any client-supplied price).
4. Customer submits COD shipping details → `completeCartWorkflow` creates Medusa Order + immutable `OrderDesignSnapshot` + COD Payment record.
5. Admin portal displays the order, itemized customization breakdown, and design snapshot payload.
