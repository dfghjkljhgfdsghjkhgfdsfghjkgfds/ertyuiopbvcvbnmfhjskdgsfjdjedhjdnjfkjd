/**
 * BLOG (SERVER ONLY) — row → API shape mappers
 */

import type { BlogPostRow } from "@/lib/db/schema/blog";
import { parseJsonArray, type BlogFaq, type BlogPost, type BlogPostSummary } from "@/lib/blog";

export function toPost(r: BlogPostRow): BlogPost {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt,
    content: r.content,
    coverImage: r.coverImage,
    coverAlt: r.coverAlt,
    layout: r.layout,
    category: r.category,
    tags: parseJsonArray<string>(r.tags),
    authorName: r.authorName,
    productIds: parseJsonArray<string>(r.productIds),
    faq: parseJsonArray<BlogFaq>(r.faq).filter((f) => f && f.q && f.a),
    seoTitle: r.seoTitle,
    seoDescription: r.seoDescription,
    focusKeyword: r.focusKeyword,
    noindex: r.noindex,
    status: r.status,
    isFeatured: r.isFeatured,
    readingMinutes: r.readingMinutes,
    views: r.views,
    publishedAt: r.publishedAt,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export function toSummary(r: BlogPostRow): BlogPostSummary {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt,
    coverImage: r.coverImage,
    coverAlt: r.coverAlt,
    category: r.category,
    authorName: r.authorName,
    readingMinutes: r.readingMinutes,
    publishedAt: r.publishedAt,
    updatedAt: r.updatedAt,
    isFeatured: r.isFeatured,
    layout: r.layout,
  };
}
