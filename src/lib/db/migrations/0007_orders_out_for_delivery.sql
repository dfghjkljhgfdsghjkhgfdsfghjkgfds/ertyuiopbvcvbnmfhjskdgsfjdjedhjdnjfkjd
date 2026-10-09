-- The app supports "out_for_delivery" but the original CHECK constraint did not.
ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_status_check";--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_status_check" CHECK ("status" IN ('pending','payment_pending','confirmed','processing','shipped','out_for_delivery','delivered','cancelled','refunded'));
