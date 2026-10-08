# 🚀 COMPLETE LIGHTMART SETUP GUIDE

**Status**: Ready to setup  
**Admin Email**: admin@lightmart.local  
**Admin Password**: admin@123  
**Admin Hash**: $2b$12$/DRm9d27L/1Wsbl64ep8wOxyBIuBK5IfHWhgqHjGt6Hfc37jAElsK (READY)

---

## 📋 STEP 1: Create Supabase Project

1. Go to https://supabase.com/dashboard
2. Click **"New Project"**
3. Fill in:
   - **Name**: lightmart
   - **Database Password**: Create strong password (e.g., `Kiro@2024Lightmart!`)
   - **Region**: ap-southeast-1 (for Asia/Nepal)
4. Click **"Create new project"**
5. ⏳ Wait 2-3 minutes for project to initialize

---

## 🔑 STEP 2: Get Supabase Credentials

After project is created:

1. Click on your **lightmart** project
2. Go to **Settings** → **Database**
3. Find **"Connection string"** section
4. Copy the **PostgreSQL** connection string
5. It will look like:
```
postgresql://postgres.[PROJECT-ID]:PASSWORD@db.example.com:5432/postgres?sslmode=require
```

**Extract these values:**
- `PASSWORD` = your database password (from Step 1)
- `PROJECT-ID` = unique ID in the URL
- `db.example.com` = the host

---

## 🔧 STEP 3: Update `.env` File

Open `d:\New folder (3)\mart\lightmart\.env` and update:

```env
# DATABASE CONFIGURATION
DATABASE_URL=postgresql://postgres.[PROJECT-ID]:PASSWORD@db.example.com:5432/postgres?sslmode=require
DATABASE_AUTH_TOKEN=

# ENABLE DATABASE MODE
USE_DB=true

# CLOUDINARY (already configured)
CLOUDINARY_CLOUD_NAME=lfa8eeqy
CLOUDINARY_API_KEY=242612789928236
CLOUDINARY_API_SECRET=l2u6PpiIp2dfjfG8dm8AKRF34BU
```

**Example** (replace with YOUR values):
```env
DATABASE_URL=postgresql://postgres.uyeaiqcceituhzapprii:YourPassword123@db.uyeaiqcceituhzapprii.supabase.co:5432/postgres?sslmode=require
DATABASE_AUTH_TOKEN=
USE_DB=true
```

---

## 🗄️ STEP 4: Run Migrations

Open terminal in project folder and run:

```bash
npm run db:migrate
```

**Expected output:**
```
✓ 0000_massive_sphinx.sql
✓ 0001_promo_user_scope.sql  
✓ 0002_phase1_delivery_variants_policies.sql

✅ Migrations applied successfully
```

---

## 🌱 STEP 5: Seed Database

Run:

```bash
npm run db:seed
```

**Expected output:**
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

## 👤 STEP 6: Create Admin User

**Via Supabase SQL Editor:**

1. Go back to your Supabase dashboard
2. Click on **"SQL Editor"** (in left sidebar)
3. Click **"+ New Query"**
4. Copy-paste the **ENTIRE** SQL from file: `CREATE-ADMIN-USER.sql`
   
   OR paste this directly:
   ```sql
   INSERT INTO users (
     id,
     email,
     password_hash,
     role,
     created_at,
     updated_at
   )
   VALUES (
     'usr_' || to_char(now(), 'YYYYMMDDHH24MISS') || '_admin01',
     'admin@lightmart.local',
     '$2b$12$/DRm9d27L/1Wsbl64ep8wOxyBIuBK5IfHWhgqHjGt6Hfc37jAElsK',
     'super_admin',
     now(),
     now()
   )
   ON CONFLICT DO NOTHING;
   ```

5. Click **"Run"** button (⚡)
6. Should show: "Query executed successfully" ✅

---

## ✅ STEP 7: Verify Admin User Created

In Supabase SQL Editor, run:

```sql
SELECT id, email, role, created_at FROM users WHERE email = 'admin@lightmart.local';
```

Should show:
```
id              | email                    | role       | created_at
usr_20261008... | admin@lightmart.local    | super_admin| 2026-10-08...
```

---

## 🧪 STEP 8: Test Login

1. Build project:
```bash
npm run build
```

2. Start dev server:
```bash
npm run dev
```

3. Open browser: `http://localhost:3000/admin`

4. Login with:
   - **Email**: admin@lightmart.local
   - **Password**: admin@123

5. ✅ Should see admin dashboard!

---

## 📊 Admin Dashboard Features

After logging in, you can:

✅ **Products** - Add, edit, delete products  
✅ **Categories** - Manage product categories  
✅ **Brands** - Add and manage brands  
✅ **Orders** - View and manage customer orders  
✅ **Customers** - View customer profiles  
✅ **Settings** - Configure store details  
✅ **Banners** - Create promotional banners  
✅ **Inventory** - Track product stock  
✅ **Users** - Create admin accounts for team  

---

## ⚙️ Admin Credentials (Ready)

| Item | Value |
|------|-------|
| **Admin URL** | http://localhost:3000/admin |
| **Email** | admin@lightmart.local |
| **Password** | admin@123 |
| **Role** | super_admin (full access) |
| **Password Hash** | $2b$12$/DRm9d27L/1Wsbl64ep8wOxyBIuBK5IfHWhgqHjGt6Hfc37jAElsK |

---

## 🔒 Security Setup (After First Login)

1. **Change admin password**:
   - Admin → Profile → Change Password
   - Set new strong password

2. **Create other admin accounts** (for team):
   - Admin → Team → Add User
   - Assign roles: catalog_manager, order_manager, etc.

3. **Never share credentials** via email/chat

---

## ❌ Troubleshooting

### "Connection refused" error
- Check DATABASE_URL is correct
- Verify Supabase project is running
- Check firewall allows port 5432

### "Authentication failed"
- Check password in DATABASE_URL is correct
- Make sure no special characters are escaped

### "User not found" on login
- Run verification query (Step 7)
- Re-run CREATE-ADMIN-USER.sql if needed

### Seed script fails
- Stop dev server
- Check migrations completed successfully
- Verify DATABASE_URL in .env

---

## ✨ What's Next (After Setup)

1. **Add products** → Admin → Products → Add New
2. **Create categories** → Admin → Categories
3. **Setup delivery zones** → Admin → Settings → Delivery
4. **Configure payment** → Admin → Settings → Payments
5. **Upload media** → Admin → Media Library

---

## 📚 Files to Reference

- **`SUPABASE-ADMIN-SETUP.md`** - Detailed guide
- **`CREATE-ADMIN-USER.sql`** - Ready-to-use SQL (with hash)
- **`ADMIN-CREDENTIALS.txt`** - Quick reference
- **`.env`** - Your configuration file

---

## ✅ Setup Complete Checklist

- [ ] Created Supabase project
- [ ] Got connection string from Supabase
- [ ] Updated `.env` with DATABASE_URL
- [ ] Ran `npm run db:migrate`
- [ ] Ran `npm run db:seed`
- [ ] Created admin user via SQL Editor
- [ ] Verified admin user in database
- [ ] Started dev server with `npm run dev`
- [ ] Logged in to http://localhost:3000/admin
- [ ] Admin dashboard is visible ✅

---

## 🎉 You're Ready!

Once all steps are complete:

✅ Storefront is live at: http://localhost:3000  
✅ Admin panel is ready at: http://localhost:3000/admin  
✅ Database is connected and working  
✅ All products, categories, brands loaded  
✅ You can manage everything from admin panel  

**Start adding products and enjoy!** 🚀

