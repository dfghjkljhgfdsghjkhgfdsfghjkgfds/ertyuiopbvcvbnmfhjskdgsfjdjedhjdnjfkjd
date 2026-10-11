-- Reviews publish immediately; admins can pin reviews to the top of a product's list.
ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "is_pinned" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "pinned_at" text;--> statement-breakpoint
UPDATE "reviews" SET "status" = 'approved' WHERE "status" = 'pending';
