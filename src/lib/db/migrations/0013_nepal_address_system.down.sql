-- Rollback for 0013_nepal_address_system.sql.
-- Drops the new tables/columns only. Imported wards, localities, suggestions,
-- import history and order address snapshots are lost — export them first
-- (Admin → Address Data → Export). Existing provinces / districts / areas,
-- orders and saved addresses are kept.

ALTER TABLE orders DROP COLUMN IF EXISTS address_snapshot;
ALTER TABLE orders DROP COLUMN IF EXISTS locality;
ALTER TABLE orders DROP COLUMN IF EXISTS locality_id;
ALTER TABLE customer_addresses DROP COLUMN IF EXISTS locality;
ALTER TABLE customer_addresses DROP COLUMN IF EXISTS locality_id;

DROP INDEX IF EXISTS idx_zone_locations_locality;
DELETE FROM delivery_zone_locations WHERE locality_id IS NOT NULL OR ward_number IS NOT NULL;
ALTER TABLE delivery_zone_locations DROP COLUMN IF EXISTS locality_id;
ALTER TABLE delivery_zone_locations DROP COLUMN IF EXISTS ward_number;

DROP TABLE IF EXISTS location_import_batches;
DROP TABLE IF EXISTS location_suggestions;
DROP TABLE IF EXISTS location_localities;
DROP TABLE IF EXISTS location_wards;

-- Local levels added by the import (rows that were not there before 0013) are
-- kept; remove them by code if needed:
--   DELETE FROM location_areas WHERE source <> 'manual' AND id LIKE 'np-ll-%';
DROP INDEX IF EXISTS idx_areas_name_lower;
DROP INDEX IF EXISTS idx_areas_code;
ALTER TABLE location_areas DROP COLUMN IF EXISTS updated_at;
ALTER TABLE location_areas DROP COLUMN IF EXISTS verification;
ALTER TABLE location_areas DROP COLUMN IF EXISTS source;
ALTER TABLE location_areas DROP COLUMN IF EXISTS ward_count;
ALTER TABLE location_areas DROP COLUMN IF EXISTS aliases;
ALTER TABLE location_areas DROP COLUMN IF EXISTS name_ne;
ALTER TABLE location_areas DROP COLUMN IF EXISTS code;
DROP INDEX IF EXISTS idx_districts_code;
ALTER TABLE location_districts DROP COLUMN IF EXISTS name_ne;
ALTER TABLE location_districts DROP COLUMN IF EXISTS code;
ALTER TABLE location_provinces DROP COLUMN IF EXISTS name_ne;
