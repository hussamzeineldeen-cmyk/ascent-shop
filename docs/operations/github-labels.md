# GitHub Issue Labels & Project Board Configuration

**Task covered:** `P0-08`  
**GitHub Project Name:** `ASCENT SHOP — Product Development`

---

## 1. Project Board Columns
1. **Backlog** — Approved tasks waiting to start
2. **Ready** — Requirements and dependencies are clear
3. **In Progress** — Actively being developed
4. **Code Review** — Implementation is under review
5. **Testing** — QA and acceptance testing
6. **Blocked** — Waiting on a dependency or decision
7. **Done** — Verified and accepted

---

## 2. Standard Repository Labels

### Priority Labels
| Label | Color | Description |
|---|---|---|
| `priority:critical` | `#B60205` | Blocks the business or another core feature |
| `priority:high` | `#D93F0B` | Required for first commercial production release |
| `priority:medium` | `#FBCA04` | Valuable, can follow after core launch if needed |
| `priority:low` | `#0E8A16` | Optional enhancement |

### Workstream Labels
| Label | Color | Description |
|---|---|---|
| `stream:governance` | `#5319E7` | Repo governance, branching, CI, documentation |
| `stream:commerce` | `#0052CC` | Medusa v2 / Vendure, DB schema, pricing, orders |
| `stream:storefront` | `#1D76DB` | Next.js UI, Tailwind, shadcn/ui, localization/RTL |
| `stream:design-studio` | `#006B75` | Layer editor, uploads, templates, production print output |
| `stream:3d-ar` | `#C2E0C6` | Three.js garment engine, GLB/UVs, MediaPipe AR try-on |
| `stream:integrations` | `#FEF2C0` | Payments (COD/PSPs), couriers, AI adapters, notifications |
| `stream:qa-security` | `#E99695` | Security review, unit/E2E/device tests, launch readiness |

### Phase Labels
`phase:0` through `phase:13` (color `#BFDADC`) matching the 14 phases in the Master Plan.

### Issue Template Convention
Title format: `[P#-##] Short imperative task title`  
Body fields: **Phase**, **Priority**, **Workstream**, **Owner**, **Dependencies**, **Estimated Effort**, **Acceptance Criteria**, **Test Evidence**.
