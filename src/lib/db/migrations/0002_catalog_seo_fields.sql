-- Migration 0002: Add SEO/content fields to categories, brands, products

-- Categories: add description + SEO fields
ALTER TABLE categories ADD COLUMN description text;
ALTER TABLE categories ADD COLUMN seo_title text;
ALTER TABLE categories ADD COLUMN seo_description text;
ALTER TABLE categories ADD COLUMN seo_keywords text;

-- Brands: add slug, description, website_url, sort_order, SEO fields
ALTER TABLE brands ADD COLUMN slug text;
ALTER TABLE brands ADD COLUMN description text;
ALTER TABLE brands ADD COLUMN website_url text;
ALTER TABLE brands ADD COLUMN sort_order integer NOT NULL DEFAULT 0;
ALTER TABLE brands ADD COLUMN seo_title text;
ALTER TABLE brands ADD COLUMN seo_description text;

-- Products: add SEO fields
ALTER TABLE products ADD COLUMN seo_title text;
ALTER TABLE products ADD COLUMN seo_description text;
ALTER TABLE products ADD COLUMN seo_keywords text;
