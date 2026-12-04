# Phase 1 Architecture Validation

**Last updated:** 2026-12-04  
**Branch:** `feature/p1-architecture-poc`

## Verified

- `P1-02`: The Next.js App Router builds localized `/en`, `/ar`, and `/ckb` routes. The route layout sets `lang` and switches between LTR and RTL. A server-side commerce health endpoint compiles and has tests for configured, missing, and unavailable backends.
- `P1-04`: Redis responsibilities and background jobs are recorded in `ADR-001`.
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

The commands above need `C:\Program Files\nodejs` on `PATH`. Medusa’s CLI also needs a writable `XDG_CONFIG_HOME` on this machine. Its build used Medusa’s fake Redis fallback; it did not connect to PostgreSQL or Redis.

## Still open

- `P1-01`: Medusa v2 remains the leading candidate. Official Medusa and Vendure pricing extension points were compared and the rationale recorded in `ADR-001`; final selection remains conditional on the vertical-slice proof (`P1-11`).
- `P1-03`: Static Supabase compatibility review is complete and custom tables now enable RLS without browser-role policies. Runtime verification is still pending: this machine has no installed WSL distribution, Docker, `psql`, or reachable PostgreSQL service, so neither this schema nor Medusa migrations have been applied against PostgreSQL/Supabase.
- `P1-11`: The end-to-end slice is not implemented or run. The design-project/pricing/checkout workflows, COD order creation, immutable order snapshot, seeded T-shirt, and Admin order verification remain to be completed.
- `P1-12`: Keep the architecture gate open until `P1-11` passes and the trade-offs are reviewed.

