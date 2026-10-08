CREATE TABLE "festival_deals" (
	"id" text PRIMARY KEY NOT NULL,
	"heading" text NOT NULL,
	"description" text,
	"festival_type" text NOT NULL,
	"product_ids" text NOT NULL,
	"limit_count" integer DEFAULT 8 NOT NULL,
	"emoji" text DEFAULT '🎊' NOT NULL,
	"bg_gradient" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"starts_at" text,
	"ends_at" text,
	"created_at" text DEFAULT now() NOT NULL,
	"updated_at" text DEFAULT now() NOT NULL,
	"deleted_at" text
);
--> statement-breakpoint
CREATE INDEX "idx_festival_deals_active" ON "festival_deals" USING btree ("is_active","festival_type","sort_order");--> statement-breakpoint
CREATE INDEX "idx_festival_deals_festival" ON "festival_deals" USING btree ("festival_type");