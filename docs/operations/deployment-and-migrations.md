# Deployment & Database Migration Strategy (`P2-12`, `P2-13`, `P2-15`)

## 1. Frontend Deployment — Vercel (`P2-12`)
- **Root Directory:** `apps/storefront`
- **Config:** [apps/storefront/vercel.json](../../apps/storefront/vercel.json)
- **Preview Deployments:** Every PR to `develop` gets an isolated Vercel preview URL pointing to the **staging** `MEDUSA_BACKEND_URL` and staging `MEDUSA_PUBLISHABLE_KEY` (never production DB/secrets).
- **Production:** Deploys from `main` only after Gate verification.

## 2. Commerce Backend Deployment — Persistent Node.js (`P2-13`)
- **Container:** [apps/commerce/Dockerfile](../../apps/commerce/Dockerfile)
- **Host:** Persistent container host (Railway, Render, Fly.io, or Cloud Run min-instances ≥ 1) so Medusa background workers, Redis pub/sub, and scheduled jobs stay alive.
- **Required Production Env:** `NODE_ENV=production`, `DATABASE_URL` (direct/session Postgres), `REDIS_URL`, `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`, strong `JWT_SECRET`, and strong `COOKIE_SECRET`.

## 3. Database Migration Strategy (`P2-15`)
1. **Medusa Core Tables:** Managed exclusively via `medusa db:migrate` (MikroORM forward-only migrations). Never edit Medusa core tables manually.
2. **Ascent Extension Tables (`ascent_*`):** Managed via numbered, idempotent SQL migration scripts in `infrastructure/database/` (`001_ascent_phase1_schema.sql`, `002_...sql`).
3. **Deployment Order:**
   1. Back up database snapshot before production release.
   2. Run `medusa db:migrate` and numbered Ascent SQL migrations against the **direct/session** Postgres port (`5432`).
   3. Deploy new `apps/commerce` container, verify `/health`.
   4. Deploy `apps/storefront` on Vercel.
