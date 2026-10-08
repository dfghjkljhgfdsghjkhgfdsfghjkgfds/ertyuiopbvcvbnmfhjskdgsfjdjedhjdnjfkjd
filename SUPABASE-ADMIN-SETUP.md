# 🔐 Supabase Admin Setup — Complete Guide

**Goal**: Setup Supabase database, seed data, और admin user create करना  
**Status**: Step-by-step instructions  
**Time**: 10-15 minutes  

---

## 📋 Prerequisites

- Supabase account (create at https://supabase.com)
- `.env` file with Supabase credentials (already configured)
- Node.js installed

---

## Step 1: Create Supabase Project

1. Go to https://supabase.com/dashboard
2. Click **"New Project"**
3. Enter:
   - **Project Name**: `lightmart`
   - **Database Password**: Create a strong password
   - **Region**: Choose closest to your location (e.g., `ap-southeast-1` for Asia)
4. Click **"Create new project"**
5. Wait 2-3 minutes for project to initialize

---

## Step 2: Get Connection Credentials

Once project is created:

1. Go to **Settings** → **Database**
2. Under "Connection string", copy the **PostgreSQL connection string**
3. It looks like: `postgresql://postgres:PASSWORD@HOST:5432/postgres?sslmode=require`

Or use **Connection Pooler** for better performance:
- Click **"Connection pooler"** tab
- Copy that connection string instead

**⚠️ Important**: Your connection string contains your password. **Keep it secret!**

---

## Step 3: Update `.env` File

Open `.env` in your project root and update:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@YOUR_HOST:5432/postgres?sslmode=require
DATABASE_AUTH_TOKEN=
USE_DB=true
```

**Where to find YOUR_PASSWORD and YOUR_HOST**:
- Go to Supabase Dashboard → **Settings** → **Database**
- Look for "Connection string" - extract password and host from there

**Example**:
```env
# ❌ WRONG
DATABASE_URL=postgresql://postgres:password@db.example.com:5432/postgres

# ✅ CORRECT (with exact format from Supabase)
DATABASE_URL=postgresql://postgres.[PROJECT-ID]:YOUR_PASSWORD@db.uyeaiqcceituhzapprii.supabase.co:5432/postgres?sslmode=require
```

---

## Step 4: Run Database Migrations

After updating `.env`, run:

```bash
npm run db:migrate
```

**Expected output**:
```
✓ Applied 5 migrations
```

If you get **connection error**, check:
- `.env` DATABASE_URL is correct
- Network allows port 5432 (your ISP/firewall)
- Password doesn't contain special characters that need escaping

---

## Step 5: Seed Database

Run:

```bash
npm run db:seed
```

**Expected output**:
```
🌱 LightMart Database Seed

  Applying migrations...
  ✓ Migrations applied

  → Seeding roles & permissions...
     ✓ 6 roles, 24 permissions
  → Seeding categories & subcategories...
     ✓ 8 categories, 12 subcategories
  → Seeding brands...
     ✓ 5 brands
  → Seeding products & images...
     ✓ 25 products, 75 images
  → Seeding homepage content...
     ✓ 4 hero banners, 2 promo banners, 3 sections, 4 spotlights
  → Seeding store settings...
     ✓ 23 store settings
  → Seeding payment method configs...
     ✓ 2 payment methods

✅ Seed complete.
```

---

## Step 6: Create Admin User (Important!)

Now you need to create the **first admin user**. There are two ways:

### Option A: Via SQL in Supabase Dashboard (Easiest)

1. Go to Supabase Dashboard → **SQL Editor**
2. Click **"+ New Query"**
3. Paste this SQL:

```sql
-- Create first admin user
INSERT INTO users (id, email, password_hash, role, created_at, updated_at)
VALUES (
  'usr_' || to_char(now(), 'YYYYMMDDHH24MISS') || '_admin01',
  'admin@lightmart.local',
  '$2b$12$...PASTE_BCRYPT_HASH_HERE...',  -- See next section
  'super_admin',
  now(),
  now()
)
ON CONFLICT DO NOTHING;
```

**But first, you need to generate the bcrypt password hash!**

---

## Step 7: Generate Password Hash

Run this command in your terminal:

```bash
node -e "require('bcryptjs').hash('admin@123', 12, (err, hash) => console.log(hash))"
```

This will output something like:
```
$2b$12$KlXzs5Z9Y8k.example9Ku9rkNqhYq.example
```

**Copy this entire hash** (including the `$2b$12$...` part)

---

## Step 8: Paste Hashed Password in SQL

Replace `PASTE_BCRYPT_HASH_HERE` with your hash. Example:

```sql
INSERT INTO users (id, email, password_hash, role, created_at, updated_at)
VALUES (
  'usr_' || to_char(now(), 'YYYYMMDDHH24MISS') || '_admin01',
  'admin@lightmart.local',
  '$2b$12$KlXzs5Z9Y8k.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  'super_admin',
  now(),
  now()
)
ON CONFLICT DO NOTHING;
```

Then click **"Run"** button.

---

## Step 9: Verify Admin User Created

1. Go to **SQL Editor** → **New Query**
2. Paste:

```sql
SELECT id, email, role FROM users WHERE role = 'super_admin' LIMIT 5;
```

3. Click **"Run"**
4. You should see your admin user listed

---

## Step 10: Test Login

Now test the admin panel:

1. Build the project:
```bash
npm run build
```

2. Run the dev server:
```bash
npm run dev
```

3. Go to http://localhost:3000/admin
4. Login with:
   - **Email**: `admin@lightmart.local`
   - **Password**: `admin@123` (or whatever you used)

---

## 📊 Credentials Summary

| Item | Value |
|------|-------|
| **Admin Email** | `admin@lightmart.local` |
| **Admin Password** | `admin@123` (or your custom password) |
| **Database** | Supabase PostgreSQL |
| **Admin URL** | `http://localhost:3000/admin` |
| **Storefront URL** | `http://localhost:3000` |

---

## ✅ Troubleshooting

### "Connection refused" error
- Check that `DATABASE_URL` is correct in `.env`
- Verify Supabase project is running (check dashboard)
- Check firewall allows port 5432

### "Authentication failed" error
- Check password in `DATABASE_URL` is correct
- Make sure special characters are not escaped

### "Relation does not exist" error
- Make sure migrations ran: `npm run db:migrate`
- Check for errors in migration output

### "User not found" on login
- Verify admin user was created: Query `SELECT * FROM users;`
- Check email and password are correct

### Seed script fails
- Stop any running dev server first
- Make sure migrations completed successfully
- Check `.env` DATABASE_URL is correct

---

## 🚀 What's Next?

After admin user is created and you can login:

1. **Update Store Settings**: Admin → Settings → General
2. **Add Products**: Admin → Products → Add New
3. **Create Categories**: Admin → Categories
4. **Setup Delivery Zones**: Admin → Settings → Delivery
5. **Configure Payment Methods**: Admin → Settings → Payments

---

## 📚 Useful Links

- **Supabase Dashboard**: https://supabase.com/dashboard
- **Supabase Docs**: https://supabase.com/docs
- **SQL Editor**: Your Supabase Project → SQL Editor
- **Database Settings**: Your Supabase Project → Settings → Database

---

## 🔒 Security Notes

- ⚠️ **Never commit `.env` file** (passwords in git = bad!)
- ⚠️ **Use strong passwords** for production
- ⚠️ **Change default admin email** after first login
- ⚠️ **Create separate admin accounts** for each team member
- ✅ All passwords are hashed with bcrypt (not stored in plaintext)

---

## Summary

**To setup Supabase + Admin from scratch:**

```bash
# 1. Update .env with Supabase credentials
nano .env

# 2. Run migrations (creates all tables)
npm run db:migrate

# 3. Seed database with products, categories, etc
npm run db:seed

# 4. Create admin user (via Supabase SQL Editor - see steps above)

# 5. Test
npm run dev
# Go to http://localhost:3000/admin and login
```

**Admin credentials** (after you create the user):
- Email: `admin@lightmart.local`
- Password: `admin@123`

---

**Koi vi problem? Documentation mein clear instructions hain!** ✅

