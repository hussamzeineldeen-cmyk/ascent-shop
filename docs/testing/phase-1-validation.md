# Phase 1 Architecture Validation

**Last updated:** 2026-12-04  
**Branch:** `feature/p2-infrastructure`

## Verified

- `P1-02`: The Next.js App Router builds localized `/en`, `/ar`, and `/ckb` routes. The route layout sets `lang` and switches between LTR and RTL. A server-side commerce health endpoint compiles and has tests for configured, missing, and unavailable backends.
- `P1-03`: Connected to PostgreSQL 17 on Supabase; all Medusa modules reported migrations up to date and migration scripts completed. The four Ascent tables exist with RLS enabled, and the T-shirt template and active exchange-rate seed are present.
- `P1-04`: Redis responsibilities and background jobs are recorded in `ADR-001`. Upstash REST and TCP passed ping/round-trip checks; Medusa runtime logs confirm Redis cache, event bus, workflow engine, and locking connections.
- `P1-05` and `P1-06`: Design-project/order-snapshot boundaries and Store/Admin API contracts are recorded in `customization-and-api-spec.md`.
- `P1-07` and `P1-10`: Medusa customer identity and `en`/`ar`/`ckb` localization/RTL decisions are recorded in `ADR-002`.
- `P1-08` and `P1-09`: Payment and courier provider interfaces are defined in `packages/integrations`.
- The integer pricing package has a focused test suite covering customized USD totals, IQD conversion/rounding, duplicate layer IDs, and quantity validation.
- The Medusa v2 backend configuration typechecks and `medusa build` completes, including the Admin bundle.

## Commands and results

- `pnpm --dir apps/storefront test` — 3 passed.
- `node --experimental-strip-types --test packages/pricing/src/index.test.ts` — 4 passed.
- `pnpm --dir apps/storefront typecheck` — passed.
- `pnpm --dir apps/storefront build` — passed; localized static routes and commerce health route were generated.
- `pnpm --dir apps/commerce typecheck` — passed.
- `pnpm --dir apps/commerce build` — passed.
- `pnpm --filter @ascent/commerce db:migrate` - passed; modules were current and migration scripts completed.
- Medusa runtime started on port 9000; `/health` returned HTTP 200, and logs confirmed Redis cache, event bus, workflow engine, and locking connections.
- Upstash REST and TCP both passed ping and temporary set/get/delete round-trips; temporary keys were removed.
- `pnpm --filter @ascent/storefront typecheck` and `pnpm --filter @ascent/storefront build` - passed.


## Still open

- `P1-01`: Medusa v2 remains the leading candidate. Official Medusa and Vendure pricing extension points were compared and the rationale recorded in `ADR-001`; final selection remains conditional on the vertical-slice proof (`P1-11`).
- `P1-11`: The end-to-end slice is not implemented or run. The design-project/pricing/checkout workflows, COD order creation, immutable order snapshot, seeded T-shirt, and Admin order verification remain to be completed.
- `P1-12`: Keep the architecture gate open until `P1-11` passes and the trade-offs are reviewed.

The commands above need `C:\Program Files\nodejs` on PATH. Medusa's CLI needed a writable `XDG_CONFIG_HOME`; `TS_NODE_TRANSPILE_ONLY=true` was used for database migrations because the CLI ts-node checker could not resolve exported utility declarations. A separate commerce typecheck passed. The ignored local `REDIS_URL` uses `rediss://` for Upstash TLS.
