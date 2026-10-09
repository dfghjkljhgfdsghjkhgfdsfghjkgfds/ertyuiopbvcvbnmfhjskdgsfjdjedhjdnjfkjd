# Admin Login Troubleshooting Guide

## Problem: "Admin login nahi ho raha"

If you can't log in to the admin panel, follow these steps:

---

## Step 1: Verify Admin User Exists

Run this command to check if the admin user is in the database:

```bash
npm run verify-admin
```

### Expected Output ✅

```
🔍 Verifying admin user...

✅ Admin user found!

📋 User Details:
   ID:     usr_xxx_xxxxx
   Email:  admin@lightmart.com
   Name:   Admin User
   Role:   super_admin
   Active: ✅ Yes
   Hash:   $2a$12$invalidha...

🔐 Testing password verification...
✅ Password verification WORKS!

You can now log in with:
  Email:    admin@lightmart.com
  Password: Admin@123456
  URL:      http://localhost:8000/admin/login
```

### If You Get This ❌

```
❌ Admin user NOT FOUND in database!

Run this to create the admin user:
  npm run create-admin
```

**Solution:** Run `npm run create-admin` (See Step 2)

---

## Step 2: Create Admin User If Missing

If the admin user doesn't exist, create it:

```bash
npm run create-admin
```

### Expected Output ✅

```
🔐 Creating default admin user...

🔒 Hashing password...
📝 Creating admin user in database...

✅ Admin user created successfully!

📧 Email:    admin@lightmart.com
🔑 Password: Admin@123456
👤 Name:     Admin User
🛡️  Role:     super_admin

⚠️  IMPORTANT:
   1. Go to http://localhost:8000/admin/login
   2. Sign in with the email and password above
   3. CHANGE the password immediately after first login
   4. Delete create-admin.ts after use (it contains plaintext password)
```

**Next:** Try logging in at http://localhost:8000/admin/login

---

## Step 3: Check Browser Console for Errors

If login still doesn't work:

1. **Open DevTools:** F12 or Right-click → Inspect
2. **Go to Console tab**
3. **Try logging in**
4. **Look for error messages** (red text in console)

### Common Error Messages

#### "Too many login attempts"
- **Cause:** Rate limiting (5 attempts per minute)
- **Solution:** Wait 1 minute and try again

#### "Invalid credentials or insufficient permissions"
- **Cause:** Wrong password or user doesn't have admin role
- **Solution:** 
  - Verify credentials are exactly: `admin@lightmart.com` / `Admin@123456`
  - Run `npm run verify-admin` to check user details

#### "Your account has been deactivated"
- **Cause:** Admin user is marked inactive
- **Solution:** Contact database admin or recreate user with `npm run create-admin`

---

## Step 4: Check Network Tab

If login seems to work but page doesn't load:

1. Open DevTools (F12)
2. Go to **Network** tab
3. Try logging in
4. Look for requests to `/admin/login` or `/admin/dashboard`
5. Check for **5xx errors** (server errors) or **4xx errors** (client errors)

---

## Step 5: Check Database Connection

Verify the database is accessible:

```bash
# This tests if migrations work (database connection is good)
npm run db:migrate

# This shows the database is connected and queryable
npm run db:studio
```

If either fails, check:
- `.env` file has correct `DATABASE_URL`
- Database server is running
- Supabase project is active

---

## Step 6: Delete and Recreate Admin User

If all else fails, start fresh:

```bash
# 1. First, verify the user exists
npm run verify-admin

# 2. Check your browser's Network tab to see actual error response
# (Open DevTools F12 → Network tab → try login → look for /admin/login request)

# 3. If you need to delete the old user and create a new one:
# (This requires direct database access - use Supabase Dashboard)
```

To delete the admin user via Supabase Dashboard:

1. Go to https://supabase.com → Your Project
2. Go to **SQL Editor**
3. Run:
```sql
DELETE FROM users WHERE email = 'admin@lightmart.com';
```
4. Then run: `npm run create-admin`

---

## Password Requirements

Make sure password meets these requirements:

✅ **Minimum 8 characters:** `Admin@123456` has 12 ✓  
✅ **At least one uppercase:** `Admin` has `A` ✓  
✅ **At least one digit:** `123456` has digits ✓  

---

## Default Credentials (Development Only)

```
Email:    admin@lightmart.com
Password: Admin@123456
URL:      http://localhost:8000/admin/login
```

⚠️ **Change these immediately after first login!**

---

## Still Not Working?

### Check Application Logs

If the server has errors, check the terminal where you ran `npm run dev`:

```
Look for errors like:
- Database connection failed
- JWT secret not found
- Missing environment variables
```

### Verify .env File

Make sure `.env` has these variables:

```
DATABASE_URL=postgresql://...
JWT_ACCESS_SECRET=lm-access-secret-...
JWT_REFRESH_SECRET=lm-refresh-secret-...
USE_DB=true
```

### Run Diagnostics Script

```bash
# Verify everything is set up correctly
npm run verify-admin
```

---

## Checklist

- [ ] Ran `npm run verify-admin` - admin user exists and password works
- [ ] Checked browser console (F12) for errors
- [ ] Waited 1+ minute if "too many attempts" error
- [ ] Confirmed credentials: `admin@lightmart.com` / `Admin@123456`
- [ ] `.env` file has correct database URL
- [ ] Database migrations were applied (`npm run db:migrate`)
- [ ] Restarted dev server after creating admin user

---

## For Production Setup

⚠️ **Before deploying to production:**

1. Delete `src/lib/db/create-admin.ts` (contains plaintext password)
2. Change `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `.env.production`
3. Create admin user with strong password
4. Never commit `.env` files to git

---

**Still having issues?** Check the server terminal output for detailed error messages.
