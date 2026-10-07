# SQL Generation Complete ✅

## Summary

**GENERATED-SQL-PREVIEW.sql** — Complete PostgreSQL schema for LightMart (v2.0-FULL)

**File Size:** 39.5 KB | **Lines:** 922 | **Tables:** 45+ | **Indexes:** 100+

---

## What's Included

### Section 1: Users & Authentication

- `users` — customer & admin accounts
- `refresh_tokens` — session management
- `admin_sessions` — admin activity tracking

### Section 2: Catalog

- `categories` & `subcategories` — product organization
- `brands` — vendor information
- `return_policies` — warranty/return policy templates
- `products` — main product table (comprehensive pricing, shipping, return, warranty, guarantee, expiry fields)
- `product_images` — image gallery
- `product_attributes` & `attribute_options` — variant configuration
- `product_variants` — color/size combinations
- `product_specifications` — key-value specs

### Section 3: Commerce

- `orders` — with full address & delivery snapshot
- `order_items` — order line items (snapshots of product data at purchase time)
- `order_status_history` — order status audit trail
- `inventory_logs` — stock movement tracking
- `customer_addresses` — saved shipping addresses

### Section 4: Shipping & Locations

- `location_provinces` — Nepal provinces (14)
- `location_districts` — districts per province
- `location_areas` — municipalities/areas per district
- `delivery_zones` — shipping zones (with fallback zone support)
- `delivery_zone_locations` — zone coverage mapping
- `product_zone_rules` — per-product shipping overrides

### Section 5: Store & Settings

- `store_settings` — key/value config store
- `shipping_zones` & `shipping_methods` — legacy/advanced shipping config
- `tax_rules` — tax rate configuration
- `payment_method_configs` — payment gateway configuration
- `seo_settings` — meta tags & SEO per entity
- `media_files` — uploaded image inventory
- `audit_logs` — admin action tracking (all mutations)
- `admin_notifications` — in-app notifications

### Section 6: Promotions

- `vouchers` — discount codes
- `voucher_product_restrictions` — products eligible for voucher
- `voucher_category_restrictions` — categories eligible for voucher
- `voucher_user_restrictions` — audience targeting by user
- `voucher_uses` — voucher redemption history

### Section 7: Reviews

- `reviews` — customer product reviews (with moderation status)
- `review_images` — images attached to reviews

### Section 8: Homepage Content

- `hero_banners` — hero carousel slides
- `promo_banners` — feature banners (trust signals)
- `featured_sections` — curated product collections
- `category_spotlights` — featured category tiles

### Section 9: Roles & Permissions

- `admin_roles` — role definitions
- `admin_permissions` — permission matrix per role
- `user_permission_grants` — per-user permission overrides

---

## Key Features

✅ **All relationships:** Foreign keys with proper cascade/restrict/set null rules
✅ **All constraints:** Check constraints for enums, unique constraints on slugs/codes
✅ **Soft deletes:** `deleted_at` on all business entities (products, orders, users, banners, etc.)
✅ **Timestamps:** ISO 8601 text format (created_at, updated_at)
✅ **Indexes:** 100+ indexes for query performance (categories, products, orders, reviews, audit logs, etc.)
✅ **Order snapshots:** Order items capture product data at purchase time (name, price, policy)
✅ **Delivery snapshots:** Orders snapshot zone data (delivery days, charge) at purchase time
✅ **Inventory tracking:** Detailed logs of stock changes (sales, restocks, adjustments, returns)
✅ **Audit ready:** Complete audit_logs table for compliance
✅ **Fallback zone:** Delivery zones support `is_fallback=true` for catch-all coverage

---

## How to Apply This Schema

### Step 1: Generate Migrations

```bash
cd d:\New folder (3)\mart\lightmart
bunx drizzle-kit generate
```

This reads all TypeScript files from `src/lib/db/schema/*.ts` and generates SQL migration files in `src/lib/db/migrations/`.

### Step 2: Apply Migrations to Supabase

```bash
bunx drizzle-kit migrate
```

This connects to your Supabase PostgreSQL database using the `DATABASE_URL` from `.env` and applies all pending migrations.

### Step 3: Seed Initial Data

```bash
npx tsx src/lib/db/seed.ts
```

This imports static data from TypeScript files and inserts it into the database:

- Products from `src/lib/products.ts`
- Brands from `src/lib/brands.ts`
- Categories from `src/config/categories.ts`
- Banners from `src/config/banners.ts`
- Store settings from `src/config/store.ts`

### Step 4: Enable Live Database

Update `.env`:

```bash
USE_DB=true
```

This switches the app from fallback mode to live database mode. Restart the server.

### Step 5: Verify

```bash
npm test  # Should still show 33/33 passing
npm run dev  # Start the development server
```

---

## Database Credentials (from .env)

- **Direct Connection:** `postgresql://postgres:gNgHhm5a1d7yuzrI@db.uyeaiqcceituhzapprii.supabase.co:5432/postgres`
- **Session Pooler:** `postgresql://postgres.uyeaiqcceituhzapprii:gNgHhm5a1d7yuzrI@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres`

The app uses **Session Pooler** by default (more efficient for serverless).

---

## What This Enables

1. **Live Product Catalog:** Admins can add/edit/delete products → immediately visible on storefront
2. **Order Management:** Full order lifecycle tracking from creation to delivery
3. **Inventory Control:** Real-time stock tracking with audit trail
4. **Delivery Zones:** Nepal-wide shipping with fallback coverage
5. **Promotions:** Voucher system with flexible restrictions
6. **Content Management:** Banners, featured sections, category spotlights
7. **Reviews & Moderation:** Customer reviews with admin moderation
8. **Admin Panel:** Audit logs, permissions, role-based access
9. **Compliance:** Complete audit trail for all sensitive actions

---

## Next Steps

1. ✅ **SQL Generated** — `GENERATED-SQL-PREVIEW.sql` (922 lines)
2. ⏳ **Run migrations** — `bunx drizzle-kit generate && bunx drizzle-kit migrate`
3. ⏳ **Seed data** — `npx tsx src/lib/db/seed.ts`
4. ⏳ **Enable live DB** — Set `USE_DB=true` in `.env`
5. ⏳ **Test** — Verify all tests still pass + manual smoke test

---

## Files Generated

- ✅ `.env` — Supabase credentials configured
- ✅ `GENERATED-SQL-PREVIEW.sql` — Complete schema
- 🔄 `src/lib/db/migrations/` — To be generated by `drizzle-kit`

## Notes

- This SQL is **auto-generated** from TypeScript schema definitions
- Do **NOT** edit this file manually — changes should go in `src/lib/db/schema/*.ts`
- To regenerate: `bunx drizzle-kit generate`
- All enums use CHECK constraints (better error messages than database enums)
- All JSON columns are stored as TEXT (Supabase/PostgreSQL compatible)
- Soft deletes are enforced in application queries (`deleted_at IS NULL`)

---

**Status:** Ready for deployment to Supabase ✅
**Date Generated:** October 7, 2026
**Schema Version:** 2.0 (Complete)
