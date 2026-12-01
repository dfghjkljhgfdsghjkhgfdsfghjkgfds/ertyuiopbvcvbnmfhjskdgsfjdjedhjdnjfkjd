-- Blog posts (Admin → Blog). Additive and idempotent: safe to run twice.
CREATE TABLE IF NOT EXISTS blog_posts (
  id text PRIMARY KEY,
  slug text NOT NULL,
  title text NOT NULL,
  excerpt text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  cover_image text,
  cover_alt text NOT NULL DEFAULT '',
  layout text NOT NULL DEFAULT 'classic',
  category text NOT NULL DEFAULT 'Guides',
  tags text NOT NULL DEFAULT '[]',
  author_name text NOT NULL DEFAULT '',
  product_ids text NOT NULL DEFAULT '[]',
  faq text NOT NULL DEFAULT '[]',
  seo_title text,
  seo_description text,
  focus_keyword text,
  noindex boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft',
  is_featured boolean NOT NULL DEFAULT false,
  reading_minutes integer NOT NULL DEFAULT 1,
  views integer NOT NULL DEFAULT 0,
  published_at text,
  created_at text NOT NULL DEFAULT now(),
  updated_at text NOT NULL DEFAULT now(),
  deleted_at text
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_blog_posts_slug ON blog_posts(slug);
CREATE INDEX IF NOT EXISTS idx_blog_posts_status ON blog_posts(status, published_at);
CREATE INDEX IF NOT EXISTS idx_blog_posts_category ON blog_posts(category);
