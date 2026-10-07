# Quick Checkout Test Guide — Fallback Zone Fix

## What to Test

After this fix, checkout should work for **any Nepal location** without database errors.

## Test Scenario 1: Kathmandu (User's Exact Case)

### Steps

1. Open the storefront homepage
2. Add any product to cart
3. Go to checkout
4. Select location:
   - **Province**: Bagmati
   - **District**: Kathmandu
   - **Area**: Kathmandu Metropolitan City
5. Verify the checkout shows:
   - ✅ Delivery estimate (should show 2–5 days)
   - ✅ Delivery charge (should show Rs. 100)
   - ✅ **No error** "We don't deliver to Kathmandu..."

### Expected Result

- Delivery quote appears ✅
- User can proceed to review order

---

## Test Scenario 2: Remote Location (Outside Valley)

### Steps

1. Add any product to cart
2. Go to checkout
3. Select location:
   - **Province**: Karnali
   - **District**: Jumla
   - **Area**: (any area in Jumla)
4. Verify the checkout shows:
   - ✅ Delivery estimate (should show 2–5 days)
   - ✅ Delivery charge (should show Rs. 100)

### Expected Result

- Delivery works even for remote areas ✅
- No "We don't deliver to..." error

---

## Test Scenario 3: All 7 Provinces

Use fallback location tree to select one district from each province:

| Province      | Test District   |
| ------------- | --------------- |
| Koshi         | Sunsari         |
| Madhesh       | Siraha          |
| Bagmati       | Kathmandu       |
| Gandaki       | Kaski (Pokhara) |
| Lumbini       | Rupandehi       |
| Karnali       | Surkhet         |
| Sudurpashchim | Kailali         |

For each:

1. Select the district
2. Verify delivery quote appears ✅
3. No errors ✅

---

## What Was Broken (Before Fix)

```
User selects: Kathmandu Metropolitan City, Kathmandu
↓
dbGetActiveZones() fails (USE_DB=false, no DB access)
↓
Returns empty array [] ← BUG: No zones at all
↓
resolveZone() tries to find a match
↓
No zones exist → No fallback zone → Returns null
↓
Error: "We don't deliver to Kathmandu Metropolitan City, Kathmandu yet."
```

---

## What Works Now (After Fix)

```
User selects: Kathmandu Metropolitan City, Kathmandu
↓
dbGetActiveZones() fails (USE_DB=false, no DB access)
↓
Returns [fallbackZone] ← FIX: One catch-all zone
  {
    id: "fallback-nepal-delivery"
    isFallback: true        ← Matches ANY location
    minDays: 2, maxDays: 5
    standardCharge: 100
  }
↓
resolveZone() matches to fallback zone ✅
↓
Delivery quote: 2–5 days, Rs. 100
↓
Checkout works ✅
```

---

## Test Verification

### Command Line: Run Unit Tests

```bash
npm test
```

Expected output:

```
✔ Fallback zone covers all Nepal locations when database unavailable
✔ resolveZone should match any location to fallback zone when it's the only zone
✔ Checkout should not fail with error 'We don't deliver to...' when fallback zone is available
✔ All 30 existing tests still pass
───────────────────────────────────────────────────────
Total: 33 tests, 33 pass, 0 fail ✅
```

### Browser: Check Console

When checkout loads delivery quote, you should **NOT** see:

- ❌ `We don't deliver to [location] yet.`
- ❌ `Database query failed` error in checkout flow
- ❌ `Cannot read property 'find' of undefined` (null zones)

You **SHOULD** see:

- ✅ Delivery estimate: "2–5 days"
- ✅ Delivery charge: "Rs. 100"
- ✅ Order review page loads

---

## Rollback (If Needed)

If you need to revert this fix:

1. Open `backend/repositories/shipping/shipping.repo.ts`
2. Find the `dbGetActiveZones()` function (line 271)
3. Change the catch block back to:
   ```typescript
   catch (error) {
     const zones: ZoneWithLocations[] = [];
     zoneCache = { at: Date.now(), zones };
     return zones;
   }
   ```
4. Save and restart

This returns to the old empty-zone behavior (broken checkout).

---

## Success Criteria

✅ All unit tests pass (33/33)
✅ Checkout works for Kathmandu
✅ Checkout works for all other Nepal locations
✅ No "We don't deliver to..." error
✅ Delivery quote shows Rs. 100 and 2–5 days estimate
✅ User can complete order

---

## Notes

- The fallback zone is **never used** when the database is available (real zones take precedence)
- This is a **temporary bridge** during the `USE_DB=false` migration period
- Once database migrations are applied and `USE_DB=true`, real admin-configured zones are used
- No user data is lost; this is purely a graceful fallback mechanism
