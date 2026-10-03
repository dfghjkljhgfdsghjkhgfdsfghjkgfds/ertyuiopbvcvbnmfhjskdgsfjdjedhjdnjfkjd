---
inclusion: always
---

# Storefront Protection Rules

The existing LightMart public storefront is **frozen for visual and structural changes**. These rules apply unconditionally in every session.

---

## What Must Never Change

### Visual design

- Color tokens in `src/styles.css` — do not add, remove, or rename any `--color-*`, `--brand-*`, `--primary`, `--secondary`, or any other design token.
- Typography — the `Plus Jakarta Sans` font stack and all `font-*` utility usage in storefront components is locked.
- Component layouts — padding, margin, spacing, breakpoints, and responsive behavior of existing storefront components must not change.
- Shadows, border radii, and animation classes — do not alter existing `--shadow-*`, `--radius-*`, or `tw-animate-css` usage.

### Components

- Do not modify any file under `src/components/` that is not under `src/components/admin/`.
- Do not modify `src/components/header/`, `src/components/cart/`, `src/components/checkout/`, `src/components/product/`, `src/components/home/`, `src/components/shop/`, or `src/components/category/`.
- Do not add props to existing storefront components unless it is strictly required for live data wiring and does not alter the default behavior.

### Routes

- Do not modify any file under `src/routes/` that is not under `src/routes/admin/`, with the single exception of data-layer wiring (see Permitted Changes below).
- Do not change the URL paths of any existing route.
- Do not change the `head()` meta output of any existing route.

### Providers and context

- Do not modify `src/providers/StoreProvider.tsx`, `src/lib/cart.tsx`, or `src/lib/wishlist.tsx`.
- Do not modify `src/providers/AuthProvider.tsx` unless strictly required (e.g. adding `role` to the context value — and only additively).

### Config files

- `src/config/store.ts` — do not change existing field names or types. You may add new optional fields.
- `src/config/categories.ts` — do not remove the static `categories` array or the helper functions. You may add a DB-backed alternative alongside them.
- `src/config/banners.ts` — same rule as categories.

### Root layout

- `src/routes/__root.tsx` — do not change the rendered HTML structure, provider order, `<Header />`, `<BottomNav />`, or `<CartDrawer />`.

---

## Permitted Changes (minimum required for live data)

These are the only acceptable modifications to existing storefront files:

1. **Data-source bridge in lookup helpers** — Adding a DB code path behind an environment flag (`USE_DB`) in `src/lib/products.ts`, `src/lib/brands.ts`, `src/config/categories.ts`, `src/config/banners.ts`. The static array fallback must remain and must still work when `USE_DB` is not set.

2. **`role` field in JWT / `User` type** — Adding `role` to `src/lib/auth.ts`'s `User` and `JWTPayload` types. All existing code that reads the user object must compile without changes (the field is additive).

3. **DB writes replacing in-memory stores** — Replacing the `userStore` Map in `src/lib/auth.ts` and the `orderStore` Map in `src/lib/orders.ts` with DB calls. The function signatures and return types must not change.

4. **`src/start.ts`** — Adding a file-upload body size configuration. No other changes.

No other modifications to existing storefront files are permitted.

---

## How to Test Compliance

Before submitting any change to an existing (non-admin) file, answer these questions:

1. Does the public homepage still render identically?
2. Does the shop listing, product detail, cart drawer, and checkout flow still work?
3. Does the auth page (`/auth`) still work?
4. Does the order confirmation page still work?
5. Are all existing TypeScript types still satisfied without casting?

If any answer is "no" or "unsure", do not proceed. Fix the issue first.

---

## Rationale

The storefront is a live production website with real users. Admin panel development must not introduce visual regressions, broken flows, or performance changes to the public-facing experience. The admin panel and the storefront share a codebase but are operationally independent — admin downtime must not affect storefront availability, and storefront changes must not require admin redeployment.
