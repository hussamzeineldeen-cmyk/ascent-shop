# Phase 1 Proof-of-Concept Runbook (`P1-11` / Gate `M1`)

**Objective:** Verify the headless Medusa v2 + Next.js + PostgreSQL + Ascent customization architecture end-to-end with one customized T-shirt COD order before building the full storefront.

---

## Prerequisites (Host Machine)
1. **Node.js 20+ LTS** and **pnpm** (or npm)
2. **PostgreSQL 15+** (local Docker or Supabase direct port `5432`)
3. **Redis 7+** (local Docker or Upstash/managed Redis)

---

## Vertical-Slice Acceptance Flow (`P1-11`)
1. Apply `infrastructure/database/001_ascent_phase1_schema.sql` alongside Medusa v2 migrations.
2. Seed:
   - Product: `Ascent Heavyweight T-Shirt` (`Black / M`, base price `1000` USD cents).
   - Template: `tpl_tshirt_v1` with `front` print zone bounds.
   - Active Exchange Rate: `1 USD = 1,310 IQD` (step `250`).
3. Customer selects `Black / M`, adds 1 front graphic (`medium` tier = `+400` cents), saves `DesignProject`, and requests `POST /store/ascent/pricing/quote`.
4. Customer adds item to Medusa cart with `metadata.design_project_id`; Medusa workflow recomputes `unit_price = 1400` cents (rejecting any client-sent price override).
5. Customer submits Iraqi COD shipping details (`governorate`, `city`, `street`, `phone` validated by `libphonenumber-js`).
6. `completeCartWorkflow` creates:
   - Medusa `Order` with COD payment status (`cod_pending_collection`).
   - Immutable `ascent_order_design_snapshots` row retaining variant, layers, pricing breakdown, and exchange rate.
7. Verify in Medusa Admin:
   - Order appears with itemized customization breakdown (`$10.00 + $4.00 = $14.00`, or equivalent IQD).
   - Editing the original `DesignProject` afterward does **not** alter `ascent_order_design_snapshots`.

## Gate `M1` Sign-Off (`P1-12`)
Proceed to **Phase 2** only after steps 1–7 pass without manual DB edits.
