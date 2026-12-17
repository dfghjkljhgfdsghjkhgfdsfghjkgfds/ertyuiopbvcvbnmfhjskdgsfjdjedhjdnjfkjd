-- Rollback for 0019
DROP INDEX IF EXISTS "idx_users_business_status";
ALTER TABLE "users" DROP COLUMN IF EXISTS "tax_exempt";
ALTER TABLE "users" DROP COLUMN IF EXISTS "business_status";
