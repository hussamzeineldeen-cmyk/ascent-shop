# Local Development Guide (`P2-09`)

## Prerequisites
- **Node.js 22.22+ / 24+ LTS**
- **pnpm 10+**
- **Supabase PostgreSQL** (Session Pooler URL on port `5432`)
- **Upstash Redis** (`rediss://...` TCP URL for Medusa; optional REST URL/token for storefront)

## 1. Clone & Install
```bash
git clone https://github.com/hussamzeineldeen-cmyk/ascent-shop.git
cd ascent-shop
git checkout develop
pnpm install --ignore-scripts
```

## 2. Configure Environment Files
1. Copy `apps/commerce/.env.example` → `apps/commerce/.env`
   - Set `DATABASE_URL` (Supabase Session Pooler port `5432`).
   - Set `REDIS_URL` (Upstash `rediss://` URL).
   - Set distinct random values for `JWT_SECRET` and `COOKIE_SECRET`.
2. Copy `apps/storefront/.env.example` → `apps/storefront/.env.local`
   - Set `MEDUSA_BACKEND_URL=http://localhost:9000`.

## 3. Run Database Migrations & Provision Key
On Windows PowerShell, set `XDG_CONFIG_HOME` to a writable temp folder if needed:
```powershell
$env:XDG_CONFIG_HOME = "$env:TEMP\ascent-xdg"
pnpm --filter @ascent/commerce run db:ascent-schema
pnpm --filter @ascent/commerce run db:migrate
pnpm --filter @ascent/commerce exec medusa exec ./src/scripts/ensure-publishable-key.ts
```
Copy the printed `pk_...` token into `MEDUSA_PUBLISHABLE_KEY` in `apps/storefront/.env.local`.

## 4. Start Both Services
Terminal 1 (Commerce Backend on `http://localhost:9000`):
```bash
pnpm --filter @ascent/commerce run dev
```

Terminal 2 (Next.js Storefront on `http://localhost:3001`):
```bash
pnpm --filter @ascent/storefront run dev
```

Open `http://localhost:3001/en`, `/ar`, or `/ckb`.
