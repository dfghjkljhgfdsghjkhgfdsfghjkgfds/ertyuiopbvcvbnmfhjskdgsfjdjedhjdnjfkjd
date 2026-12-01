/**
 * BLOG — admin server functions (Admin → Blog)
 * Permissions: homepage.view to read, homepage.update to write (content team).
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { BlogPost } from "@/lib/blog";

async function guard(perm: "homepage.view" | "homepage.update") {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, perm);
  return admin;
}

async function db() {
  const { db } = await import("@/lib/db/client");
  const { blogPosts } = await import("@/lib/db/schema/blog");
  const orm = await import("drizzle-orm");
  return { db, blogPosts, ...orm };
}

export const adminListBlogPosts = createServerFn({ method: "GET" })
  .validator(
    z.object({
      search: z.string().max(120).optional(),
      status: z.enum(["all", "draft", "published"]).default("all"),
    }),
  )
  .handler(async ({ data }) => {
    await guard("homepage.view");
    const { db: d, blogPosts: t, and, eq, isNull, desc, ilike, or } = await db();
    const { toPost } = await import("@/lib/blog.server");
    const rows = await d
      .select()
      .from(t)
      .where(
        and(
          isNull(t.deletedAt),
          data.status !== "all" ? eq(t.status, data.status) : undefined,
          data.search
            ? or(ilike(t.title, `%${data.search}%`), ilike(t.slug, `%${data.search}%`))
            : undefined,
        ),
      )
      .orderBy(desc(t.updatedAt))
      .limit(500);
    return rows.map((r) => {
      const p = toPost(r);
      return { ...p, content: "" }; // list view doesn't need bodies
    });
  });

export const adminGetBlogPost = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }): Promise<BlogPost | null> => {
    await guard("homepage.view");
    if (data.id === "new") return null;
    const { db: d, blogPosts: t, and, eq, isNull } = await db();
    const { toPost } = await import("@/lib/blog.server");
    const [row] = await d
      .select()
      .from(t)
      .where(and(eq(t.id, data.id), isNull(t.deletedAt)))
      .limit(1);
    return row ? toPost(row) : null;
  });

export const blogPostInputSchema = z.object({
  id: z.string().nullable(),
  title: z.string().trim().min(3, "Title is too short").max(200),
  slug: z
    .string()
    .trim()
    .min(2, "URL is too short")
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens only"),
  excerpt: z.string().max(400).default(""),
  content: z.string().max(2_000_000).default(""),
  coverImage: z.string().max(1000).nullable().default(null),
  coverAlt: z.string().max(200).default(""),
  layout: z.enum(["classic", "magazine", "guide", "review"]).default("classic"),
  category: z.string().trim().min(1).max(60).default("Buying Guides"),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  authorName: z.string().max(80).default(""),
  productIds: z.array(z.string().max(120)).max(40).default([]),
  faq: z
    .array(z.object({ q: z.string().trim().max(300), a: z.string().trim().max(2000) }))
    .max(20)
    .default([]),
  seoTitle: z.string().max(120).nullable().default(null),
  seoDescription: z.string().max(320).nullable().default(null),
  focusKeyword: z.string().max(120).nullable().default(null),
  noindex: z.boolean().default(false),
  status: z.enum(["draft", "published"]).default("draft"),
  isFeatured: z.boolean().default(false),
  publishedAt: z.string().nullable().default(null),
});
export type BlogPostInput = z.infer<typeof blogPostInputSchema>;

export const adminSaveBlogPost = createServerFn({ method: "POST" })
  .validator(blogPostInputSchema)
  .handler(async ({ data }) => {
    const admin = await guard("homepage.update");
    const { db: d, blogPosts: t, and, eq, ne, isNull } = await db();
    const { readingMinutes } = await import("@/lib/blog");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

    // Unique URL
    const clash = await d
      .select({ id: t.id })
      .from(t)
      .where(
        and(eq(t.slug, data.slug), isNull(t.deletedAt), data.id ? ne(t.id, data.id) : undefined),
      )
      .limit(1);
    if (clash.length) throw new Error(`Another post already uses the URL /blog/${data.slug}`);

    // Move pasted / base64 images to Cloudinary and sanitize
    const content = data.content
      ? await (await import("@/lib/rich-text.server")).prepareDescriptionHtml(data.content)
      : "";

    const now = new Date().toISOString();
    const values = {
      slug: data.slug,
      title: data.title,
      excerpt: data.excerpt.trim(),
      content,
      coverImage: data.coverImage || null,
      coverAlt: data.coverAlt.trim(),
      layout: data.layout,
      category: data.category,
      tags: JSON.stringify([...new Set(data.tags.map((x) => x.toLowerCase()))]),
      authorName: data.authorName.trim() || admin.name || "",
      productIds: JSON.stringify([...new Set(data.productIds)]),
      faq: JSON.stringify(data.faq.filter((f) => f.q && f.a)),
      seoTitle: data.seoTitle?.trim() || null,
      seoDescription: data.seoDescription?.trim() || null,
      focusKeyword: data.focusKeyword?.trim() || null,
      noindex: data.noindex,
      status: data.status,
      isFeatured: data.isFeatured,
      readingMinutes: readingMinutes(content),
      // First publish stamps the date; an explicit date (back-dating) wins
      publishedAt:
        data.status === "published" ? data.publishedAt || now : data.publishedAt || null,
      updatedAt: now,
    };

    let id = data.id;
    if (id) {
      const [before] = await d
        .select({ status: t.status, publishedAt: t.publishedAt })
        .from(t)
        .where(eq(t.id, id))
        .limit(1);
      if (!before) throw new Error("Post not found");
      if (data.status === "published" && !data.publishedAt && before.publishedAt)
        values.publishedAt = before.publishedAt;
      await d.update(t).set(values).where(eq(t.id, id));
    } else {
      id = `post_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
      await d.insert(t).values({ id, ...values, createdAt: now });
    }

    await writeAuditLog({
      userId: admin.id,
      action: data.id ? "update" : "create",
      resource: "blog_posts",
      resourceId: id,
      newValue: { title: data.title, slug: data.slug, status: data.status },
    });
    return { id, slug: data.slug, content };
  });

export const adminDeleteBlogPost = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const admin = await guard("homepage.update");
    const { db: d, blogPosts: t, eq } = await db();
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    const now = new Date().toISOString();
    // Soft delete; free the slug so it can be reused
    await d
      .update(t)
      .set({ deletedAt: now, slug: `deleted-${Date.now().toString(36)}-${data.id}` })
      .where(eq(t.id, data.id));
    await writeAuditLog({
      userId: admin.id,
      action: "delete",
      resource: "blog_posts",
      resourceId: data.id,
    });
    return { ok: true };
  });

export const adminSetBlogStatus = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), status: z.enum(["draft", "published"]) }))
  .handler(async ({ data }) => {
    const admin = await guard("homepage.update");
    const { db: d, blogPosts: t, eq, sql } = await db();
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    const now = new Date().toISOString();
    await d
      .update(t)
      .set({
        status: data.status,
        updatedAt: now,
        ...(data.status === "published"
          ? { publishedAt: sql`coalesce(${t.publishedAt}, ${now})` }
          : {}),
      })
      .where(eq(t.id, data.id));
    await writeAuditLog({
      userId: admin.id,
      action: data.status === "published" ? "publish" : "unpublish",
      resource: "blog_posts",
      resourceId: data.id,
    });
    return { ok: true };
  });

/** Light product list for the "Insert product" picker. */
export const adminBlogProductOptions = createServerFn({ method: "GET" }).handler(async () => {
  await guard("homepage.view");
  const { getStorefrontPublishedProducts } = await import("@/lib/storefront-data");
  const products = await getStorefrontPublishedProducts();
  return products.map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    image: p.images[0]?.url ?? null,
    category: p.categorySlug,
  }));
});
