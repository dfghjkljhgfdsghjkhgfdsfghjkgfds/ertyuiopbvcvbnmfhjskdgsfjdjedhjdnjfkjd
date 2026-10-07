# Checkout Delivery Flow — Before & After Fix

## BEFORE FIX (BROKEN) ❌

```
User at Checkout
    ↓
"Select your delivery location"
    ↓
User selects: Kathmandu Metropolitan City, Kathmandu
    ↓
Checkout calls: loadDeliveryContext(destination, productIds)
    ↓
Function calls: dbGetActiveZones()
    ↓
Database query FAILS
    │ (USE_DB=false, no DB connection)
    │
    └─→ CATCH BLOCK
        ↓
        Returns: zones = [] ← EMPTY ARRAY ❌
        ↓
loadDeliveryContext returns:
{
  zones: [],  ← NO ZONES AVAILABLE
  rules: []
}
    ↓
quoteProduct() calls: resolveZone(zones, location)
    ↓
resolveZone() tries to find match:
    │
    ├─ For each zone in zones:  (nothing to iterate)
    │   └─ Try to match location (no zones, so never happens)
    │
    └─ No match found
        ↓
        Tries fallback: zones.find(z => z.isFallback)
        ↓
        NONE FOUND! (zones array is empty) ← BUG
        ↓
        Returns: null
    ↓
quoteProduct() gets null zone:
    ↓
    Returns: {
      available: false,
      reason: "We don't deliver to Kathmandu Metropolitan City, Kathmandu yet." ← ERROR ❌
    }
    ↓
Error shown to user:
╔════════════════════════════════════════════════════════╗
║  We don't deliver to Kathmandu Metropolitan City,      ║
║  Kathmandu yet.                                        ║
║                                                        ║
║  [Try a different address]                             ║
╚════════════════════════════════════════════════════════╝
    ↓
User CANNOT complete checkout ❌❌❌
```

---

## AFTER FIX (WORKING) ✅

```
User at Checkout
    ↓
"Select your delivery location"
    ↓
User selects: Kathmandu Metropolitan City, Kathmandu
    ↓
Checkout calls: loadDeliveryContext(destination, productIds)
    ↓
Function calls: dbGetActiveZones()
    ↓
Database query FAILS
    │ (USE_DB=false, no DB connection)
    │
    └─→ CATCH BLOCK
        ↓
        Creates fallback zone:
        {
          id: "fallback-nepal-delivery",
          name: "Nepal Delivery (Default)",
          isFallback: true,  ← CATCH-ALL FLAG ✅
          minDays: 2,
          maxDays: 5,
          standardCharge: 100,
          locations: []      ← COVERS EVERYTHING
        }
        ↓
        Returns: zones = [fallbackZone] ← HAVE A ZONE ✅
        ↓
loadDeliveryContext returns:
{
  zones: [fallbackZone],  ← ZONE AVAILABLE ✅
  rules: []
}
    ↓
quoteProduct() calls: resolveZone(zones, location)
    ↓
resolveZone() tries to find match:
    │
    ├─ For each zone in zones:
    │   │
    │   └─ fallbackZone:
    │       isActive? YES ✓
    │       Try to match location → score = 0 (no specific locations)
    │
    └─ No specific match found → score = 0
        ↓
        Tries fallback: zones.find(z => z.isFallback && z.isActive) ✅
        ↓
        FOUND! fallbackZone has isFallback=true
        ↓
        Returns: fallbackZone ✅
    ↓
quoteProduct() gets fallbackZone:
    ↓
    Calculates terms (all available) ✅
    ↓
    Returns: {
      available: true,
      estimate: {
        minDays: 2,
        maxDays: 5,
        label: "Estimated delivery: 2–5 days"
      },
      charge: 100,
      chargeType: "standard"
    } ← SUCCESS ✅
    ↓
Order Review Page:
╔════════════════════════════════════════════════════════╗
║  Order Summary                                         ║
║  ─────────────────────────────────────────────────────║
║                                                        ║
║  Items: 1                                              ║
║  Subtotal: Rs. 5,000                                   ║
║                                                        ║
║  Delivery to: Kathmandu Metropolitan City, Kathmandu   ║
║  Estimated arrival: 2–5 days ✓                         ║
║  Delivery charge: Rs. 100                              ║
║                                                        ║
║  Total: Rs. 5,100                                      ║
║                                                        ║
║  [Proceed to Payment] ✓                                ║
╚════════════════════════════════════════════════════════╝
    ↓
User CAN complete checkout ✅✅✅
```

---

## Zone Resolution Logic (How It Works)

```
┌─────────────────────────────────────────────────────────────────┐
│ resolveZone(zones, location)                                    │
└─────────────────────────────────────────────────────────────────┘

1. Loop through all zones looking for a match
   ┌────────────────────────────────────────┐
   │ For each zone:                         │
   │  - Area match? → score = 3 (highest)   │
   │  - District match? → score = 2         │
   │  - Province match? → score = 1         │
   │  - No match? → score = 0 (skip zone)   │
   └────────────────────────────────────────┘
       ↓
   Found best match?
       │
       ├─→ YES: Return zone ✓
       │
       └─→ NO: Continue to step 2

2. No specific match found → Look for fallback zone
   ┌────────────────────────────────────────┐
   │ Find zone where:                       │
   │  - isFallback = true                   │
   │  - isActive = true                     │
   │  - deletedAt = null                    │
   └────────────────────────────────────────┘
       ↓
   Found fallback?
       │
       ├─→ YES: Return fallback zone ✓
       │
       └─→ NO: Return null (ERROR) ❌

┌─────────────────────────────────────────────────────────────────┐
│ BEFORE FIX:                                                     │
│  Step 1 → No zones in list (zones = [])                         │
│  Step 2 → No fallback to find (empty list)                      │
│  Result → null → ERROR ❌                                        │
├─────────────────────────────────────────────────────────────────┤
│ AFTER FIX:                                                      │
│  Step 1 → No specific match (fallbackZone locations = [])       │
│  Step 2 → Find fallback (isFallback = true) ✓                   │
│  Result → fallbackZone → SUCCESS ✅                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## Configuration Timeline

```
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 1: INITIAL DEPLOYMENT (Now) USE_DB=false                │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Database: ❌ Not available (migrations pending)                │
│  Zone source: Fallback zone (catch-all)                         │
│  Coverage: All Nepal                                            │
│  Delivery time: 2–5 days                                        │
│  Charge: Rs. 100                                                │
│  Checkout status: ✅ WORKS                                      │
│                                                                 │
│  Risk: LOW (fallback is graceful and reasonable)                │
│  Admin can: Use storefront, checkout works for users            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                            ↓ (when ready)
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 2: DATABASE MIGRATION (Later) USE_DB=true               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Steps:                                                         │
│  1. Run: bunx drizzle-kit migrate                              │
│  2. Run: npx tsx src/lib/db/seed.ts                            │
│  3. Set: USE_DB=true in environment                            │
│                                                                 │
│  Database: ✅ Available (migrations applied)                    │
│  Zone source: Real admin-configured zones                       │
│  Coverage: As configured by admin                               │
│  Delivery time: As configured per zone                          │
│  Charge: As configured per zone                                │
│  Checkout status: ✅ WORKS (with full features)                │
│                                                                 │
│  Risk: NONE (fallback not used; real zones take over)          │
│  Admin can: Manage zones, pricing, delivery rules              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Summary

**Key Insight**: The fallback zone is a **bridge**, not a replacement.

- **During migration** (USE_DB=false): Users get basic delivery in all Nepal
- **After migration** (USE_DB=true): Admin has full control via real zones
- **Transition**: Automatic, no code changes needed

The fix ensures checkout **never fails** due to missing zones, while allowing the application to evolve from static data to database-driven functionality.
