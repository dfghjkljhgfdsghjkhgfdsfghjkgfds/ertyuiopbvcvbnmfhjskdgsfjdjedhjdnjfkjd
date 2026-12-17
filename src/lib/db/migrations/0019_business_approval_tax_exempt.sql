-- Wholesale account approval + tax-exempt customers.
-- Existing accounts are approved; accounts created from now on start as "pending".
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "business_status" text NOT NULL DEFAULT 'approved';
ALTER TABLE "users" ALTER COLUMN "business_status" SET DEFAULT 'pending';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "tax_exempt" boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "idx_users_business_status" ON "users" ("business_status");
