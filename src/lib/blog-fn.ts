/**
 * BLOG — public server functions (storefront)
 * ─────────────────────────────────────────────────────────────────────────────
 * Only published, non-deleted posts are ever returned here. Reads are cached
 * for a minute; admin saves clear the cache (writeAuditLog → invalidateCache).
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { BlogPost, BlogPostSummary } from "@/lib/blog";

export const BLOG_PAGE_SIZE = 12;

async function db() {
  const { db } = await import("@/lib/db/client");
  const { blogPosts } = await import("@/lib/db/schema/blog");
  const orm = await import("drizzle-orm");
  return { db, blogPosts, ...orm };
}

export const getPublishedBlogPosts = createServerFn({ method: "GET" })
  .validator(
    z.object({
      page: z.number().int().min(1).max(500).default(1),
      category: z.string().max(80).optional(),
      tag: z.string().max(80).optional(),
      q: z.string().max(120).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { cached } = await import("@/lib/server-cache");
    return cached(`blog:list:${JSON.stringify(data)}`, 60_000, async () => {
      const { db: d, blogPosts: t, and, eq, isNull, desc, sql, ilike, or } = await db();
      const { toSummary } = await import("@/lib/blog.server");
      const { blogCategorySlug } = await import("@/lib/blog");
      const live = and(eq(t.status, "published"), isNull(t.deletedAt));
      const cats = await d
        .select({ category: t.category, n: sql<number>`count(*)::int` })
        .from(t)
        .where(live)
        .groupBy(t.category)
        .orderBy(desc(sql`count(*)`));
      const catName = data.category
        ? (cats.find((c) => blogCategorySlug(c.category) === data.category)?.category ?? "__no_such_category__")
        : null;
      const where = and(
        live,
        catName ? eq(t.category, catName) : undefined,
        data.tag ? sql`${t.tags} ilike ${`%"${data.tag.replace(/[%_"]/g, "")}"%`}` : undefined,
        data.q ? or(ilike(t.title, `%${data.q}%`), ilike(t.excerpt, `%${data.q}%`)) : undefined,
      );
      const [rows, countRows] = await Promise.all([
        d
          .select()
          .from(t)
          .where(where)
          .orderBy(desc(t.isFeatured), desc(t.publishedAt))
          .limit(BLOG_PAGE_SIZE)
          .offset((data.page - 1) * BLOG_PAGE_SIZE),
        d.select({ n: sql<number>`count(*)::int` }).from(t).where(where),
      ]);
      const n = countRows[0]?.n ?? 0;
      return {
        posts: rows.map(toSummary) as BlogPostSummary[],
        total: n,
        pages: Math.max(1, Math.ceil(n / BLOG_PAGE_SIZE)),
        categories: cats.map((c) => ({ name: c.category, slug: blogCategorySlug(c.category), count: c.n })),
      };
    });
  });

export const getPublishedBlogPost = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().min(1).max(160), preview: z.boolean().optional() }))
  .handler(async ({ data }) => {
    // Admin preview: drafts visible to signed-in content admins only, never cached
    if (data.preview) {
      const ok = await (async () => {
        try {
          const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
          await requirePermission(await requireAdmin(), "homepage.view");
          return true;
        } catch {
          return false;
        }
      })();
      if (ok) {
        const { db: d, blogPosts: t, and, eq, isNull } = await db();
        const { toPost } = await import("@/lib/blog.server");
        const [row] = await d
          .select()
          .from(t)
          .where(and(eq(t.slug, data.slug), isNull(t.deletedAt)))
          .limit(1);
        return row ? { post: toPost(row) as BlogPost, related: [] as BlogPostSummary[], preview: true } : null;
      }
    }
    const { cached } = await import("@/lib/server-cache");
    return cached(`blog:post:${data.slug}`, 60_000, async () => {
      const { db: d, blogPosts: t, and, eq, isNull, ne, desc } = await db();
      const { toPost, toSummary } = await import("@/lib/blog.server");
      const [row] = await d
        .select()
        .from(t)
        .where(and(eq(t.slug, data.slug), eq(t.status, "published"), isNull(t.deletedAt)))
        .limit(1);
      if (!row) return null;
      const post = toPost(row);
      // Related: same category first, then the newest others
      const others = await d
        .select()
        .from(t)
        .where(and(eq(t.status, "published"), isNull(t.deletedAt), ne(t.id, row.id)))
        .orderBy(desc(t.publishedAt))
        .limit(24);
      const related = [
        ...others.filter((o) => o.category === row.category),
        ...others.filter((o) => o.category !== row.category),
      ]
        .slice(0, 3)
        .map(toSummary);
      return { post: post as BlogPost, related: related as BlogPostSummary[], preview: false };
    });
  });

/** Count a view (fire-and-forget from the post page; not cached). */
export const trackBlogView = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    try {
      const { db: d, blogPosts: t, eq, sql } = await db();
      await d
        .update(t)
        .set({ views: sql`${t.views} + 1` })
        .where(eq(t.id, data.id));
    } catch {
      /* views are best-effort */
    }
    return { ok: true };
  });

/** Slugs + dates for sitemap.xml */
export async function listBlogSitemapEntries() {
  const { db: d, blogPosts: t, and, eq, isNull, desc } = await db();
  return d
    .select({
      slug: t.slug,
      title: t.title,
      updatedAt: t.updatedAt,
      coverImage: t.coverImage,
      noindex: t.noindex,
      category: t.category,
    })
    .from(t)
    .where(and(eq(t.status, "published"), isNull(t.deletedAt)))
    .orderBy(desc(t.publishedAt));
}
