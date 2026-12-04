# ADR-001: Commerce Engine, Storefront, PostgreSQL & Redis Architecture

**Status:** Medusa v2 is the Phase 1 candidate; final approval remains gated on the vertical-slice proof (`P1-11` / `P1-12`).  
**Date:** 2026-12-04

---

## 1. Context
Ascent Shop is migrating from a Firebase-backed Vite SPA (`main`) to a headless commerce platform supporting Iraq-first COD & regional PSPs, USD/IQD pricing, English/Arabic/Sorani Kurdish localization, and a custom 3D/AR clothing studio.

## 2. Decisions

### P1-01 — Commerce Engine: Medusa v2 (Primary) vs. Vendure
| Criterion | Medusa v2 | Vendure |
|---|---|---|
| Stack alignment | TypeScript, Node.js, PostgreSQL, Redis | TypeScript, Node.js, PostgreSQL, Redis/BullMQ |
| Custom pricing & checkout workflows | Workflows SDK + `calculatePrice` / custom line-item adjustments | `OrderItemPriceCalculationStrategy` |
| Extensibility for custom domain tables | Custom Modules + Module Links (`design_project`, `order_design_snapshot`) | Custom NestJS Entities + TypeORM relations |
| Admin UI extensibility | Built-in React Admin + Widget/Route extensions | Angular/React Admin UI plugins |
| API style | REST Store/Admin APIs (simple caching & Next.js fetch) | GraphQL (Shop & Admin APIs) |

**Decision:** Select **Medusa v2** as the primary commerce engine for the Phase 1 Proof of Concept (`P1-11`).  
**Fallback Trigger:** If Medusa v2's workflow price-override mechanism or MikroORM migration behavior with custom line-item customization snapshots introduces blocking friction during `P1-11`, evaluate **Vendure** against the same customized T-shirt vertical slice before locking `P1-12`.

**P1-01 evidence reviewed:** Medusa documents custom item pricing through a server-side workflow that calculates a price and supplies `unit_price` to its cart workflow. Vendure documents an `OrderItemPriceCalculationStrategy` that receives line custom fields and returns the unit price. Both provide a viable pricing extension point. Medusa remains the leading candidate because the current prototype and API plan use its workflow and REST model; the order-snapshot transaction and database migration risks remain unproven until `P1-11` runs. See [Medusa custom item pricing](https://docs.medusajs.com/resources/examples/guides/custom-item-price) and [Vendure price calculation strategy](https://docs.vendure.io/current/framework/reference/typescript-api/orders/order-item-price-calculation-strategy).

### P1-02 — Storefront Architecture: Next.js App Router (Vercel)
- **Routing:** Localized segment `app/[locale]/...` (`en`, `ar`, `ckb`) managed by `next-intl` middleware.
- **Rendering boundary:**
  - **React Server Components (RSC):** Homepage, catalog PLP, PDP metadata, category pages, localized SEO tags (`hreflang`, JSON-LD).
  - **Client Component Islands (`'use client'`):** 3D `GarmentViewport3D`, Design Studio canvas editor, live MediaPipe AR try-on, interactive cart drawer. Dynamically imported with `ssr: false` for WebGL/MediaPipe bundles so initial page weight stays fast on mobile.
- **API Communication:** Storefront Server Actions / Route Handlers proxy sensitive mutations (customer auth cookies, server pricing preview, rate-limited AI calls) to the persistent Commerce & Ascent backend.

### P1-03 — PostgreSQL / Supabase Compatibility
- **Database engine:** PostgreSQL 15+ (Supabase managed Postgres for development/staging; dedicated managed Postgres or Supabase Pro for production).
- **Schema & ORM isolation:**
  - Medusa v2 core tables use Medusa's built-in MikroORM migrations.
  - Ascent custom modules (`ascent_design`, `ascent_pricing`, `ascent_fulfillment`) use explicit `ascent_*` table prefixes and foreign keys / module links rather than altering Medusa core tables directly.
- **Connection pooling rule:** Run MikroORM CLI migrations against the **direct/session** Postgres connection (port `5432`, non-PgBouncer transaction mode) so DDL locks and prepared statements behave reliably.
- **Supabase API exposure:** The Ascent tables are server-managed and must not be exposed to browser roles. The Phase 1 SQL enables RLS on every custom table without adding `anon` or `authenticated` policies; Medusa accesses them through its server-side database connection. See [Supabase API security](https://supabase.com/docs/guides/api/securing-your-api).

### P1-04 — Redis & Background Worker Requirements
- **Redis responsibilities:**
  1. Medusa Event Bus & Workflow/Job Queue (order placed events, cart/session caching).
  2. Rate-limiting counters for `/api/ai/*`, auth, and upload endpoints.
  3. Exchange-rate & catalog read caching.
- **Background worker jobs (async, non-blocking to checkout):**
  1. **Production print-file generation:** Render high-DPI PNG/PDF print plates from immutable `order_design_snapshot` records when an order is confirmed.
  2. **Notifications:** Localized order confirmation & status notifications (Email / WhatsApp / SMS adapters).
  3. **AI & Media tasks:** Image resolution/DPI audit, AI print generation, and cleanup of abandoned draft uploads.

## 3. Consequences
- Storefront deploys independently on Vercel; Medusa + Redis + background workers deploy on persistent Node.js hosting (never serverless-only for Medusa workers).
- Zero Firebase SDKs will be included in the new `apps/` or `packages/`.
