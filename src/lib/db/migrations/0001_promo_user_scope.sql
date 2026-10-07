CREATE TABLE "voucher_user_restrictions" (
	"id" text PRIMARY KEY NOT NULL,
	"voucher_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" text DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "audience" text DEFAULT 'all' NOT NULL;--> statement-breakpoint
ALTER TABLE "voucher_user_restrictions" ADD CONSTRAINT "voucher_user_restrictions_voucher_id_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."vouchers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_user_restrictions" ADD CONSTRAINT "voucher_user_restrictions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_voucher_user" ON "voucher_user_restrictions" USING btree ("voucher_id","user_id");--> statement-breakpoint
CREATE INDEX "idx_voucher_user_voucher" ON "voucher_user_restrictions" USING btree ("voucher_id");--> statement-breakpoint
CREATE INDEX "idx_voucher_user_user" ON "voucher_user_restrictions" USING btree ("user_id");