-- ─────────────────────────────────────────────────────────────────────────────
-- 0013 — Nepal address system
--   • Official codes + Nepali names on provinces / districts / local levels
--     (location_areas holds the 753 municipalities / rural municipalities)
--   • location_wards       — valid ward numbers per local level
--   • location_localities  — toles / villages / neighbourhoods (OSM, admin, …)
--   • location_suggestions — localities typed by customers, kept apart until reviewed
--   • location_import_batches — import history (who, what, counts, errors)
--   • Ward / locality delivery-zone rules, locality on saved addresses, and a
--     frozen address snapshot on orders.
-- Additive only: no existing rows or columns are removed. Rollback:
-- 0013_nepal_address_system.down.sql
-- ─────────────────────────────────────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Provinces / districts / local levels ───────────────────────────────────────

ALTER TABLE location_provinces ADD COLUMN IF NOT EXISTS name_ne text;

ALTER TABLE location_districts ADD COLUMN IF NOT EXISTS code text;
ALTER TABLE location_districts ADD COLUMN IF NOT EXISTS name_ne text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_districts_code ON location_districts (code) WHERE code IS NOT NULL;

ALTER TABLE location_areas ADD COLUMN IF NOT EXISTS code text;
ALTER TABLE location_areas ADD COLUMN IF NOT EXISTS name_ne text;
ALTER TABLE location_areas ADD COLUMN IF NOT EXISTS aliases text[] NOT NULL DEFAULT '{}';
-- null = ward list not known (customers type the ward number instead)
ALTER TABLE location_areas ADD COLUMN IF NOT EXISTS ward_count integer;
-- official | secondary | manual
ALTER TABLE location_areas ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual';
-- verified | unverified
ALTER TABLE location_areas ADD COLUMN IF NOT EXISTS verification text NOT NULL DEFAULT 'unverified';
ALTER TABLE location_areas ADD COLUMN IF NOT EXISTS updated_at text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_areas_code ON location_areas (code) WHERE code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_areas_name_lower ON location_areas (lower(name));

-- Wards ───────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS location_wards (
  id text PRIMARY KEY,
  area_id text NOT NULL REFERENCES location_areas(id) ON DELETE RESTRICT,
  number integer NOT NULL CHECK (number BETWEEN 1 AND 99),
  code text,
  is_active boolean NOT NULL DEFAULT true,
  source text NOT NULL DEFAULT 'manual',
  verification text NOT NULL DEFAULT 'unverified',
  created_at text NOT NULL DEFAULT now(),
  updated_at text NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_wards_area_number ON location_wards (area_id, number);

-- Localities (tole / village / neighbourhood) ────────────────────────────────

CREATE TABLE IF NOT EXISTS location_localities (
  id text PRIMARY KEY,
  province_id text NOT NULL REFERENCES location_provinces(id) ON DELETE RESTRICT,
  district_id text NOT NULL REFERENCES location_districts(id) ON DELETE RESTRICT,
  area_id text REFERENCES location_areas(id) ON DELETE RESTRICT,
  ward_number integer CHECK (ward_number BETWEEN 1 AND 99),
  name text NOT NULL,
  name_ne text,
  aliases text[] NOT NULL DEFAULT '{}',
  -- lower-cased name + Nepali name + aliases, for search
  search_text text NOT NULL DEFAULT '',
  -- neighbourhood | suburb | village | hamlet | locality | town | city | tole | settlement | other
  type text NOT NULL DEFAULT 'locality',
  -- osm | admin | customer | <import source>
  source text NOT NULL DEFAULT 'admin',
  source_ref text,
  -- verified | source (as published, not field-checked) | unverified
  verification text NOT NULL DEFAULT 'source',
  lat double precision,
  lng double precision,
  is_active boolean NOT NULL DEFAULT true,
  merged_into_id text REFERENCES location_localities(id) ON DELETE SET NULL,
  last_verified_at text,
  created_at text NOT NULL DEFAULT now(),
  updated_at text NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_localities_source_ref
  ON location_localities (source, source_ref) WHERE source_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_localities_district ON location_localities (district_id);
CREATE INDEX IF NOT EXISTS idx_localities_area_ward ON location_localities (area_id, ward_number);
CREATE INDEX IF NOT EXISTS idx_localities_search
  ON location_localities USING gin (search_text gin_trgm_ops);

-- Customer-typed localities awaiting review ──────────────────────────────────

CREATE TABLE IF NOT EXISTS location_suggestions (
  id text PRIMARY KEY,
  name text NOT NULL,
  district_id text NOT NULL REFERENCES location_districts(id) ON DELETE CASCADE,
  area_id text REFERENCES location_areas(id) ON DELETE SET NULL,
  ward_number integer,
  times_seen integer NOT NULL DEFAULT 1,
  last_user_id text,
  last_order_id text,
  -- pending | approved | rejected | merged
  status text NOT NULL DEFAULT 'pending',
  locality_id text REFERENCES location_localities(id) ON DELETE SET NULL,
  reviewed_by text,
  reviewed_at text,
  created_at text NOT NULL DEFAULT now(),
  updated_at text NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_suggestions_pending
  ON location_suggestions (district_id, coalesce(area_id, ''), coalesce(ward_number, 0), lower(name))
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_suggestions_status ON location_suggestions (status, updated_at);

-- Import history ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS location_import_batches (
  id text PRIMARY KEY,
  admin_id text,
  -- local_levels | wards | localities
  level text NOT NULL,
  format text NOT NULL,
  file_name text,
  source_name text,
  source_url text,
  license text,
  dataset_version text,
  status text NOT NULL,
  created_count integer NOT NULL DEFAULT 0,
  updated_count integer NOT NULL DEFAULT 0,
  unchanged_count integer NOT NULL DEFAULT 0,
  error_count integer NOT NULL DEFAULT 0,
  errors jsonb,
  created_at text NOT NULL DEFAULT now()
);

-- Delivery zones: ward / locality rules ──────────────────────────────────────

ALTER TABLE delivery_zone_locations ADD COLUMN IF NOT EXISTS ward_number integer;
ALTER TABLE delivery_zone_locations
  ADD COLUMN IF NOT EXISTS locality_id text REFERENCES location_localities(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_zone_locations_locality ON delivery_zone_locations (locality_id);

-- Saved addresses + orders ───────────────────────────────────────────────────

ALTER TABLE customer_addresses
  ADD COLUMN IF NOT EXISTS locality_id text REFERENCES location_localities(id) ON DELETE SET NULL;
ALTER TABLE customer_addresses ADD COLUMN IF NOT EXISTS locality text;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS locality_id text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS locality text;
-- Names + official codes as they were when the order was placed (never updated)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS address_snapshot jsonb;
