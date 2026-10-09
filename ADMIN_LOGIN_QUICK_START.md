# Admin Login - Quick Start (3 Steps)

## Step 1️⃣: Create Admin User

```bash
npm run create-admin
```

Wait for confirmation message ✅

## Step 2️⃣: Go to Login Page

Open in browser:
```
http://localhost:8000/admin/login
```

## Step 3️⃣: Enter Credentials

**Email:** `admin@lightmart.com`  
**Password:** `Admin@123456`

Click "Sign In to Admin" ✅

---

## If Login Doesn't Work

### Quick Check (10 seconds)

```bash
npm run verify-admin
```

This will tell you:
- ✅ Admin user exists
- ✅ Password works
- ✅ You can log in

### If Script Shows ❌

Follow this:

1. **Delete old admin user (if exists):**
   ```bash
   # Run in terminal
   npm run create-admin
   ```

2. **Check `.env` file** - make sure `DATABASE_URL` is set

3. **Restart dev server:**
   ```bash
   npm run dev
   ```

4. **Try logging in again** with:
   - Email: `admin@lightmart.com`
   - Password: `Admin@123456`

---

## Console Errors? 

Press F12 → Console tab → Look for red error messages

**Common errors:**
- `Invalid credentials` → Wrong password or user missing
- `Too many attempts` → Wait 1 minute
- `Account deactivated` → Recreate with `npm run create-admin`

---

## Need Help?

📖 Read: `ADMIN_LOGIN_TROUBLESHOOTING.md` (detailed guide)

---

## Default Credentials

| Field | Value |
|-------|-------|
| Email | `admin@lightmart.com` |
| Password | `Admin@123456` |
| URL | http://localhost:8000/admin/login |

⚠️ **Change password after first login!**
