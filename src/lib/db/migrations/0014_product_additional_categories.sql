-- A product keeps one primary category in products.category_id and can also appear
-- in any number of additional category listings through this junction table.
CREATE TABLE IF NOT EXISTS product_categories (
  product_id text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  category_id text NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  created_at text NOT NULL DEFAULT now(),
  CONSTRAINT idx_product_categories_unique UNIQUE (product_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_product_categories_product
  ON product_categories(product_id);
CREATE INDEX IF NOT EXISTS idx_product_categories_category
  ON product_categories(category_id);
