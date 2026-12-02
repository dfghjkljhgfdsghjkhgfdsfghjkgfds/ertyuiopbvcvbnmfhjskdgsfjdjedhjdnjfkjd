-- Rollback for 0016_split_variants.sql
ALTER TABLE products DROP COLUMN IF EXISTS split_variants_by;
