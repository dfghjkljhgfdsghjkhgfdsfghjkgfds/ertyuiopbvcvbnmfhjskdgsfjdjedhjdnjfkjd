CREATE TABLE "review_images" (
	"id" text PRIMARY KEY NOT NULL,
	"review_id" text NOT NULL,
	"url" text NOT NULL,
	"storage_key" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" text DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "return_policies" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"return_days" integer DEFAULT 0 NOT NULL,
	"change_of_mind" boolean DEFAULT false NOT NULL,
	"damaged" boolean DEFAULT true NOT NULL,
	"defective" boolean DEFAULT true NOT NULL,
	"wrong_item" boolean DEFAULT true NOT NULL,
	"missing_parts" boolean DEFAULT true NOT NULL,
	"requires_unused" boolean DEFAULT true NOT NULL,
	"requires_original_packaging" boolean DEFAULT true NOT NULL,
	"requires_tags" boolean DEFAULT false NOT NULL,
	"return_shipping_paid_by" text DEFAULT 'store' NOT NULL,
	"description" text,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" text DEFAULT now() NOT NULL,
	"updated_at" text DEFAULT now() NOT NULL,
	"deleted_at" text
);
--> statement-breakpoint
CREATE TABLE "delivery_zone_locations" (
	"id" text PRIMARY KEY NOT NULL,
	"zone_id" text NOT NULL,
	"province_id" text,
	"district_id" text,
	"area_id" text
);
--> statement-breakpoint
CREATE TABLE "delivery_zones" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"description" text,
	"priority" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_fallback" boolean DEFAULT false NOT NULL,
	"min_days" integer NOT NULL,
	"max_days" integer NOT NULL,
	"standard_charge" double precision DEFAULT 0 NOT NULL,
	"free_shipping_above" double precision,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" text DEFAULT now() NOT NULL,
	"updated_at" text DEFAULT now() NOT NULL,
	"deleted_at" text
);
--> statement-breakpoint
CREATE TABLE "location_areas" (
	"id" text PRIMARY KEY NOT NULL,
	"district_id" text NOT NULL,
	"name" text NOT NULL,
	"type" text DEFAULT 'municipality' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" text DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "location_districts" (
	"id" text PRIMARY KEY NOT NULL,
	"province_id" text NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "location_provinces" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_zone_rules" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"zone_id" text NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"min_days" integer,
	"max_days" integer,
	"charge" double precision
);
--> statement-breakpoint
ALTER TABLE "customer_addresses" ALTER COLUMN "postal_code" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "postal_code" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "attribute_options" ADD COLUMN "image_urls" text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "return_policy_id" text;--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "low_stock_threshold" integer;--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "barcode" text;--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "weight_kg" double precision;--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "image_urls" text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "allow_backorder" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "low_stock_threshold" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "shipping_charge_type" text DEFAULT 'standard' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "delivery_mode" text DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "processing_days" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "return_mode" text DEFAULT 'inherit' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "return_policy_id" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "return_custom_days" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "return_custom_note" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "warranty_type" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "warranty_duration" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "warranty_unit" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "warranty_terms" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "guarantee_type" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "guarantee_duration" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "guarantee_unit" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "guarantee_terms" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "expiry_mode" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "expiry_date" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "shelf_life_value" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "shelf_life_unit" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "show_expiry" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD COLUMN "province_id" text;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD COLUMN "district_id" text;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD COLUMN "area_id" text;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD COLUMN "district" text;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD COLUMN "ward" text;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD COLUMN "landmark" text;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "variant_options" text;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "shipping_amount" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "policy_snapshot" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "province_id" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "district_id" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "area_id" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "district" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "ward" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "landmark" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_zone_id" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_zone_name" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_min_days" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_max_days" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_estimate_from" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_estimate_to" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_label" text;--> statement-breakpoint
ALTER TABLE "review_images" ADD CONSTRAINT "review_images_review_id_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_zone_locations" ADD CONSTRAINT "delivery_zone_locations_zone_id_delivery_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."delivery_zones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_zone_locations" ADD CONSTRAINT "delivery_zone_locations_province_id_location_provinces_id_fk" FOREIGN KEY ("province_id") REFERENCES "public"."location_provinces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_zone_locations" ADD CONSTRAINT "delivery_zone_locations_district_id_location_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."location_districts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_zone_locations" ADD CONSTRAINT "delivery_zone_locations_area_id_location_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."location_areas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "location_areas" ADD CONSTRAINT "location_areas_district_id_location_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."location_districts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "location_districts" ADD CONSTRAINT "location_districts_province_id_location_provinces_id_fk" FOREIGN KEY ("province_id") REFERENCES "public"."location_provinces"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_zone_rules" ADD CONSTRAINT "product_zone_rules_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_zone_rules" ADD CONSTRAINT "product_zone_rules_zone_id_delivery_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."delivery_zones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_review_images_review" ON "review_images" USING btree ("review_id");--> statement-breakpoint
CREATE INDEX "idx_return_policies_active" ON "return_policies" USING btree ("is_active","deleted_at");--> statement-breakpoint
CREATE INDEX "idx_zone_locations_zone" ON "delivery_zone_locations" USING btree ("zone_id");--> statement-breakpoint
CREATE INDEX "idx_zone_locations_province" ON "delivery_zone_locations" USING btree ("province_id");--> statement-breakpoint
CREATE INDEX "idx_zone_locations_district" ON "delivery_zone_locations" USING btree ("district_id");--> statement-breakpoint
CREATE INDEX "idx_zone_locations_area" ON "delivery_zone_locations" USING btree ("area_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_delivery_zones_code" ON "delivery_zones" USING btree ("code");--> statement-breakpoint
CREATE INDEX "idx_delivery_zones_active" ON "delivery_zones" USING btree ("is_active","deleted_at");--> statement-breakpoint
CREATE INDEX "idx_areas_district" ON "location_areas" USING btree ("district_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_areas_district_name" ON "location_areas" USING btree ("district_id","name");--> statement-breakpoint
CREATE INDEX "idx_districts_province" ON "location_districts" USING btree ("province_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_districts_province_name" ON "location_districts" USING btree ("province_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_provinces_name" ON "location_provinces" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_product_zone_rules_unique" ON "product_zone_rules" USING btree ("product_id","zone_id");--> statement-breakpoint
CREATE INDEX "idx_product_zone_rules_zone" ON "product_zone_rules" USING btree ("zone_id");--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_return_policy_id_return_policies_id_fk" FOREIGN KEY ("return_policy_id") REFERENCES "public"."return_policies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_return_policy_id_return_policies_id_fk" FOREIGN KEY ("return_policy_id") REFERENCES "public"."return_policies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_province_id_location_provinces_id_fk" FOREIGN KEY ("province_id") REFERENCES "public"."location_provinces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_district_id_location_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."location_districts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_area_id_location_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."location_areas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_products_return_policy" ON "products" USING btree ("return_policy_id");--> statement-breakpoint
ALTER TABLE "delivery_zones" ADD CONSTRAINT "delivery_zones_days_check" CHECK ("min_days" >= 0 AND "max_days" >= "min_days");--> statement-breakpoint
ALTER TABLE "delivery_zones" ADD CONSTRAINT "delivery_zones_charge_check" CHECK ("standard_charge" >= 0 AND ("free_shipping_above" IS NULL OR "free_shipping_above" >= 0));--> statement-breakpoint
ALTER TABLE "product_zone_rules" ADD CONSTRAINT "product_zone_rules_check" CHECK (("charge" IS NULL OR "charge" >= 0) AND ("min_days" IS NULL OR "min_days" >= 0) AND ("max_days" IS NULL OR "min_days" IS NULL OR "max_days" >= "min_days"));--> statement-breakpoint
ALTER TABLE "return_policies" ADD CONSTRAINT "return_policies_days_check" CHECK ("return_days" >= 0);--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_processing_days_check" CHECK ("processing_days" IS NULL OR "processing_days" >= 0);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_variants_active" ON "product_variants" USING btree ("product_id","is_active");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_addresses_user_default" ON "customer_addresses" USING btree ("user_id","is_default");--> statement-breakpoint
INSERT INTO "location_provinces" ("id","name","code","sort_order") VALUES ('koshi','Koshi','P1',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_provinces" ("id","name","code","sort_order") VALUES ('madhesh','Madhesh','P2',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_provinces" ("id","name","code","sort_order") VALUES ('bagmati','Bagmati','P3',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_provinces" ("id","name","code","sort_order") VALUES ('gandaki','Gandaki','P4',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_provinces" ("id","name","code","sort_order") VALUES ('lumbini','Lumbini','P5',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_provinces" ("id","name","code","sort_order") VALUES ('karnali','Karnali','P6',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_provinces" ("id","name","code","sort_order") VALUES ('sudurpashchim','Sudurpashchim','P7',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('bhojpur','koshi','Bhojpur',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('dhankuta','koshi','Dhankuta',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('ilam','koshi','Ilam',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('jhapa','koshi','Jhapa',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('khotang','koshi','Khotang',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('morang','koshi','Morang',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('okhaldhunga','koshi','Okhaldhunga',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('panchthar','koshi','Panchthar',7) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('sankhuwasabha','koshi','Sankhuwasabha',8) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('solukhumbu','koshi','Solukhumbu',9) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('sunsari','koshi','Sunsari',10) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('taplejung','koshi','Taplejung',11) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('terhathum','koshi','Terhathum',12) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('udayapur','koshi','Udayapur',13) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('bara','madhesh','Bara',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('dhanusha','madhesh','Dhanusha',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('mahottari','madhesh','Mahottari',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('parsa','madhesh','Parsa',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('rautahat','madhesh','Rautahat',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('saptari','madhesh','Saptari',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('sarlahi','madhesh','Sarlahi',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('siraha','madhesh','Siraha',7) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('bhaktapur','bagmati','Bhaktapur',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('chitwan','bagmati','Chitwan',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('dhading','bagmati','Dhading',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('dolakha','bagmati','Dolakha',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('kathmandu','bagmati','Kathmandu',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('kavrepalanchok','bagmati','Kavrepalanchok',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('lalitpur','bagmati','Lalitpur',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('makwanpur','bagmati','Makwanpur',7) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('nuwakot','bagmati','Nuwakot',8) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('ramechhap','bagmati','Ramechhap',9) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('rasuwa','bagmati','Rasuwa',10) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('sindhuli','bagmati','Sindhuli',11) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('sindhupalchok','bagmati','Sindhupalchok',12) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('baglung','gandaki','Baglung',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('gorkha','gandaki','Gorkha',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('kaski','gandaki','Kaski',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('lamjung','gandaki','Lamjung',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('manang','gandaki','Manang',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('mustang','gandaki','Mustang',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('myagdi','gandaki','Myagdi',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('nawalpur-nawalparasi-east','gandaki','Nawalpur (Nawalparasi East)',7) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('parbat','gandaki','Parbat',8) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('syangja','gandaki','Syangja',9) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('tanahun','gandaki','Tanahun',10) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('arghakhanchi','lumbini','Arghakhanchi',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('banke','lumbini','Banke',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('bardiya','lumbini','Bardiya',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('dang','lumbini','Dang',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('gulmi','lumbini','Gulmi',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('kapilvastu','lumbini','Kapilvastu',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('palpa','lumbini','Palpa',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('parasi-nawalparasi-west','lumbini','Parasi (Nawalparasi West)',7) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('pyuthan','lumbini','Pyuthan',8) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('rolpa','lumbini','Rolpa',9) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('rukum-east','lumbini','Rukum East',10) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('rupandehi','lumbini','Rupandehi',11) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('dailekh','karnali','Dailekh',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('dolpa','karnali','Dolpa',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('humla','karnali','Humla',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('jajarkot','karnali','Jajarkot',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('jumla','karnali','Jumla',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('kalikot','karnali','Kalikot',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('mugu','karnali','Mugu',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('rukum-west','karnali','Rukum West',7) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('salyan','karnali','Salyan',8) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('surkhet','karnali','Surkhet',9) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('achham','sudurpashchim','Achham',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('baitadi','sudurpashchim','Baitadi',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('bajhang','sudurpashchim','Bajhang',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('bajura','sudurpashchim','Bajura',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('dadeldhura','sudurpashchim','Dadeldhura',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('darchula','sudurpashchim','Darchula',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('doti','sudurpashchim','Doti',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('kailali','sudurpashchim','Kailali',7) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_districts" ("id","province_id","name","sort_order") VALUES ('kanchanpur','sudurpashchim','Kanchanpur',8) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--kathmandu-metropolitan-city','kathmandu','Kathmandu Metropolitan City','metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--kirtipur','kathmandu','Kirtipur','municipality',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--budhanilkantha','kathmandu','Budhanilkantha','municipality',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--tokha','kathmandu','Tokha','municipality',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--tarakeshwar','kathmandu','Tarakeshwar','municipality',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--nagarjun','kathmandu','Nagarjun','municipality',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--chandragiri','kathmandu','Chandragiri','municipality',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--dakshinkali','kathmandu','Dakshinkali','municipality',7) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--kageshwari-manohara','kathmandu','Kageshwari Manohara','municipality',8) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--gokarneshwar','kathmandu','Gokarneshwar','municipality',9) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kathmandu--shankharapur','kathmandu','Shankharapur','municipality',10) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('lalitpur--lalitpur-metropolitan-city','lalitpur','Lalitpur Metropolitan City','metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('lalitpur--godawari','lalitpur','Godawari','municipality',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('lalitpur--mahalaxmi','lalitpur','Mahalaxmi','municipality',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('lalitpur--konjyosom','lalitpur','Konjyosom','rural_municipality',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('lalitpur--bagmati','lalitpur','Bagmati','rural_municipality',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('lalitpur--mahankal','lalitpur','Mahankal','rural_municipality',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('bhaktapur--bhaktapur','bhaktapur','Bhaktapur','municipality',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('bhaktapur--madhyapur-thimi','bhaktapur','Madhyapur Thimi','municipality',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('bhaktapur--changunarayan','bhaktapur','Changunarayan','municipality',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('bhaktapur--suryabinayak','bhaktapur','Suryabinayak','municipality',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kaski--pokhara-metropolitan-city','kaski','Pokhara Metropolitan City','metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kaski--annapurna','kaski','Annapurna','rural_municipality',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kaski--machhapuchchhre','kaski','Machhapuchchhre','rural_municipality',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kaski--madi','kaski','Madi','rural_municipality',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kaski--rupa','kaski','Rupa','rural_municipality',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('chitwan--bharatpur-metropolitan-city','chitwan','Bharatpur Metropolitan City','metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('chitwan--ratnanagar','chitwan','Ratnanagar','municipality',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('chitwan--khairahani','chitwan','Khairahani','municipality',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('chitwan--kalika','chitwan','Kalika','municipality',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('chitwan--rapti','chitwan','Rapti','municipality',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('chitwan--madi','chitwan','Madi','municipality',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('chitwan--ichchhakamana','chitwan','Ichchhakamana','rural_municipality',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('morang--biratnagar-metropolitan-city','morang','Biratnagar Metropolitan City','metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('morang--belbari','morang','Belbari','municipality',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('morang--letang','morang','Letang','municipality',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('morang--pathari-shanishchare','morang','Pathari Shanishchare','municipality',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('morang--rangeli','morang','Rangeli','municipality',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('morang--ratuwamai','morang','Ratuwamai','municipality',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('morang--sundar-haraicha','morang','Sundar Haraicha','municipality',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('morang--sunawarshi','morang','Sunawarshi','municipality',7) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('morang--urlabari','morang','Urlabari','municipality',8) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('parsa--birgunj-metropolitan-city','parsa','Birgunj Metropolitan City','metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('sunsari--itahari-sub-metropolitan-city','sunsari','Itahari Sub-Metropolitan City','sub_metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('sunsari--dharan-sub-metropolitan-city','sunsari','Dharan Sub-Metropolitan City','sub_metropolitan',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('sunsari--inaruwa','sunsari','Inaruwa','municipality',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('sunsari--duhabi','sunsari','Duhabi','municipality',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('sunsari--ramdhuni','sunsari','Ramdhuni','municipality',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('sunsari--barahachhetra','sunsari','Barahachhetra','municipality',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('jhapa--mechinagar','jhapa','Mechinagar','municipality',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('jhapa--damak','jhapa','Damak','municipality',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('jhapa--birtamod','jhapa','Birtamod','municipality',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('jhapa--bhadrapur','jhapa','Bhadrapur','municipality',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('jhapa--arjundhara','jhapa','Arjundhara','municipality',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('jhapa--kankai','jhapa','Kankai','municipality',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('jhapa--shivasatakshi','jhapa','Shivasatakshi','municipality',6) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('jhapa--gauradaha','jhapa','Gauradaha','municipality',7) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('makwanpur--hetauda-sub-metropolitan-city','makwanpur','Hetauda Sub-Metropolitan City','sub_metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('dhanusha--janakpur-sub-metropolitan-city','dhanusha','Janakpur Sub-Metropolitan City','sub_metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('bara--kalaiya-sub-metropolitan-city','bara','Kalaiya Sub-Metropolitan City','sub_metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('bara--jitpur-simara-sub-metropolitan-city','bara','Jitpur Simara Sub-Metropolitan City','sub_metropolitan',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('rupandehi--butwal-sub-metropolitan-city','rupandehi','Butwal Sub-Metropolitan City','sub_metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('rupandehi--siddharthanagar','rupandehi','Siddharthanagar','municipality',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('rupandehi--tilottama','rupandehi','Tilottama','municipality',2) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('rupandehi--devdaha','rupandehi','Devdaha','municipality',3) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('rupandehi--lumbini-sanskritik','rupandehi','Lumbini Sanskritik','municipality',4) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('rupandehi--sainamaina','rupandehi','Sainamaina','municipality',5) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('dang--ghorahi-sub-metropolitan-city','dang','Ghorahi Sub-Metropolitan City','sub_metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('dang--tulsipur-sub-metropolitan-city','dang','Tulsipur Sub-Metropolitan City','sub_metropolitan',1) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('banke--nepalgunj-sub-metropolitan-city','banke','Nepalgunj Sub-Metropolitan City','sub_metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kailali--dhangadhi-sub-metropolitan-city','kailali','Dhangadhi Sub-Metropolitan City','sub_metropolitan',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('surkhet--birendranagar','surkhet','Birendranagar','municipality',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "location_areas" ("id","district_id","name","type","sort_order") VALUES ('kanchanpur--bhimdatta','kanchanpur','Bhimdatta','municipality',0) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "delivery_zones" ("id","name","code","description","priority","is_fallback","min_days","max_days","standard_charge","sort_order") VALUES
 ('zone_ktm_valley','Kathmandu Valley','KTM_VALLEY','Kathmandu, Lalitpur and Bhaktapur',10,false,1,2,100,0),
 ('zone_outside_valley','Outside Valley','OUTSIDE_VALLEY','Everywhere not covered by another zone',0,true,3,7,
   200,1)
 ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "delivery_zone_locations" ("id","zone_id","district_id") VALUES ('zl_valley_kathmandu','zone_ktm_valley','kathmandu') ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "delivery_zone_locations" ("id","zone_id","district_id") VALUES ('zl_valley_lalitpur','zone_ktm_valley','lalitpur') ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "delivery_zone_locations" ("id","zone_id","district_id") VALUES ('zl_valley_bhaktapur','zone_ktm_valley','bhaktapur') ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "return_policies" ("id","name","return_days","change_of_mind","is_default","sort_order","description") VALUES
 ('rp_no_returns','No Returns',0,false,false,0,'This item cannot be returned. Warranty claims (if any) still apply.'),
 ('rp_7_days','7 Days Return',
   COALESCE((SELECT NULLIF("value",'null')::int FROM "store_settings" WHERE "key"='shipping.returnDays'),7),
   true,true,1,'Return within the period if the item is damaged, defective, wrong or incomplete, or if you change your mind (unused, in original packaging).')
 ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "return_policies" SET "name" = "return_days" || ' Days Return' WHERE "id"='rp_7_days' AND "return_days" <> 7 AND "return_days" > 0;--> statement-breakpoint
UPDATE "products" SET "shipping_charge_type"='free' WHERE "free_shipping" = true;--> statement-breakpoint
INSERT INTO "admin_permissions" ("id","role_id","permission") SELECT 'perm_' || substr(md5(random()::text || id),1,16), id, 'shipping.view' FROM "admin_roles" WHERE "name"='admin' ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "admin_permissions" ("id","role_id","permission") SELECT 'perm_' || substr(md5(random()::text || id),1,16), id, 'shipping.manage' FROM "admin_roles" WHERE "name"='admin' ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "admin_permissions" ("id","role_id","permission") SELECT 'perm_' || substr(md5(random()::text || id),1,16), id, 'policies.view' FROM "admin_roles" WHERE "name"='admin' ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "admin_permissions" ("id","role_id","permission") SELECT 'perm_' || substr(md5(random()::text || id),1,16), id, 'policies.manage' FROM "admin_roles" WHERE "name"='admin' ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "admin_permissions" ("id","role_id","permission") SELECT 'perm_' || substr(md5(random()::text || id),1,16), id, 'shipping.view' FROM "admin_roles" WHERE "name"='catalog_manager' ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "admin_permissions" ("id","role_id","permission") SELECT 'perm_' || substr(md5(random()::text || id),1,16), id, 'policies.view' FROM "admin_roles" WHERE "name"='catalog_manager' ON CONFLICT DO NOTHING;
