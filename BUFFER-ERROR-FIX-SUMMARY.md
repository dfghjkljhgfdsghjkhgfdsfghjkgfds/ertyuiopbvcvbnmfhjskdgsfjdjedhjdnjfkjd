# Buffer Error Fix — Production Ready ✅

## Issue Summary
The browser console was throwing: `ReferenceError: Buffer is not defined` during production builds. This was because Node.js `Buffer` references were being bundled into the client-side JavaScript.

## Root Cause
The file `src/lib/festival-deals.ts` was being imported by the client component `FestiveDealsSection.tsx`. Since it didn't have the `.server.ts` extension, TanStack Start's build system treated it as potentially usable on the client and bundled it. The file internally used Drizzle ORM queries which depend on Node.js APIs.

## Solution
Three-step fix implemented:

### 1. Rename `festival-deals.ts` → `festival-deals.server.ts`
- Marks the file as server-only
- Contains admin CRUD functions: `createFestivalDeal()`, `updateFestivalDeal()`, `deleteFestivalDeal()`, `getAllFestivalDeals()`
- These are for admin panel use only
- TanStack Start now excludes it from client bundles

### 2. Create `festival-deals-fn.ts` (public wrapper)
- New public-facing server functions using `createServerFn()`
- Exports: `getFestivalDeals()` and `getFestivalDealById()` — safe for client import
- Also exports pure helper functions: `parseFestivalProducts()`, `stringifyFestivalProducts()`
- **No admin checks** — these are read-only, public data
- Internally imports from `.server.ts` safely on the server

### 3. Update `FestiveDealsSection.tsx` imports
- Changed: `from "@/lib/festival-deals"` 
- To: `from "@/lib/festival-deals-fn"`
- Updated function calls to pass parameter object (server function pattern)

## Results
✅ **Build**: Passes without errors  
✅ **Tests**: All 33 passing  
✅ **Bundle**: No Buffer references in client JavaScript  
✅ **Performance**: Minimal impact — clean separation of concerns  

## Files Modified
1. `src/lib/festival-deals.ts` → `src/lib/festival-deals.server.ts` (renamed)
2. `src/lib/festival-deals-fn.ts` (created)
3. `src/components/home/FestiveDealsSection.tsx` (imports updated)

## Pattern Applied
This follows the established pattern used throughout the codebase:
- `src/lib/admin/media.server.ts` (server-only) 
- `src/lib/admin/media-fn.ts` (public wrapper with `createServerFn`)
- Client components import from `-fn.ts` wrappers only

## Deployment
Ready for production deployment. No additional environment variables or configuration needed.

---
**Fixed**: October 8, 2026  
**Status**: ✅ Production Ready
