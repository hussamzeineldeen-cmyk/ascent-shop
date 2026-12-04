# Branching Strategy, Coding Conventions & Review Rules

**Tasks covered:** `P0-07`, `P0-09`

---

## 1. Git Branching Model (`P0-07`)

1. **`main` (Protected Production Branch)**
   - Represents the stable baseline / production release.
   - **Never** push direct commits or unreviewed changes to `main`.
   - Merges into `main` only from `develop` (or `release/*` / `hotfix/*`) via Pull Request after all CI checks and milestone acceptance criteria pass.

2. **`develop` (Integration Branch)**
   - Default target branch for all new implementation phases (`Phase 1` onward).
   - Must always build cleanly and pass type checks, linting, and unit tests.

3. **`feature/*`, `fix/*`, `docs/*`, `chore/*` (Short-Lived Working Branches)**
   - Always branch from `develop` using Task ID + kebab-case slug:
     - `feature/p1-01-medusa-poc`
     - `feature/p6-01-minor-unit-pricing`
     - `docs/p0-governance-audit`
   - Keep PRs small, focused on one issue/task ID, and linked to the corresponding GitHub Issue.

### Recommended GitHub Branch Protection Rules
- Require a Pull Request before merging into `main` or `develop`.
- Require at least 1 approving review on `main` (and self-review checklist on `develop` when working solo).
- Require status checks to pass (`lint`, `typecheck`, `test`, `build`) once CI is configured in Phase 2 (`P2-10`).
- Block force-pushes and branch deletion on `main` and `develop`.

---

## 2. Coding Conventions (`P0-09`)

### TypeScript & Architecture
- **Strict typing:** No `any` in shared domain contracts (`packages/pricing`, `packages/integrations`, commerce APIs). Validate external inputs (API payloads, webhooks, AI responses) at boundaries.
- **Module boundaries:**
  - `packages/pricing`, `packages/garment-engine`, `packages/ar-engine`, and `packages/integrations` must not import Next.js UI components or React state hooks where pure TS works.
  - Commerce identities, carts, prices, and orders are owned exclusively by the commerce backend.
- **Money & currency:**
  - Never perform floating-point arithmetic on prices, discounts, shipping, or totals.
  - Represent USD in integer cents and IQD in integer dinars, with explicit rounding rules and persisted checkout exchange rates.
- **Adapter pattern:** Payment, courier, AI, and object storage integrations must implement defined TypeScript interfaces so providers can be swapped without rewriting checkout or the studio.

### UI, Localization & RTL
- Use **CSS logical properties** (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`, `border-s`, `border-e`) instead of physical `left`/`right` classes so `en` (LTR), `ar` (RTL), and `ckb` (RTL) render symmetrically.
- Keep 3D garment anatomy identifiers (`front`, `back`, `left_sleeve`, `right_sleeve`) canonical in data models and translate only display labels via `next-intl`.
- Never commit hardcoded user-facing strings in storefront components; all UI copy, validation errors, and product metadata must support `en`, `ar`, and `ckb`.

### Security & Secrets
- Never commit `.env`, API keys, database credentials, or webhook secrets. Update `.env.example` whenever new environment variables are added.
- Never trust client-submitted totals, payment statuses, or order statuses; recalculate and verify on the backend.
- Never execute raw AI-generated markup (`svgMarkup` / HTML) without strict structural sanitization or safe raster/sandbox rendering.

---

## 3. Code Review & Definition of Done Checklist

A task/PR cannot move to **Done** until all applicable items pass:
- [ ] Linked to a Task ID (`P#-##`) and GitHub Issue with explicit acceptance criteria.
- [ ] Code implemented cleanly with no duplicated business logic or dead code.
- [ ] `tsc --noEmit` (typecheck) and ESLint/formatting pass with zero errors.
- [ ] Relevant unit, integration, or E2E tests added/updated and passing.
- [ ] Responsive behavior verified on mobile widths and RTL (`ar` / `ckb`) where UI changed.
- [ ] Security checks satisfied (authz, input validation, no exposed secrets, server-authoritative pricing).
- [ ] Documentation / ADRs updated if architecture or contracts changed.
- [ ] Verified on staging / preview deployment before closing.
