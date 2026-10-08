# Festival Deals — Admin Management Guide

## Overview

Festival Deals section is now **fully dynamic and database-driven**. Admin panel se products manually add kar sakte ho kisi bhi festival ke liye.

---

## What Changed

### ✅ Before (Static/Hardcoded)
```
Festival Deals = Products with discounts (auto-filtered)
❌ Kuch bhi customize nahi kar sakte
❌ Admin panel se control nahi
```

### ✅ After (Database-Driven)
```
Festival Deals = Admin-managed curated product list
✓ Customize heading, emoji, description
✓ Select specific products
✓ Admin panel se fully manage kariye
✓ Dashain, Chhath, ya General festival type
```

---

## Database Schema

**Table**: `festival_deals`

```sql
- id                  → Unique ID
- heading             → "Festival Deals" ya custom heading
- description         → "Celebrate Dashain with amazing..."
- festivalType        → 'dashain' | 'chhath' | 'general'
- productIds          → JSON array of product IDs
- limitCount          → Kitne products dikhane hain (default: 8)
- emoji               → "🎊" ya "🌅" ya custom
- bgGradient          → Tailwind gradient class (optional)
- sortOrder           → Display order
- isActive            → Active/inactive
- startsAt, endsAt    → Date range (optional)
```

---

## How to Add Festival Deals

### Step 1: Access Admin Panel
```
URL: http://localhost:3000/admin
Email: admin@lightmart.local
Password: admin@123
```

### Step 2: Navigate to Festival Deals Section
(Add new Admin Menu Item as shown below)

### Step 3: Create New Festival Deal
```
Form Fields:
├─ Heading           : "🎊 Festival Deals"
├─ Description       : "Celebrate Dashain with amazing discounts"
├─ Festival Type     : [Dashain] [Chhath] [General]
├─ Emoji             : "🎊"
├─ Limit Count       : 8 (products to show)
├─ Product Selection : Select products from list
└─ BG Gradient       : (optional, default = theme)
```

### Step 4: Publish
Click **"Save Festival Deal"** button

---

## Code Files Added/Modified

### New Files
```
src/lib/festival-deals.ts
  └─ Server functions for managing deals

src/lib/db/schema/homepage.ts
  └─ Added festivalDeals table schema

src/lib/db/migrations/0003_*.sql
  └─ Database migration
```

### Modified Files
```
src/components/home/FestiveDealsSection.tsx
  └─ Now loads from database instead of filtering products
```

---

## Creating Admin UI (Next Steps)

To fully manage Festival Deals from admin panel, you need to create:

### 1. Create `src/routes/admin/festival-deals.tsx`
```typescript
import { createServerFn } from "@tanstack/start";
import { createFestivalDeal, updateFestivalDeal, deleteFestivalDeal, getAllFestivalDeals } from "@/lib/festival-deals";

export const createFestivalDealFn = createServerFn({ method: "POST" })
  .validator(z.object({ /* fields */ }))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    await requirePermission(admin, "content", "edit");
    return await createFestivalDeal(data);
  });

// Similar functions for update, delete, list
```

### 2. Create `src/routes/admin/festival-deals/new.tsx`
```typescript
// Form to create new festival deal
// Product multi-select
// Preview
```

### 3. Create `src/routes/admin/festival-deals/$id.tsx`
```typescript
// Edit existing festival deal
```

---

## Example: Add Festival Deal Programmatically

```typescript
import { createFestivalDeal } from "@/lib/festival-deals";

const result = await createFestivalDeal({
  heading: "🎊 Festival Deals",
  description: "Celebrate Dashain with amazing discounts",
  festivalType: "dashain",
  productIds: JSON.stringify(["prod_001", "prod_002", "prod_003"]),
  limitCount: 8,
  emoji: "🎊",
  isActive: true,
});

if (result.success) {
  console.log("Festival deal created:", result.deal?.id);
}
```

---

## Frontend Display

The `FestiveDealsSection` component automatically:
1. Detects current festival (Dashain/Chhath)
2. Fetches active deal from database
3. Loads product IDs from deal
4. Matches products with actual product data
5. Displays products with custom heading & emoji

```typescript
// Example output:
🎊 Festival Deals
Celebrate Dashain with amazing discounts

[Product Cards Grid - 8 items]
```

---

## Database Query Examples

### Get all Dashain deals
```typescript
import { getFestivalDeals } from "@/lib/festival-deals";

const deals = await getFestivalDeals("dashain");
```

### Get specific deal
```typescript
import { getFestivalDealById } from "@/lib/festival-deals";

const deal = await getFestivalDealById("deal_123");
```

### Update deal
```typescript
import { updateFestivalDeal } from "@/lib/festival-deals";

await updateFestivalDeal("deal_123", {
  heading: "Updated Heading",
  isActive: false,
});
```

---

## Migration Steps

1. **Database Migration** ✅
   ```bash
   npm run db:migrate
   ```
   This creates the `festival_deals` table

2. **Add to Seed (Optional)**
   ```typescript
   // src/lib/db/seed.ts - Add sample deal
   ```

3. **Create Admin UI** (In Progress)
   - Festival Deals management section
   - Product picker
   - Form UI

---

## Customization Options

### Change Emoji
```
Dashain: "🎊" → "🪷" → "✨"
Chhath:  "🌅" → "🙏" → "🕯️"
```

### Change Colors
```
bgGradient: "from-orange-500 to-red-500"
           "from-purple-500 to-pink-500"
           "from-yellow-400 to-orange-500"
```

### Multiple Deals Per Festival
```
isActive: true  → Show this deal
sortOrder: 0    → First deal displays
sortOrder: 1    → Second deal (if needed)
```

---

## Benefits

✅ **Full Admin Control** — Create/edit/delete deals anytime  
✅ **Flexible** — Support Dashain, Chhath, or general promotions  
✅ **Curated** — Hand-pick products instead of auto-filter  
✅ **Seasonal** — Set start/end dates  
✅ **Live** — Changes reflect immediately on storefront  
✅ **Database-Backed** — Survives server restarts  

---

## What's Ready

| Component | Status |
|-----------|--------|
| Database Schema | ✅ Done |
| Server Functions | ✅ Done |
| Frontend Display | ✅ Done |
| Admin UI | 🔄 TODO |
| Admin Routes | 🔄 TODO |
| Admin Forms | 🔄 TODO |

---

## Next: Admin UI Implementation

Jab aap ready ho tab admin panel UI banainge for:
- List all festival deals
- Create new deal
- Edit existing deal
- Delete deal
- Product selector

**Ask me**: "Admin UI bana de Festival Deals ke liye" 🚀
