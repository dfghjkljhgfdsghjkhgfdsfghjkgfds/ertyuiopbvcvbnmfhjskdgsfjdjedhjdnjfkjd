-- Products can show each value of one option (e.g. every Colour) as its own
-- card in store listings. Holds the option slug (e.g. 'colour'); NULL = one card.
-- Additive and idempotent.
ALTER TABLE products ADD COLUMN IF NOT EXISTS split_variants_by text;
