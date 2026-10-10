# LightMart Admin Panel — Login Guide

## Current Status

The admin dashboard is failing to load because:

1. **You are not authenticated** - The admin panel requires login
2. **Database connection needs fixing** - The current `.env` points to a Supabase instance that's not accessible

## How to Log In

### Step 1: Development Admin Credentials

In **development mode**, use these hardcoded credentials to log in:

- **URL:** http://192.168.0.11:8080/admin/login
- **Email:** `admin@lightmart.com`
- **Password:** `Admin@123456`

These credentials are set in `src/lib/admin/auth.server.ts` (lines 215-230) for development only.

### Step 2: Access the Admin Dashboard

After successful login, you'll be redirected to: http://192.168.0.11:8080/admin/dashboard

## Database Configuration

The admin panel is currently configured to use **Supabase PostgreSQL** for live data, but the connection is failing.

### Options:

#### Option A: Use Development Mode (Recommended for Local Testing)

Set `USE_DB=false` in `.env` to use fallback static data:

```env
USE_DB=false
```

This allows the admin dashboard to work offline with sample data from:
- `src/lib/products.ts`
- `src/lib/brands.ts`
- `src/config/categories.ts`
- `src/config/banners.ts`

#### Option B: Set Up a Real Database (Production Setup)

To use live database data:

1. **Get valid Supabase credentials** and update `.env`:
   ```env
   DATABASE_URL=postgresql://postgres.YOUR_PROJECT:YOUR_PASSWORD@aws-0-YOUR_REGION.pooler.supabase.com:5432/postgres
   USE_DB=true
   ```

2. **Apply migrations:**
   ```bash
   npm run db:migrate
   ```

3. **Seed sample data:**
   ```bash
   npm run db:seed
   ```

4. **Create an admin user:**
   ```bash
   npm run create-admin
   ```

## Next Steps

1. ✅ Navigate to http://192.168.0.11:8080/admin/login
2. ✅ Log in with:
   - Email: `admin@lightmart.com`
   - Password: `Admin@123456`
3. ✅ You'll be redirected to the dashboard
4. ✅ Set up your database when ready (use Option A or B above)

## Security Notes

- The hardcoded development credentials are **only active in development mode** (`NODE_ENV=development`)
- In production, you MUST use real database-backed users
- Change JWT secrets in production: `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`
- Delete `src/lib/db/create-admin.ts` after creating the first admin user

---

**Questions?** Check:
- `ADMIN_SETUP.md` - Full admin setup guide
- `src/lib/admin/auth.server.ts` - Auth implementation
- `src/lib/admin/dashboard.ts` - Dashboard data fetching
