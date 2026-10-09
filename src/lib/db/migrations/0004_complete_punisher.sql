CREATE TABLE "festive_announcements" (
	"id" text PRIMARY KEY NOT NULL,
	"festival_type" text NOT NULL,
	"message" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"starts_at" text,
	"ends_at" text,
	"created_at" text DEFAULT now() NOT NULL,
	"updated_at" text DEFAULT now() NOT NULL,
	"deleted_at" text
);
--> statement-breakpoint
CREATE INDEX "idx_festive_announcements_active" ON "festive_announcements" USING btree ("is_active","festival_type","sort_order");--> statement-breakpoint
CREATE INDEX "idx_festive_announcements_festival" ON "festive_announcements" USING btree ("festival_type");