-- Contact page messages (guests and signed-in customers), shown in Admin → Contact Forms.
-- Additive and idempotent: safe to run twice.
CREATE TABLE IF NOT EXISTS "contact_inquiries" (
  "id" text PRIMARY KEY,
  "user_id" text REFERENCES "users"("id") ON DELETE SET NULL,
  "name" text NOT NULL,
  "email" text NOT NULL,
  "phone" text,
  "business" text,
  "subject" text NOT NULL,
  "message" text NOT NULL,
  "status" text NOT NULL DEFAULT 'new',
  "ip_address" text,
  "created_at" text NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_contact_inquiries_status" ON "contact_inquiries" ("status", "created_at");
