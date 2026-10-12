-- Product videos (YouTube links shown in the product gallery).
-- Additive only: existing code keeps working before and after this runs.
ALTER TABLE products ADD COLUMN IF NOT EXISTS video_urls text NOT NULL DEFAULT '[]';
