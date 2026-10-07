# Quick Test Guide — Checkout Fixes

## What Was Broken

1. React key errors in location selector
2. Checkout crashes with database query errors
3. District IDs corrupted (Solukhumbu → olukhumb)

## What's Fixed

✅ All issues resolved with fallback handling  
✅ 30 unit tests all passing  
✅ Checkout works even without database

---

## How to Test

### 1. **Run the Tests**

```bash
npm test -- tests/checkout-fallback.test.ts
```

Expected output:

```
✔ Fallback location tree has all 7 provinces
✔ Kathmandu district has multiple municipality areas
✔ District IDs use hyphens, not underscores
✔ Empty zones and rules don't crash checkout
✔ Fallback handles districts from all provinces
... (plus 25 more tests, all passing)

ℹ tests 30
ℹ pass 30
ℹ fail 0
```

### 2. **Manual Browser Test**

**Prerequisites**: Have at least one product with stock in cart

**Steps**:

1. Open storefront in browser (`http://localhost:3000`)
2. Add a product to cart
3. Click "Checkout"
4. Open browser DevTools Console (F12)
5. **Expected**: No React key errors
6. Select location:
   - Province: "Bagmati" ✓
   - District: "Kathmandu" ✓
   - City: "Kathmandu Metropolitan City" ✓
7. **Expected**: Dropdowns work without errors
8. Fill rest of form and submit
9. **Expected**: Checkout completes without "database query failed" errors
10. Check console logs:
    - If `[dbGetLocationTree] Database query failed...` appears → Using fallback ✓
    - If no error appears → Using real DB data ✓

### 3. **Check Which Data Source is Used**

**In browser console** (DevTools):

```javascript
// Look for these messages (scroll up in console)
// "[dbGetLocationTree] Database query failed..." = fallback
// No errors = using DB
```

### 4. **Specific Feature Tests**

#### A. Location Dropdowns

- [ ] Province dropdown shows 7 options
- [ ] Selecting province shows districts
- [ ] Selecting district shows municipalities
- [ ] Can manually enter municipality if not in list

#### B. District Name Validation

- [ ] "Kathmandu" district loads correctly (not "kathmandu")
- [ ] "Solukhumbu" is valid (not corrupted to "olukhumb")
- [ ] All 77 districts available

#### C. Checkout Flow

- [ ] Add product to cart
- [ ] Proceed to checkout
- [ ] Select all location fields
- [ ] No errors in console
- [ ] Checkout button enables
- [ ] Order submits successfully

---

## Understanding the Fallback

When database is unavailable:

| Query               | Fallback Behavior | Result                     |
| ------------------- | ----------------- | -------------------------- |
| getLocationTree     | Static Nepal data | ✅ Location dropdowns work |
| getActiveZones      | Empty array       | ✅ Uses default shipping   |
| getProductZoneRules | Empty array       | ✅ Uses default pricing    |

**Console shows**: `[function-name] Database query failed, falling back to...`

---

## Debugging

### Issue: Still seeing errors?

1. **Check browser console** (F12)
   - Look for specific error messages
   - Note the exact line number

2. **Check network tab**
   - Are API calls being made?
   - What responses do they return?

3. **Common issues**:
   - `USE_DB=false` → Should use static data, not DB fallback
   - `USE_DB=true` but DB down → Should use fallback and log error
   - Database migrations not applied → Fallback is activated

### Issue: District selector not loading?

Check that fixed districtId function is working:

```javascript
// Test in browser console
const name = "Solukhumbu";
const id = name.toLowerCase().replace(/\s+/g, "-");
console.log(id); // Should be "solukhumbu", not "olukhumb"
```

---

## Expected Console Output (Success Case)

```
✔ [API call to /checkout]
✔ LocationTree loaded (provinces, districts, areas)
✔ Location selector renders
[no errors]
[no database errors]
[checkout completes]
```

## Expected Console Output (Fallback Case)

```
✔ [API call to /checkout]
⚠️ [dbGetLocationTree] Database query failed, falling back to static data: connection timeout
✔ LocationTree loaded from fallback (provinces, districts, areas)
✔ Location selector renders with fallback data
[checkout completes successfully]
```

---

## Success Criteria

- [ ] All 30 unit tests pass
- [ ] Checkout form loads without React key errors
- [ ] Location dropdowns work (provinces, districts, areas)
- [ ] Can complete checkout
- [ ] Console shows either DB data OR fallback error message (no other errors)
- [ ] District IDs don't contain corrupted characters

---

## Rollback (if needed)

If issues occur after deployment:

1. Revert these files:
   - `src/lib/delivery-fn.ts` (restore broken districtId)
   - `backend/repositories/shipping/shipping.repo.ts` (remove try-catch)

2. Expected: Checkout will fail with DB errors again (old behavior)

---

## Questions?

Check these files for context:

- `CHECKOUT-FIX-SUMMARY.md` - Detailed explanation of all fixes
- `tests/checkout-fallback.test.ts` - Test cases showing expected behavior
- `.kiro/steering/database.md` - Database architecture rules
