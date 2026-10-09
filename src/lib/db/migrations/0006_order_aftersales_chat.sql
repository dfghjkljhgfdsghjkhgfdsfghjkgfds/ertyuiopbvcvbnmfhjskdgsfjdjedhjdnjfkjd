CREATE TABLE IF NOT EXISTS "order_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
	"user_id" text REFERENCES "users"("id") ON DELETE SET NULL,
	"type" text NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"reason" text NOT NULL,
	"details" text,
	"items" text NOT NULL,
	"photos" text,
	"refund_amount" double precision DEFAULT 0 NOT NULL,
	"refund_method" text,
	"admin_note" text,
	"handled_by" text REFERENCES "users"("id") ON DELETE SET NULL,
	"created_at" text DEFAULT now() NOT NULL,
	"updated_at" text DEFAULT now() NOT NULL,
	"resolved_at" text
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_order_requests_order" ON "order_requests" ("order_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_order_requests_user" ON "order_requests" ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_order_requests_status" ON "order_requests" ("type","status");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "chat_threads" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"order_id" text,
	"product_id" text,
	"subject" text,
	"status" text DEFAULT 'open' NOT NULL,
	"last_message" text,
	"last_message_at" text DEFAULT now() NOT NULL,
	"customer_unread" integer DEFAULT 0 NOT NULL,
	"admin_unread" integer DEFAULT 0 NOT NULL,
	"created_at" text DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_chat_threads_user" ON "chat_threads" ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_chat_threads_last" ON "chat_threads" ("last_message_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "chat_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"thread_id" text NOT NULL REFERENCES "chat_threads"("id") ON DELETE CASCADE,
	"sender" text NOT NULL,
	"sender_id" text REFERENCES "users"("id") ON DELETE SET NULL,
	"body" text NOT NULL,
	"created_at" text DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_chat_messages_thread" ON "chat_messages" ("thread_id","created_at");
