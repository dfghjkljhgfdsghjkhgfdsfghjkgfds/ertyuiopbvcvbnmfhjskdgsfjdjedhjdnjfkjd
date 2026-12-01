/**
 * BLOG POST — Battery Mandu (/blog/:slug)
 * Server-rendered with full SEO: title/description, canonical, Open Graph
 * article tags, BlogPosting + Breadcrumb + FAQPage JSON-LD. Embedded products
 * are fetched in the loader so their cards (and links) are in the HTML.
 */

import * as React from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { storeConfig } from "@/config/store";
import { loadBootstrap } from "@/lib/bootstrap-query";
import { absoluteUrl, breadcrumbJsonLd, faqJsonLd, jsonLdScript } from "@/lib/seo";
import { getPublishedBlogPost, trackBlogView } from "@/lib/blog-fn";
import { getStorefrontProductsByIds } from "@/lib/storefront-data";
import {
  blogCategorySlug,
  effectiveSeoDescription,
  shortcodeProductIds,
} from "@/lib/blog";
import type { Product } from "@/lib/products";
import { BlogArticle } from "@/components/blog/BlogArticle";

export const Route = createFileRoute("/blog/$slug")({
  validateSearch: (s: Record<string, unknown>): { preview?: 1 } =>
    s["preview"] === 1 || s["preview"] === "1" ? { preview: 1 } : {},
  loaderDeps: ({ search }) => ({ preview: search.preview }),
  loader: async ({ params, context, deps }) => {
    const [res, boot] = await Promise.all([
      getPublishedBlogPost({ data: { slug: params.slug, preview: deps.preview === 1 } }),
      loadBootstrap(context.queryClient),
    ]);
    if (!res) throw notFound();
    const ids = [...new Set([...shortcodeProductIds(res.post.content), ...res.post.productIds])];
    const products = ids.length
      ? ((await getStorefrontProductsByIds({ data: ids }).catch(() => [])) as Product[])
      : [];
    return { ...res, products, boot };
  },
  staleTime: 60_000,

  head: ({ loaderData, params }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: `Article not found — ${storeConfig.name}` },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const { post, boot } = loaderData;
    const config = boot?.config ?? storeConfig;
    const url = absoluteUrl(config.siteUrl, `/blog/${params.slug}`);
    const title = post.seoTitle || `${post.title} | ${config.name}`;
    const description = effectiveSeoDescription({
      seoDescription: post.seoDescription ?? "",
      excerpt: post.excerpt,
      content: post.content,
    });
    const image = post.coverImage
      ? /^https?:\/\//.test(post.coverImage)
        ? post.coverImage
        : absoluteUrl(config.siteUrl, post.coverImage)
      : null;
    const logo =
      config.logoPath && /^https?:\/\//.test(config.logoPath)
        ? config.logoPath
        : absoluteUrl(config.siteUrl, config.logoPath || "/favicon.png");

    const article = {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      "@id": `${url}#article`,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      headline: post.title.slice(0, 110),
      description,
      ...(image ? { image: [image] } : {}),
      datePublished: post.publishedAt ?? post.createdAt,
      dateModified: post.updatedAt,
      author: { "@type": "Organization", name: post.authorName || config.name, url: absoluteUrl(config.siteUrl) },
      publisher: {
        "@type": "Organization",
        name: config.name,
        logo: { "@type": "ImageObject", url: logo },
      },
      articleSection: post.category,
      ...(post.tags.length ? { keywords: post.tags.join(", ") } : {}),
      wordCount: post.content.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length,
      inLanguage: "en-NP",
    };

    return {
      meta: [
        { title },
        { name: "description", content: description },
        ...(post.focusKeyword || post.tags.length
          ? [{ name: "keywords", content: [post.focusKeyword, ...post.tags].filter(Boolean).join(", ") }]
          : []),
        ...(post.noindex || loaderData.preview
          ? [{ name: "robots", content: "noindex, follow" }]
          : []),
        { property: "og:type", content: "article" },
        { property: "og:title", content: post.seoTitle || post.title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        ...(image
          ? [
              { property: "og:image", content: image },
              { property: "og:image:alt", content: post.coverAlt || post.title },
            ]
          : []),
        ...(post.publishedAt
          ? [{ property: "article:published_time", content: post.publishedAt }]
          : []),
        { property: "article:modified_time", content: post.updatedAt },
        { property: "article:section", content: post.category },
        ...post.tags.map((t) => ({ property: "article:tag", content: t })),
        { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
        { name: "twitter:title", content: post.seoTitle || post.title },
        { name: "twitter:description", content: description },
        ...(image ? [{ name: "twitter:image", content: image }] : []),
      ],
      links: [
        { rel: "canonical", href: url },
        ...(image ? [{ rel: "preload", as: "image", href: image }] : []),
      ],
      scripts: [
        jsonLdScript(article),
        jsonLdScript(
          breadcrumbJsonLd(config.siteUrl, [
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            { name: post.category, path: `/blog?category=${blogCategorySlug(post.category)}` },
            { name: post.title, path: `/blog/${post.slug}` },
          ]),
        ),
        ...(post.faq.length ? [jsonLdScript(faqJsonLd(post.faq))] : []),
      ],
    };
  },

  component: BlogPostPage,
  notFoundComponent: () => (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-extrabold">Article not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been moved or unpublished.</p>
      <Link
        to="/blog"
        className="mt-6 inline-block rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
      >
        Browse all articles
      </Link>
    </div>
  ),
});

function BlogPostPage() {
  const { post, related, products, boot, preview } = Route.useLoaderData();
  const config = boot?.config ?? storeConfig;
  const url = absoluteUrl(config.siteUrl, `/blog/${post.slug}`);

  // Count one view per post per browser session
  React.useEffect(() => {
    const key = `bm:viewed:${post.id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* private mode */
    }
    if (preview) return;
    void trackBlogView({ data: { id: post.id } }).catch(() => {});
  }, [post.id, preview]);

  return (
    <>
      {preview && (
        <div className="sticky top-0 z-40 bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-amber-950">
          Preview — {post.status === "published" ? "published post" : "draft, not visible to customers"} ·{" "}
          <Link to="/admin/blog/$id" params={{ id: post.id }} className="underline">
            Back to editor
          </Link>
        </div>
      )}
      <BlogArticle post={post} related={related} products={products} url={url} />
    </>
  );
}
