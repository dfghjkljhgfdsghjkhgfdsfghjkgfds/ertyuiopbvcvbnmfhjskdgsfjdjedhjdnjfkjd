-- Product page gallery order (photos and videos mixed), set in Admin → Product → Media.
-- Additive only: existing code keeps working before and after this runs.
ALTER TABLE products ADD COLUMN IF NOT EXISTS media_order text NOT NULL DEFAULT '[]';
