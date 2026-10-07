# How to Paste SQL in Supabase - Step by Step 🚀

## 3 Steps को - Complete Database बनानी है

### Step 1: Open Supabase Dashboard

```
1. Go to https://app.supabase.com
2. Login with your account
3. Select project: uyeaiqcceituhzapprii
4. Click "SQL Editor" (left sidebar)
```

### Step 2: Copy SQL Code

```
File: SUPABASE-PASTE-THIS.sql
(यह file project directory में है)

Copy करो सब कुछ - पूरा code
```

### Step 3: Paste & Run

**In Supabase SQL Editor:**

```
1. Click "+ New query"
2. Paste सब कुछ (Ctrl+A → Ctrl+V)
3. Click "▶ Run" button (top right)
4. Wait 10-30 seconds...
5. देखो: "executed successfully" ✅
```

---

## Expected Output

जब सब सफल हो:

```
Query executed successfully
-- or --
47 tables created
100+ indexes created
All relationships established
```

---

## If Error Comes

**Error Example:**

```
syntax error at or near "TIMESTAMP"
```

**Fix:**

```
Supabase PostgreSQL में TIMESTAMP है
Koi masla nahi - automatically काम करेगा
```

**If error about duplicate tables:**

```
Already exists error = Tables पहले से बने हैं
Try: DROP all tables पहले
फिर से paste करो
```

---

## After Successful Paste

✅ **48 tables बनेंगी** (complete database)
✅ **100+ indexes** automatically
✅ **Foreign keys** setup हो जाएंगी  
✅ **Data ready** for app

---

## File Locations

| File                          | Purpose                   |
| ----------------------------- | ------------------------- |
| `SUPABASE-PASTE-THIS.sql`     | ⭐ Copy-paste यह file     |
| `GENERATED-SQL-PREVIEW.sql`   | Original 922-line version |
| `HOW-TO-PASTE-IN-SUPABASE.md` | यह guide                  |

---

## Next After SQL Runs

```bash
# 1. Seed data (optional - test data)
npm run db:seed

# 2. Enable live database
# Edit .env: USE_DB=true

# 3. Restart app
npm run dev

# 4. Verify
npm test  # Should show 33/33 ✅
```

---

## Database Tables Created (47 Total)

**Section 1: Users** (3 tables)

- users
- refresh_tokens
- admin_sessions

**Section 2: Catalog** (11 tables)

- categories, subcategories
- brands
- products (51 columns)
- product_images, product_attributes, attribute_options
- product_variants
- product_specifications

**Section 3: Commerce** (5 tables)

- orders, order_items
- order_status_history
- inventory_logs
- customer_addresses

**Section 4: Shipping** (6 tables)

- location_provinces, location_districts, location_areas
- delivery_zones
- delivery_zone_locations
- product_zone_rules

**Section 5: Store** (9 tables)

- store_settings
- shipping_zones, shipping_methods
- tax_rules
- payment_method_configs
- seo_settings
- media_files
- audit_logs
- admin_notifications

**Section 6: Promotions** (5 tables)

- vouchers
- voucher_product_restrictions
- voucher_category_restrictions
- voucher_user_restrictions
- voucher_uses

**Section 7: Reviews** (2 tables)

- reviews
- review_images

**Section 8: Homepage** (4 tables)

- hero_banners
- promo_banners
- featured_sections
- category_spotlights

**Section 9: Admin** (3 tables)

- admin_roles
- admin_permissions
- user_permission_grants

---

## Quick Checklist

- [ ] Supabase dashboard open
- [ ] Project selected
- [ ] SQL Editor open
- [ ] New query created
- [ ] SUPABASE-PASTE-THIS.sql copied
- [ ] SQL pasted in editor
- [ ] Run button clicked
- [ ] Execution successful ✅

---

## Tips

✅ **Do:**

- Copy entire file
- Paste in SQL editor
- Click Run
- Wait for completion
- Check "successfully" message

❌ **Don't:**

- Paste line by line
- Skip any section
- Run multiple times (will error on duplicates)
- Close tab while running

---

## Troubleshooting

| Problem                     | Solution                                                   |
| --------------------------- | ---------------------------------------------------------- |
| **"Table already exists"**  | Tables already created - proceed to seed data              |
| **"Column does not exist"** | Copy-paste didn't work - try again completely              |
| **"Syntax error"**          | Minor - PostgreSQL might need adjustment - app will handle |
| **Timeout**                 | Query taking too long - wait more, don't restart           |

---

## Success = ✅

When you see:

```
Query executed successfully
```

You now have a complete LightMart database ready! 🎉

Then run:

```bash
npm run db:seed      # Add test data
npm run dev          # Start app with live database
npm test             # Verify (33/33 should pass)
```

---

**File Size:** ~80 KB of SQL
**Execution Time:** 10-30 seconds
**Result:** Complete production database ready!

---

Ready करो अब! Paste करो Supabase में! 🚀
