/**
 * BLOG SCHEMA — Battery Mandu
 * Table: blog_posts  (migration: 0015_blog_posts.sql)
 *
 * content   — sanitized HTML from the admin editor. Product embeds are written
 *             as shortcodes on their own line: [[product:ID]] or
 *             [[products:ID1,ID2,ID3]] and rendered as live product cards.
 * layout    — page style: classic | magazine | guide | review
 * JSON text columns: tags (string[]), product_ids (string[]), faq ({q,a}[])
 */

import { sql } from "drizzle-orm";
import { text, boolean, integer, index, uniqueIndex, pgTable } from "drizzle-orm/pg-core";

export const BLOG_LAYOUTS = ["classic", "magazine", "guide", "review"] as const;
export type BlogLayout = (typeof BLOG_LAYOUTS)[number];

export const blogPosts = pgTable(
  "blog_posts",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    content: text("content").notNull().default(""),
    coverImage: text("cover_image"),
    coverAlt: text("cover_alt").notNull().default(""),
    layout: text("layout", { enum: BLOG_LAYOUTS }).notNull().default("classic"),
    category: text("category").notNull().default("Guides"),
    tags: text("tags").notNull().default("[]"),
    authorName: text("author_name").notNull().default(""),
    productIds: text("product_ids").notNull().default("[]"),
    faq: text("faq").notNull().default("[]"),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    focusKeyword: text("focus_keyword"),
    noindex: boolean("noindex").notNull().default(false),
    status: text("status", { enum: ["draft", "published"] }).notNull().default("draft"),
    isFeatured: boolean("is_featured").notNull().default(false),
    readingMinutes: integer("reading_minutes").notNull().default(1),
    views: integer("views").notNull().default(0),
    publishedAt: text("published_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    uniqueIndex("idx_blog_posts_slug").on(t.slug),
    index("idx_blog_posts_status").on(t.status, t.publishedAt),
    index("idx_blog_posts_category").on(t.category),
  ],
);

export type BlogPostRow = typeof blogPosts.$inferSelect;
