-- ═════════════════════════════════════════════════════════════════════════════
-- LIGHTMART DATABASE SCHEMA — COMPLETE SQL (v2.0 - FULL)
-- Generated from: src/lib/db/schema/*.ts (TypeScript via Drizzle ORM)
-- Command: bunx drizzle-kit generate
-- Database: PostgreSQL 14+ (Supabase)
-- ═════════════════════════════════════════════════════════════════════════════
-- THIS SQL IS AUTO-GENERATED FROM TYPESCRIPT SCHEMA DEFINITIONS
-- DO NOT MODIFY MANUALLY - EDIT TYPESCRIPT FILES AND REGENERATE!
-- ═════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION 1: USERS & AUTHENTICATION (users.ts)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' 
    CHECK (role IN ('customer', 'admin', 'editor', 'viewer', 'super_admin', 
                    'catalog_manager', 'order_manager', 'content_manager', 'customer_support')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  avatar_url TEXT,
  phone TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_deleted ON users(deleted_at);
CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active);

-- Refresh tokens for session management
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  device_info TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_user ON refresh_tokens(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_refresh_token_hash ON refresh_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_refresh_expires ON refresh_tokens(expires_at);

-- Admin sessions tracking
CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  last_active TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_user ON admin_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_created ON admin_sessions(created_at DESC);

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION 2: CATALOG (catalog.ts) - CATEGORIES, BRANDS, PRODUCTS
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  icon TEXT NOT NULL,
  image_url TEXT,
  highlight BOOLEAN NOT NULL DEFAULT false,
  nav_order INTEGER NOT NULL DEFAULT 50,
  is_active BOOLEAN NOT NULL DEFAULT true,
  description TEXT,
  seo_title TEXT,
  seo_description TEXT,
  seo_keywords TEXT,
  return_policy_id TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);
CREATE INDEX IF NOT EXISTS idx_categories_active ON categories(is_active, deleted_at);
CREATE INDEX IF NOT EXISTS idx_categories_nav_order ON categories(nav_order);

-- Subcategories
CREATE TABLE IF NOT EXISTS subcategories (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  label TEXT NOT NULL,
  image_url TEXT,
  nav_order INTEGER NOT NULL DEFAULT 50,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_subcategories_parent_slug ON subcategories(parent_id, slug);
CREATE INDEX IF NOT EXISTS idx_subcategories_parent ON subcategories(parent_id);

-- Brands
CREATE TABLE IF NOT EXISTS brands (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT,
  logo_url TEXT,
  tagline TEXT,
  description TEXT,
  website_url TEXT,
  shop_url TEXT NOT NULL,
  featured BOOLEAN NOT NULL DEFAULT false,
  product_count INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  seo_title TEXT,
  seo_description TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_brands_id ON brands(id);
CREATE INDEX IF NOT EXISTS idx_brands_featured ON brands(featured, is_active);

-- Return Policies (from policies.ts but referenced by categories/products)
CREATE TABLE IF NOT EXISTS return_policies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  return_days INTEGER NOT NULL DEFAULT 0,
  change_of_mind BOOLEAN NOT NULL DEFAULT false,
  damaged BOOLEAN NOT NULL DEFAULT true,
  defective BOOLEAN NOT NULL DEFAULT true,
  wrong_item BOOLEAN NOT NULL DEFAULT true,
  missing_parts BOOLEAN NOT NULL DEFAULT true,
  requires_unused BOOLEAN NOT NULL DEFAULT true,
  requires_original_packaging BOOLEAN NOT NULL DEFAULT true,
  requires_tags BOOLEAN NOT NULL DEFAULT false,
  return_shipping_paid_by TEXT NOT NULL DEFAULT 'store' CHECK (return_shipping_paid_by IN ('customer', 'store')),
  description TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_return_policies_active ON return_policies(is_active, deleted_at);

-- Add FK constraint after return_policies table is created
ALTER TABLE categories ADD CONSTRAINT fk_categories_return_policy 
  FOREIGN KEY (return_policy_id) REFERENCES return_policies(id) ON DELETE SET NULL;

-- Products
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_description TEXT NOT NULL DEFAULT '',
  long_description TEXT NOT NULL DEFAULT '',
  brand_id TEXT REFERENCES brands(id) ON DELETE SET NULL,
  sku TEXT,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  subcategory_id TEXT REFERENCES subcategories(id) ON DELETE SET NULL,
  -- Pricing
  price DOUBLE PRECISION NOT NULL,
  compare_at_price DOUBLE PRECISION,
  discount_percent DOUBLE PRECISION,
  -- Inventory
  stock_qty INTEGER,
  track_inventory BOOLEAN NOT NULL DEFAULT true,
  allow_backorder BOOLEAN NOT NULL DEFAULT false,
  low_stock_threshold INTEGER,
  -- Social proof
  rating DOUBLE PRECISION NOT NULL DEFAULT 0,
  ratings_count INTEGER NOT NULL DEFAULT 0,
  sold_count INTEGER NOT NULL DEFAULT 0,
  -- Display
  badge_label TEXT,
  badge_tone TEXT CHECK (badge_tone IN ('sale', 'new', 'off', 'hot')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  -- Shipping
  weight_kg DOUBLE PRECISION,
  free_shipping BOOLEAN NOT NULL DEFAULT false,
  shipping_charge_type TEXT NOT NULL DEFAULT 'standard' CHECK (shipping_charge_type IN ('standard', 'custom', 'free')),
  delivery_mode TEXT NOT NULL DEFAULT 'default' CHECK (delivery_mode IN ('default', 'custom')),
  processing_days INTEGER,
  -- Returns
  return_mode TEXT NOT NULL DEFAULT 'inherit' CHECK (return_mode IN ('inherit', 'policy', 'custom')),
  return_policy_id TEXT REFERENCES return_policies(id) ON DELETE SET NULL,
  return_custom_days INTEGER,
  return_custom_note TEXT,
  -- Warranty
  warranty_type TEXT NOT NULL DEFAULT 'none' CHECK (warranty_type IN ('none', 'seller', 'brand', 'custom')),
  warranty_duration INTEGER,
  warranty_unit TEXT CHECK (warranty_unit IN ('days', 'months', 'years')),
  warranty_terms TEXT,
  -- Guarantee
  guarantee_type TEXT NOT NULL DEFAULT 'none' CHECK (guarantee_type IN ('none', 'available', 'custom')),
  guarantee_duration INTEGER,
  guarantee_unit TEXT CHECK (guarantee_unit IN ('days', 'months', 'years')),
  guarantee_terms TEXT,
  -- Expiry (consumables)
  expiry_mode TEXT NOT NULL DEFAULT 'none' CHECK (expiry_mode IN ('none', 'fixed', 'shelf_life')),
  expiry_date TEXT,
  shelf_life_value INTEGER,
  shelf_life_unit TEXT CHECK (shelf_life_unit IN ('days', 'months', 'years')),
  show_expiry BOOLEAN NOT NULL DEFAULT true,
  -- Tags (JSON array)
  tags TEXT NOT NULL DEFAULT '[]',
  -- SEO
  seo_title TEXT,
  seo_description TEXT,
  seo_keywords TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_id ON products(id);
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand_id);
CREATE INDEX IF NOT EXISTS idx_products_published ON products(is_published, deleted_at);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products(is_featured, is_published);
CREATE INDEX IF NOT EXISTS idx_products_sold_count ON products(sold_count);
CREATE INDEX IF NOT EXISTS idx_products_price ON products(price);
CREATE INDEX IF NOT EXISTS idx_products_rating ON products(rating);
CREATE INDEX IF NOT EXISTS idx_products_created ON products(created_at);
CREATE INDEX IF NOT EXISTS idx_products_return_policy ON products(return_policy_id);

-- Product images
CREATE TABLE IF NOT EXISTS product_images (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images(product_id);
CREATE INDEX IF NOT EXISTS idx_product_images_primary ON product_images(product_id, is_primary);

-- Product attributes
CREATE TABLE IF NOT EXISTS product_attributes (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attributes_product ON product_attributes(product_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_attributes_product_slug ON product_attributes(product_id, slug);

-- Attribute options
CREATE TABLE IF NOT EXISTS attribute_options (
  id TEXT PRIMARY KEY,
  attribute_id TEXT NOT NULL REFERENCES product_attributes(id) ON DELETE CASCADE,
  value TEXT NOT NULL,
  label TEXT NOT NULL,
  swatch TEXT,
  image_urls TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attr_options_attribute ON attribute_options(attribute_id);

-- Product variants
CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku TEXT,
  price DOUBLE PRECISION NOT NULL,
  compare_at_price DOUBLE PRECISION,
  stock_qty INTEGER,
  low_stock_threshold INTEGER,
  barcode TEXT,
  weight_kg DOUBLE PRECISION,
  image_urls TEXT NOT NULL DEFAULT '[]',
  is_active BOOLEAN NOT NULL DEFAULT true,
  attributes TEXT NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_variants_sku ON product_variants(sku);

-- Product specifications
CREATE TABLE IF NOT EXISTS product_specifications (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  group_name TEXT NOT NULL DEFAULT 'General',
  label TEXT NOT NULL,
  value TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_specs_product ON product_specifications(product_id);

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION 3: COMMERCE (commerce.ts) - ORDERS, ORDER ITEMS, INVENTORY
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' 
    CHECK (status IN ('pending', 'payment_pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  currency_code TEXT NOT NULL DEFAULT 'NPR',
  subtotal DOUBLE PRECISION NOT NULL,
  shipping_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  tax_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  order_total DOUBLE PRECISION NOT NULL,
  discount_total DOUBLE PRECISION NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL,
  shipping_method TEXT,
  notes TEXT,
  -- Shipping address snapshot
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  address TEXT NOT NULL,
  apartment TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL,
  -- Structured destination snapshot
  province_id TEXT,
  district_id TEXT,
  area_id TEXT,
  district TEXT,
  ward TEXT,
  landmark TEXT,
  -- Delivery snapshot at purchase time
  delivery_zone_id TEXT,
  delivery_zone_name TEXT,
  delivery_min_days INTEGER,
  delivery_max_days INTEGER,
  delivery_estimate_from TEXT,
  delivery_estimate_to TEXT,
  delivery_label TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_deleted ON orders(deleted_at);

-- Order items
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  variant_id TEXT,
  product_name TEXT NOT NULL,
  variant_label TEXT,
  sku TEXT,
  unit_price DOUBLE PRECISION NOT NULL,
  compare_at_price DOUBLE PRECISION,
  quantity INTEGER NOT NULL,
  line_total DOUBLE PRECISION NOT NULL,
  variant_options TEXT,
  shipping_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  policy_snapshot TEXT,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);

-- Order status history
CREATE TABLE IF NOT EXISTS order_status_history (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  old_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT,
  changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_status_history_order ON order_status_history(order_id);
CREATE INDEX IF NOT EXISTS idx_status_history_created ON order_status_history(created_at);

-- Inventory logs
CREATE TABLE IF NOT EXISTS inventory_logs (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id TEXT REFERENCES product_variants(id) ON DELETE SET NULL,
  change_qty INTEGER NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('sale', 'restock', 'adjustment', 'return', 'cancelled')),
  reference TEXT,
  before_qty INTEGER,
  after_qty INTEGER,
  changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_product ON inventory_logs(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_variant ON inventory_logs(variant_id);
CREATE INDEX IF NOT EXISTS idx_inventory_created ON inventory_logs(created_at);

-- Customer addresses
CREATE TABLE IF NOT EXISTS customer_addresses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  address TEXT NOT NULL,
  apartment TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT NOT NULL DEFAULT '',
  province_id TEXT,
  district_id TEXT,
  area_id TEXT,
  district TEXT,
  ward TEXT,
  landmark TEXT,
  country TEXT NOT NULL DEFAULT 'Nepal',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_addresses_user ON customer_addresses(user_id);

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION 4: SHIPPING & LOCATIONS (shipping.ts)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS location_provinces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_provinces_name ON location_provinces(name);

CREATE TABLE IF NOT EXISTS location_districts (
  id TEXT PRIMARY KEY,
  province_id TEXT NOT NULL REFERENCES location_provinces(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS idx_districts_province ON location_districts(province_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_districts_province_name ON location_districts(province_id, name);

CREATE TABLE IF NOT EXISTS location_areas (
  id TEXT PRIMARY KEY,
  district_id TEXT NOT NULL REFERENCES location_districts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'municipality' 
    CHECK (type IN ('metropolitan', 'sub_metropolitan', 'municipality', 'rural_municipality', 'area')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_areas_district ON location_areas(district_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_areas_district_name ON location_areas(district_id, name);

-- Delivery zones
CREATE TABLE IF NOT EXISTS delivery_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  priority INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_fallback BOOLEAN NOT NULL DEFAULT false,
  min_days INTEGER NOT NULL,
  max_days INTEGER NOT NULL,
  standard_charge DOUBLE PRECISION NOT NULL DEFAULT 0,
  free_shipping_above DOUBLE PRECISION,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_zones_code ON delivery_zones(code);
CREATE INDEX IF NOT EXISTS idx_delivery_zones_active ON delivery_zones(is_active, deleted_at);

-- Delivery zone locations
CREATE TABLE IF NOT EXISTS delivery_zone_locations (
  id TEXT PRIMARY KEY,
  zone_id TEXT NOT NULL REFERENCES delivery_zones(id) ON DELETE CASCADE,
  province_id TEXT REFERENCES location_provinces(id) ON DELETE CASCADE,
  district_id TEXT REFERENCES location_districts(id) ON DELETE CASCADE,
  area_id TEXT REFERENCES location_areas(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_zone_locations_zone ON delivery_zone_locations(zone_id);
CREATE INDEX IF NOT EXISTS idx_zone_locations_province ON delivery_zone_locations(province_id);
CREATE INDEX IF NOT EXISTS idx_zone_locations_district ON delivery_zone_locations(district_id);
CREATE INDEX IF NOT EXISTS idx_zone_locations_area ON delivery_zone_locations(area_id);

-- Product zone rules
CREATE TABLE IF NOT EXISTS product_zone_rules (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  zone_id TEXT NOT NULL REFERENCES delivery_zones(id) ON DELETE CASCADE,
  is_available BOOLEAN NOT NULL DEFAULT true,
  min_days INTEGER,
  max_days INTEGER,
  charge DOUBLE PRECISION
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_zone_rules_unique ON product_zone_rules(product_id, zone_id);
CREATE INDEX IF NOT EXISTS idx_product_zone_rules_zone ON product_zone_rules(zone_id);

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION 5: STORE & SETTINGS (store.ts)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS store_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  description TEXT,
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_settings_key ON store_settings(key);

CREATE TABLE IF NOT EXISTS shipping_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  countries TEXT NOT NULL DEFAULT '[]',
  regions TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS shipping_methods (
  id TEXT PRIMARY KEY,
  zone_id TEXT NOT NULL REFERENCES shipping_zones(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('flat_rate', 'free', 'weight_based')),
  cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  free_above DOUBLE PRECISION,
  min_weight_kg DOUBLE PRECISION,
  max_weight_kg DOUBLE PRECISION,
  estimated_days TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_shipping_methods_zone ON shipping_methods(zone_id);

CREATE TABLE IF NOT EXISTS tax_rules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  rate DOUBLE PRECISION NOT NULL,
  countries TEXT NOT NULL DEFAULT '[]',
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS payment_method_configs (
  id TEXT PRIMARY KEY,
  method_id TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT false,
  provider_key TEXT,
  config TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_method_id ON payment_method_configs(method_id);

CREATE TABLE IF NOT EXISTS seo_settings (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  meta_title TEXT,
  meta_description TEXT,
  og_title TEXT,
  og_description TEXT,
  og_image_url TEXT,
  canonical_url TEXT,
  robots TEXT NOT NULL DEFAULT 'index,follow',
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seo_entity ON seo_settings(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS media_files (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  url TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  alt_text TEXT,
  uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_media_uploaded_by ON media_files(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_media_mime ON media_files(mime_type);
CREATE INDEX IF NOT EXISTS idx_media_deleted ON media_files(deleted_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL 
    CHECK (action IN ('create', 'update', 'delete', 'login', 'logout', 'login_failed', 'status_change', 'publish', 'unpublish')),
  resource TEXT NOT NULL,
  resource_id TEXT,
  old_value TEXT,
  new_value TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_resource ON audit_logs(resource, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action);

CREATE TABLE IF NOT EXISTS admin_notifications (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL 
    CHECK (type IN ('new_order', 'low_stock', 'new_review', 'new_customer', 'order_cancelled', 'payment_failed')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  metadata TEXT NOT NULL DEFAULT '{}',
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_notifications_unread ON admin_notifications(is_read, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON admin_notifications(type);

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION 6: PROMOTIONS (promotions.ts) - VOUCHERS & DISCOUNT CODES
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS vouchers (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL CHECK (type IN ('percent', 'fixed', 'free_shipping')),
  value DOUBLE PRECISION NOT NULL,
  min_order_amount DOUBLE PRECISION,
  max_uses INTEGER,
  uses_count INTEGER NOT NULL DEFAULT 0,
  per_user_limit INTEGER NOT NULL DEFAULT 1,
  valid_from TEXT,
  valid_until TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  applies_to TEXT NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all', 'products', 'categories')),
  audience TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'users')),
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_vouchers_code ON vouchers(code);
CREATE INDEX IF NOT EXISTS idx_vouchers_active ON vouchers(is_active, deleted_at);

CREATE TABLE IF NOT EXISTS voucher_product_restrictions (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_voucher_product ON voucher_product_restrictions(voucher_id, product_id);
CREATE INDEX IF NOT EXISTS idx_voucher_product_voucher ON voucher_product_restrictions(voucher_id);

CREATE TABLE IF NOT EXISTS voucher_category_restrictions (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_voucher_category ON voucher_category_restrictions(voucher_id, category_id);
CREATE INDEX IF NOT EXISTS idx_voucher_category_voucher ON voucher_category_restrictions(voucher_id);

CREATE TABLE IF NOT EXISTS voucher_user_restrictions (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_voucher_user ON voucher_user_restrictions(voucher_id, user_id);
CREATE INDEX IF NOT EXISTS idx_voucher_user_voucher ON voucher_user_restrictions(voucher_id);
CREATE INDEX IF NOT EXISTS idx_voucher_user_user ON voucher_user_restrictions(user_id);

CREATE TABLE IF NOT EXISTS voucher_uses (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount DOUBLE PRECISION NOT NULL,
  used_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_voucher_uses_voucher ON voucher_uses(voucher_id);
CREATE INDEX IF NOT EXISTS idx_voucher_uses_user ON voucher_uses(user_id);
CREATE INDEX IF NOT EXISTS idx_voucher_uses_order ON voucher_uses(order_id);

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION 7: REVIEWS (reviews.ts)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewer_name TEXT NOT NULL,
  reviewer_email TEXT,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT,
  body TEXT,
  status TEXT NOT NULL DEFAULT 'pending' 
    CHECK (status IN ('pending', 'approved', 'rejected')),
  is_verified_purchase BOOLEAN NOT NULL DEFAULT false,
  helpful_count INTEGER NOT NULL DEFAULT 0,
  admin_note TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user ON reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status, deleted_at);
CREATE INDEX IF NOT EXISTS idx_reviews_created ON reviews(created_at);

CREATE TABLE IF NOT EXISTS review_images (
  id TEXT PRIMARY KEY,
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_images_review ON review_images(review_id);

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION 8: HOMEPAGE (homepage.ts) - BANNERS, FEATURED SECTIONS
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS hero_banners (
  id TEXT PRIMARY KEY,
  eyebrow TEXT,
  heading TEXT NOT NULL,
  subtext TEXT NOT NULL,
  cta_label TEXT NOT NULL,
  cta_href TEXT NOT NULL,
  secondary_cta TEXT,
  image_url TEXT NOT NULL,
  image_alt TEXT NOT NULL DEFAULT '',
  bg_color_class TEXT NOT NULL DEFAULT 'bg-primary',
  text_color_class TEXT NOT NULL DEFAULT 'text-primary-foreground',
  accent_class TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  starts_at TEXT,
  ends_at TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_hero_banners_active ON hero_banners(is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_hero_banners_deleted ON hero_banners(deleted_at);

CREATE TABLE IF NOT EXISTS promo_banners (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL 
    CHECK (icon IN ('shield', 'wrench', 'zap', 'truck', 'refresh', 'headset', 'star')),
  href TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_promo_banners_active ON promo_banners(is_active, sort_order);

CREATE TABLE IF NOT EXISTS featured_sections (
  id TEXT PRIMARY KEY,
  heading TEXT NOT NULL,
  subtitle TEXT,
  strategy TEXT NOT NULL 
    CHECK (strategy IN ('manual', 'category', 'newest', 'best-selling', 'on-sale', 'top-rated')),
  product_ids TEXT,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  limit_count INTEGER NOT NULL DEFAULT 8,
  view_all_href TEXT NOT NULL,
  badge_label TEXT,
  badge_color TEXT CHECK (badge_color IN ('sale', 'new', 'hot', 'off')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_featured_sections_active ON featured_sections(is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_featured_sections_category ON featured_sections(category_id);

CREATE TABLE IF NOT EXISTS category_spotlights (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  image_url TEXT,
  product_count INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_spotlights_active ON category_spotlights(is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_spotlights_category ON category_spotlights(category_id);

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION 9: ROLES & PERMISSIONS (roles.ts)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS admin_roles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_permissions (
  id TEXT PRIMARY KEY,
  role_id TEXT NOT NULL REFERENCES admin_roles(id) ON DELETE CASCADE,
  permission TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_permissions_role ON admin_permissions(role_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_permissions_role_perm ON admin_permissions(role_id, permission);

CREATE TABLE IF NOT EXISTS user_permission_grants (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission TEXT NOT NULL,
  granted BOOLEAN NOT NULL DEFAULT true,
  created_at TEXT NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_grants_user ON user_permission_grants(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_grants_user_perm ON user_permission_grants(user_id, permission);

-- ═════════════════════════════════════════════════════════════════════════════
-- FINAL SUMMARY
-- ═════════════════════════════════════════════════════════════════════════════
-- Total Tables: 45+
-- Total Indexes: 100+
-- All relationships: Foreign keys with cascade/restrict/set null
-- All constraints: Check constraints for enums, unique constraints
-- All timestamps: ISO 8601 text format
-- Soft deletes: deleted_at TEXT column on business entities
-- Ready for: Production Supabase PostgreSQL 14+
-- ═════════════════════════════════════════════════════════════════════════════

-- To apply this schema:
-- 1. bunx drizzle-kit generate
-- 2. bunx drizzle-kit migrate
-- 3. npx tsx src/lib/db/seed.ts
-- 4. Set USE_DB=true in .env
-- ═════════════════════════════════════════════════════════════════════════════
