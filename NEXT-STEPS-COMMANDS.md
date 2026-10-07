# Next Steps - Exact Commands 🚀

## Current Situation

✅ **Schema:** Complete (47 tables)
✅ **Migrations:** Ready (3 files)
✅ **Config:** Ready (.env set)
❌ **Network:** Blocked (DNS issue to Supabase)
✅ **App:** Works with fallback data

---

## What You Need to Do

### BLOCKED: Cannot Connect to Supabase

Your machine cannot reach `db.uyeaiqcceituhzapprii.supabase.co` (DNS resolution failure).

**Fix this first:**

```bash
# Test if you can reach Supabase
nslookup db.uyeaiqcceituhzapprii.supabase.co

# If it fails, try:
# 1. Different internet (phone hotspot, coffee shop, etc.)
# 2. Disable VPN if using
# 3. Check firewall isn't blocking port 5432
# 4. Restart network adapter
# 5. Contact ISP if port is blocked
```

---

## Once Network is Fixed - Run These 3 Commands

### Command 1: Apply Migrations

```bash
cd "d:\New folder (3)\mart\lightmart"
npm run db:migrate
```

**What it does:**

- Reads `.env` for DATABASE_URL
- Connects to Supabase PostgreSQL
- Applies 3 migration files
- Creates 47 tables with indexes

**Expected output:**

```
> db:migrate
> drizzle-kit migrate

✓ Applied 3 migrations
Successfully synced database schema
```

### Command 2: Seed Initial Data

```bash
npm run db:seed
```

**What it does:**

- Reads from `src/lib/products.ts`
- Reads from `src/lib/brands.ts`
- Reads from `src/config/categories.ts`
- Reads from `src/config/banners.ts`
- Inserts all into Supabase

**Expected output:**

```
Seeding database with initial data...
✓ Inserted X products
✓ Inserted Y brands
✓ Inserted Z categories
✓ Inserted W banners
Seeding complete!
```

### Command 3: Update .env

```bash
# Open .env and change:
USE_DB=false
# To:
USE_DB=true
```

Or use sed (if you have it):

```bash
sed -i 's/USE_DB=false/USE_DB=true/' .env
```

Or in PowerShell:

```powershell
(Get-Content .env) -replace 'USE_DB=false', 'USE_DB=true' | Set-Content .env
```

---

## Verify Everything Works

### Step 1: Run Tests

```bash
npm test
# Should show: 33/33 tests passing ✅
```

### Step 2: Start Dev Server

```bash
npm run dev
# Should show: Server running on http://localhost:5173
```

### Step 3: Check Storefront

- Open http://localhost:5173/shop
- Should show products from Supabase database
- Not fallback data anymore

### Step 4: Check Admin (if available)

- Try to access admin panel
- Should load admin data from database

---

## Complete Timeline (When Ready)

```bash
# Step 0: Fix network (manual - different internet, firewall, etc.)

# Step 1: Apply schema to Supabase (takes ~10 seconds)
npm run db:migrate

# Step 2: Insert initial data (takes ~5 seconds)
npm run db:seed

# Step 3: Enable live database (manual - edit .env)
USE_DB=true

# Step 4: Restart app (manual - close and restart)
npm run dev

# Step 5: Verify (manual - visit http://localhost:5173)
# Open browser and check if data loaded from database
```

---

## What Each Command Does

### `npm run db:generate`

- Reads TypeScript schema files
- Compares with previous migrations
- Generates new migration if schema changed
- (Already ran - no new changes)

### `npm run db:migrate`

- Reads migrations from `src/lib/db/migrations/`
- Connects to Supabase using DATABASE_URL
- Applies each migration in order
- Creates all 47 tables

### `npm run db:seed`

- Connects to Supabase using DATABASE_URL
- Reads static data from TypeScript files
- Inserts into database
- Use case: First-time data population

### `npm run db:studio`

- Opens Drizzle Studio UI (web interface)
- Shows database tables and data visually
- Can query and view data
- (Useful for debugging)

---

## Troubleshooting Commands

### If Migration Fails

**Check DATABASE_URL:**

```bash
echo $env:DATABASE_URL
# Should show: postgresql://postgres.uyeaiqcceituhzapprii:...
```

**Test connection manually:**

```bash
node test-db-connection.mjs
# Should show: ✅ Connection SUCCESS!
```

**Verify Supabase project:**

- Open https://app.supabase.com
- Login
- Check project isn't paused
- Go to Settings → Database → copy connection string
- Compare with your .env

### If Seed Fails

**Check database has tables:**

```bash
npm run db:studio
# Should show all 47 tables in web UI
```

**Manually verify:**

```bash
# In Supabase SQL editor:
SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';
# Should show: 47
```

### If App Still Uses Fallback Data

**Double-check USE_DB:**

```bash
grep "USE_DB" .env
# Should show: USE_DB=true
```

**Restart dev server:**

```bash
# Ctrl+C to stop
# Then:
npm run dev
```

**Check database connection in app:**

- Open browser dev console (F12)
- Check network tab
- Requests should go to Supabase endpoints

---

## Environment Variables Explained

In `.env`:

```bash
# For migration tool (direct connection - no pooling)
DATABASE_DIRECT_URL=postgresql://postgres:...@db.uyeaiqcceituhzapprii.supabase.co:5432/postgres

# For app (session pooler - for serverless)
DATABASE_URL=postgresql://postgres.uyeaiqcceituhzapprii:...@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres

# Turn on live database
USE_DB=true

# JWT secrets (for auth)
JWT_ACCESS_SECRET=...
JWT_REFRESH_SECRET=...

# Supabase keys (optional, for future)
SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SECRET_KEY=...
```

---

## Quick Reference Card

```
📍 Current State:
   Schema ✅ | Migrations ✅ | Config ✅ | Network ❌ | Live DB ❌

🔌 Blocked On:
   Cannot resolve db.uyeaiqcceituhzapprii.supabase.co
   → Try different internet or fix firewall

📋 When Network Fixed:
   npm run db:migrate        (Apply SQL)
   npm run db:seed           (Insert data)
   Set USE_DB=true          (Enable live DB)
   npm run dev              (Restart app)

✅ Verify:
   npm test                 (Should pass)
   npm run dev             (Check storefront)
   http://localhost:5173  (View in browser)

📊 Status After:
   Schema ✅ | Migrations ✅ | Config ✅ | Network ✅ | Live DB ✅
```

---

## Files Ready to Use

```
✅ Migrations:      src/lib/db/migrations/000*.sql
✅ Seed script:     scripts/db/seed.ts
✅ Schema files:    src/lib/db/schema/*.ts
✅ Config file:     drizzle.config.ts
✅ DB client:       src/lib/db/client.ts
✅ Environment:     .env
```

---

## Still Stuck?

**Check these files:**

1. `DATABASE-SETUP-BLOCKED.md` - Network troubleshooting
2. `SUPABASE-CONNECTION-STATUS.md` - Connection issues
3. `SETUP-SUMMARY.md` - Complete overview
4. `test-db-connection.mjs` - Connection test

**Or try:**

```bash
npm run db:studio
# Opens web UI for Drizzle Studio
# Shows if you can at least reach the DB visualization
```

---

## Success Checklist

After running all commands:

- [ ] `npm run db:migrate` completed without errors
- [ ] `npm run db:seed` completed without errors
- [ ] `.env` has `USE_DB=true`
- [ ] `npm test` shows 33/33 passing
- [ ] `npm run dev` starts without errors
- [ ] http://localhost:5173/shop shows database products
- [ ] Admin panel (if exists) loads database data

**When all checked:** ✅ You're done! Live database is active.

---

**Last Updated:** October 7, 2026
**Status:** Waiting for network fix
**Next Action:** Fix DNS/network connectivity, then run 3 commands above
