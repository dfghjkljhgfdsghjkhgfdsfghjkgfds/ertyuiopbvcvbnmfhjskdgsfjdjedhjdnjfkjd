-- ============================================================================
-- CREATE FIRST ADMIN USER FOR LIGHTMART
-- ============================================================================
--
-- IMPORTANT STEPS:
-- 1. First, generate bcrypt hash of your password using:
--    node -e "require('bcryptjs').hash('YOUR_PASSWORD', 12, (err, hash) => console.log(hash))"
--
-- 2. Copy the entire hash output (starts with $2b$12$)
--
-- 3. Replace 'PASTE_BCRYPT_HASH_HERE' in the SQL below with your hash
--
-- 4. Run this query in Supabase SQL Editor
--
-- ============================================================================

-- Create super_admin user (full access to everything)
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
  '$2b$12$PASTE_BCRYPT_HASH_HERE_REPLACE_WITH_YOUR_HASH',
  'super_admin',
  now(),
  now()
)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- VERIFY ADMIN USER WAS CREATED
-- ============================================================================
-- Run this query to check if admin user exists:

SELECT id, email, role, created_at FROM users WHERE email = 'admin@lightmart.local';

-- Expected output:
-- id              | email                    | role       | created_at
-- usr_...         | admin@lightmart.local    | super_admin| 2026-10-08...

-- ============================================================================
-- ADDITIONAL ADMIN USERS (Optional)
-- ============================================================================

-- Create catalog_manager (manages products only)
-- INSERT INTO users (id, email, password_hash, role, created_at, updated_at)
-- VALUES (
--   'usr_' || to_char(now(), 'YYYYMMDDHH24MISS') || '_catalog01',
--   'catalog@lightmart.local',
--   '$2b$12$PASTE_HASH_HERE',
--   'catalog_manager',
--   now(),
--   now()
-- )
-- ON CONFLICT DO NOTHING;

-- Create order_manager (manages orders only)
-- INSERT INTO users (id, email, password_hash, role, created_at, updated_at)
-- VALUES (
--   'usr_' || to_char(now(), 'YYYYMMDDHH24MISS') || '_orders01',
--   'orders@lightmart.local',
--   '$2b$12$PASTE_HASH_HERE',
--   'order_manager',
--   now(),
--   now()
-- )
-- ON CONFLICT DO NOTHING;

-- ============================================================================
-- CHANGE ADMIN PASSWORD (if needed later)
-- ============================================================================
-- UPDATE users 
-- SET password_hash = '$2b$12$NEW_BCRYPT_HASH_HERE'
-- WHERE email = 'admin@lightmart.local';

-- ============================================================================
-- DELETE ADMIN USER (if needed)
-- ============================================================================
-- DELETE FROM users WHERE email = 'admin@lightmart.local';

-- ============================================================================
-- INSTRUCTIONS FOR USE
-- ============================================================================

/*

STEP 1: Generate Password Hash
================================
Run this in terminal:

  node -e "require('bcryptjs').hash('admin@123', 12, (err, hash) => console.log(hash))"

Output will look like:
  $2b$12$KlXzs5Z9Y8k.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

Copy this ENTIRE string (including $2b$12$...)


STEP 2: Replace Placeholder in SQL
===================================
Find this line in the SQL above:
  '$2b$12$PASTE_BCRYPT_HASH_HERE_REPLACE_WITH_YOUR_HASH',

Replace with your hash:
  '$2b$12$KlXzs5Z9Y8k.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',


STEP 3: Run in Supabase SQL Editor
===================================
1. Go to https://supabase.com/dashboard
2. Select your project
3. Click "SQL Editor"
4. Click "+ New Query"
5. Paste the ENTIRE SQL (all 50+ lines)
6. Click "Run" button


STEP 4: Verify
==============
Run the verification query to see if user was created:

  SELECT id, email, role, created_at FROM users WHERE email = 'admin@lightmart.local';

Should show your admin user in results.


STEP 5: Login
=============
URL: http://localhost:3000/admin
Email: admin@lightmart.local
Password: admin@123 (or whatever you used)

*/

-- ============================================================================
-- AVAILABLE ROLES
-- ============================================================================
-- super_admin         → Full access to everything (can manage other admins)
-- admin               → Full store management (cannot manage other admins)
-- catalog_manager     → Manage products, categories, brands, media only
-- order_manager       → Manage orders, fulfillment, inventory only
-- content_manager     → Manage homepage content, banners, promos only
-- customer_support    → View-only access to orders, customers, reviews

-- ============================================================================
-- SECURITY NOTES
-- ============================================================================
-- ✓ Passwords are bcrypt hashed (not stored in plaintext)
-- ✓ Minimum password length: 8 characters
-- ✓ Recommended: uppercase, numbers, symbols
-- ✓ Change default password after first login
-- ✓ Create separate accounts for each team member
-- ✗ Never store plaintext passwords in git
-- ✗ Never share admin credentials via email/chat

