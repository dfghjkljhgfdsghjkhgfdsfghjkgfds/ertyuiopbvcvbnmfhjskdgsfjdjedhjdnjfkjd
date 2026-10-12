-- Custom product badges, whole-product weight, refund / exchange returns.
-- Additive only: existing code keeps working before and after this runs.

-- Custom badge: any label + colour chosen in the admin
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_badge_tone_check;
ALTER TABLE products ADD CONSTRAINT products_badge_tone_check
  CHECK (badge_tone IN ('sale', 'new', 'off', 'hot', 'custom'));
ALTER TABLE products ADD COLUMN IF NOT EXISTS badge_color text;

-- weight_kg = weight of one unit; package_weight_kg = weight of the whole product / pack
ALTER TABLE products ADD COLUMN IF NOT EXISTS package_weight_kg double precision;

-- What a customer can get back for a return
ALTER TABLE products ADD COLUMN IF NOT EXISTS return_resolution text NOT NULL DEFAULT 'both';
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_return_resolution_check;
ALTER TABLE products ADD CONSTRAINT products_return_resolution_check
  CHECK (return_resolution IN ('refund', 'exchange', 'both'));

-- What the customer asked for on a return request
ALTER TABLE order_requests ADD COLUMN IF NOT EXISTS resolution text;
ALTER TABLE order_requests DROP CONSTRAINT IF EXISTS order_requests_resolution_check;
ALTER TABLE order_requests ADD CONSTRAINT order_requests_resolution_check
  CHECK (resolution IS NULL OR resolution IN ('refund', 'exchange'));
