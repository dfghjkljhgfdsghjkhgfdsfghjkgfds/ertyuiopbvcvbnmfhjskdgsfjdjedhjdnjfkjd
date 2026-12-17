-- Newsletter / deals subscribers from the "Get the Best Wholesale Deals" banner.
-- Additive and idempotent: safe to run twice.
CREATE TABLE IF NOT EXISTS "subscribers" (
  "id" text PRIMARY KEY,
  "email" text NOT NULL UNIQUE,
  "source" text NOT NULL DEFAULT 'home_banner',
  "status" text NOT NULL DEFAULT 'active',
  "ip_address" text,
  "created_at" text NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_subscribers_status" ON "subscribers" ("status", "created_at");
