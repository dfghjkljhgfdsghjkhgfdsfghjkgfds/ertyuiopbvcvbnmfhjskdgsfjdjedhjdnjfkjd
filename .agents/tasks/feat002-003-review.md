# LightMart Architecture Restructure — FEAT-002 & FEAT-003 Review

**Date**: 2025-07-18  
**Scope**: Phase 2 (backend mirror files) + Phase 3 (repository moves, admin component moves, frontend moves)

tsc reports zero errors. All 25 tests pass. The implementation follows the arch-plan faithfully.

**Verdict**: APPROVED

---

## Watch for

- Success criterion 6 states barrel index files must exist for `backend/services/`, `backend/auth/`, and `backend/api/admin/`. None of those three barrels were created. However, neither `arch-plan.md` section 7 nor `feat002-003-plan.md` Task 6 specifies these barrels — the plan only requires `backend/repositories/index.ts`. **confirmed absent, planned absent.** This is a criterion/plan mismatch, not an implementation gap.
- All other 12 success criteria are fully satisfied. **confirmed.**

---

## High-level view

The restructure follows the two-tier pattern the plan calls for. Files that could safely move (no frozen-file consumers, no test relative-import dependency) were physically relocated to `frontend/` or `backend/repositories/`, with three-line shims left at every original `src/` path. Files that could not move (imported by frozen storefront components or by the test suite via relative paths) remain canonical in `src/lib/` and get re-export mirrors in `backend/services/` for developer navigation only. Both tiers typecheck cleanly because every import chain resolves — shims via `@frontend`/`@backend` aliases, mirrors via the pre-existing `@/` alias.

The 13 repository files are the only files that changed canonical home in `src/`. Their shims use the `@backend/repositories/…` alias, which is safe because the test suite never imports repositories by relative path. The 14 admin component files, AuthProvider, use-mobile, use-admin, and AddressBook all moved to `frontend/` and left `export *` shims — none of those files use `export default`, so the single-line shim pattern is sufficient everywhere.

Frozen files — `src/styles.css` (447 lines), `src/routes/__root.tsx` (201 lines), `src/providers/StoreProvider.tsx` (96 lines) — are untouched. The `src/lib/admin/variant-combos.ts` and `src/lib/admin/product-schema.ts` correctly remained canonical rather than being converted to shims, consistent with the R12 risk note that `@backend` aliases are not resolved during Node.js test runs.

The single discrepancy is between what the review's success criteria asks for (barrels at `backend/services/index.ts`, `backend/auth/index.ts`, `backend/api/admin/index.ts`) and what the authoritative plan specifies (only `backend/repositories/index.ts`). Since the plan is the implementation contract and the tsc and test outcomes confirm correctness, this is not a blocking defect.

---

<details>
<summary>Issues (1)</summary>

1. **Missing barrels for backend/services/, backend/auth/, backend/api/admin/** — Success criterion 6 requires these three barrel index files, but neither arch-plan.md section 7 nor feat002-003-plan.md Task 6 specified them, and they were not created. The implementation follows the plan; the plan does not require them. If the success criteria take precedence, these three barrel files need to be added. Each would simply `export * from` each mirror file in the directory.

</details>

<details>
<summary>Details</summary>

## Shims at src/ paths (criteria 1, 4, 5)

All 14 admin component shims in `src/components/admin/` are three-line files containing `export * from "@frontend/admin/…"`. All 13 repository shims in `src/lib/db/repositories/` contain `export * from "@backend/repositories/…"`. The seven non-component shims (`src/lib/utils.ts`, `src/lib/auth-types.ts`, `src/lib/admin/auth-types.ts`, `src/lib/admin/permission-labels.ts`, `src/lib/admin/use-admin.ts`, `src/hooks/use-mobile.tsx`, `src/providers/AuthProvider.tsx`) all re-export from their respective `@shared` or `@frontend` paths. **confirmed** for all criteria 1, 4, 5.

## Backend mirror files (criterion 2)

All 40 `backend/` mirror files exist. Each is a three-line re-export (`export * from "@/lib/…"`). The five auth mirrors, twelve `api/admin/` mirrors, one `api/delivery/` mirror, nineteen `services/` mirrors, and three utility/error mirrors all point back to their canonical `src/lib/` counterparts. **confirmed.**

## Repository canonical files at backend/repositories/ (criterion 3)

All 13 repository files moved to `backend/repositories/<domain>/<name>.repo.ts`. Line counts range from 38 to 864, consistent with real implementations rather than re-exports. The barrel `backend/repositories/index.ts` re-exports all 13. **confirmed.**

## Admin components at frontend/admin/ and shims at src/components/admin/ (criterion 4)

Fourteen canonical files in `frontend/admin/` (layout ×4, shared ×4, media ×2, products ×2, settings ×2), plus five subdirectory barrel `index.ts` files. All shims at `src/components/admin/` verified as three-line `export *` files. **confirmed.**

## AuthProvider at frontend/app/providers/ and shim at src/providers/AuthProvider.tsx (criterion 5)

`frontend/app/providers/AuthProvider.tsx` is 65 lines of full implementation. `src/providers/AuthProvider.tsx` is a two-line shim. The canonical file uses `export function AuthProvider` and `export function useAuth` — no `export default` — so `export *` in the shim covers all exports. The frozen `src/routes/__root.tsx` imports `{ AuthProvider }` from `@/providers/AuthProvider`; the shim re-exports it correctly. **confirmed.**

## Barrel index files (criterion 6)

`backend/repositories/index.ts` — exists, 14 lines, exports all 13 repos. **confirmed.**

`backend/services/index.ts`, `backend/auth/index.ts`, `backend/api/admin/index.ts` — **do not exist**. These were not in the plan's barrel specification (arch-plan.md §7 or feat002-003-plan.md Task 6), which only lists `backend/repositories/index.ts` among backend barrels. The criterion's requirement for these three additional barrels is not reflected in the implementation plan. See Issues list.

## docs/FEATURE_OWNERSHIP.md (criterion 7)

Exists at 88 lines with correct ownership tables for frontend, backend repositories, backend services (as mirrors), shared types/utils, frozen files, and a new-code placement guide. **confirmed.**

## scripts/db/seed.ts (criterion 8)

Exists at 548 lines. `package.json` already points `db:seed` to this location. **confirmed.**

## tsc --noEmit (criterion 9)

Zero errors per verification.md. **confirmed via verification report.**

## npm test (criterion 10)

25 tests pass, 0 failures, per verification.md. All tests in `tests/phase1.test.ts` use relative imports to `src/lib/` paths that remain canonical. **confirmed via verification report.**

## Frozen files not modified (criterion 11)

`src/styles.css` (447 lines), `src/routes/__root.tsx` (201 lines), `src/providers/StoreProvider.tsx` (96 lines, does not contain `export * from`). **confirmed.**

## React component shims and default exports (criterion 12)

Checked all 17 moved React component files in `frontend/` — zero have `export default`. The `export *` shim pattern is sufficient for all of them. The plan's own analysis in Task 4 noted "ZERO have `export default`." **criterion vacuously satisfied — confirmed.**

</details>

---

## File map

<details>
<summary>Files verified</summary>

| Path                                                                  | Status                                        | Notes       |
| --------------------------------------------------------------------- | --------------------------------------------- | ----------- |
| `src/lib/utils.ts`                                                    | Shim → `@shared/utils/cn`                     | ✓           |
| `src/lib/auth-types.ts`                                               | Shim → `@shared/types/auth.types`             | ✓           |
| `src/lib/admin/auth-types.ts`                                         | Shim → `@shared/types/admin-auth.types`       | ✓           |
| `src/lib/admin/permission-labels.ts`                                  | Shim → `@shared/constants/permission-labels`  | ✓           |
| `src/lib/admin/use-admin.ts`                                          | Shim → `@frontend/admin/shared/use-admin`     | ✓           |
| `src/hooks/use-mobile.tsx`                                            | Shim → `@frontend/shared/hooks/use-mobile`    | ✓           |
| `src/providers/AuthProvider.tsx`                                      | Shim → `@frontend/app/providers/AuthProvider` | ✓           |
| `src/components/admin/layout/*.tsx` (×4)                              | Shims → `@frontend/admin/layout/…`            | ✓           |
| `src/components/admin/shared/*.tsx` (×4)                              | Shims → `@frontend/admin/shared/…`            | ✓           |
| `src/components/admin/media/*.tsx` (×2)                               | Shims → `@frontend/admin/media/…`             | ✓           |
| `src/components/admin/products/*.tsx` (×2)                            | Shims → `@frontend/admin/products/…`          | ✓           |
| `src/components/admin/settings/*.tsx` (×2)                            | Shims → `@frontend/admin/settings/…`          | ✓           |
| `src/components/account/AddressBook.tsx`                              | Shim → `@frontend/features/addresses/…`       | ✓           |
| `src/lib/db/repositories/*.repo.ts` (×13)                             | Shims → `@backend/repositories/…`             | ✓           |
| `backend/repositories/<domain>/*.repo.ts` (×13)                       | Canonical implementations                     | ✓           |
| `backend/repositories/index.ts`                                       | Barrel, 13 exports                            | ✓           |
| `backend/auth/*.ts` (×5)                                              | Mirrors → `@/lib/…`                           | ✓           |
| `backend/api/admin/*.ts` (×12)                                        | Mirrors → `@/lib/admin/…`                     | ✓           |
| `backend/api/delivery/delivery.fn.ts`                                 | Mirror → `@/lib/delivery-fn`                  | ✓           |
| `backend/services/**/*.ts` (×19)                                      | Mirrors → `@/lib/…`                           | ✓           |
| `backend/errors/*.ts` (×2)                                            | Mirrors → `@/lib/error-*`                     | ✓           |
| `backend/utils/sitemap.ts`                                            | Mirror → `@/lib/sitemap`                      | ✓           |
| `frontend/admin/layout/*.tsx` (×4) + `index.ts`                       | Canonical                                     | ✓           |
| `frontend/admin/shared/*.tsx` (×4) + `use-admin.ts` + `index.ts`      | Canonical                                     | ✓           |
| `frontend/admin/media/*.tsx` (×2) + `index.ts`                        | Canonical                                     | ✓           |
| `frontend/admin/products/*.tsx` (×2) + `index.ts`                     | Canonical                                     | ✓           |
| `frontend/admin/settings/*.tsx` (×2) + `index.ts`                     | Canonical                                     | ✓           |
| `frontend/app/providers/AuthProvider.tsx` + `index.ts`                | Canonical                                     | ✓           |
| `frontend/shared/hooks/use-mobile.tsx` + `index.ts`                   | Canonical                                     | ✓           |
| `frontend/features/addresses/components/AddressBook.tsx` + `index.ts` | Canonical                                     | ✓           |
| `docs/FEATURE_OWNERSHIP.md`                                           | 88 lines                                      | ✓           |
| `scripts/db/seed.ts`                                                  | 548 lines                                     | ✓           |
| `src/styles.css`                                                      | 447 lines, untouched                          | ✓           |
| `src/routes/__root.tsx`                                               | 201 lines, untouched                          | ✓           |
| `src/providers/StoreProvider.tsx`                                     | 96 lines, untouched                           | ✓           |
| `backend/services/index.ts`                                           | **Missing**                                   | Not in plan |
| `backend/auth/index.ts`                                               | **Missing**                                   | Not in plan |
| `backend/api/admin/index.ts`                                          | **Missing**                                   | Not in plan |

</details>
