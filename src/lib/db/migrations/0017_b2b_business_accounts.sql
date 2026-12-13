-- B2B wholesale: business details captured at registration.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "business_name" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "business_type" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "tax_id" text;
