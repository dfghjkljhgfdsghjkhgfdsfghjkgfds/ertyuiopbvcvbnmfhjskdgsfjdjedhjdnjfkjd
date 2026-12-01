/**
 * BLOG — Battery Mandu (/blog)
 * Featured story, category filter, search, paginated grid. Server-rendered
 * with Blog + ItemList + Breadcrumb JSON-LD and clean canonical URLs.
 */

import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, Search, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { storeConfig } from "@/config/store";
import { loadBootstrap } from "@/lib/bootstrap-query";
import { absoluteUrl, breadcrumbJsonLd, jsonLdScript } from "@/lib/seo";
import { getPublishedBlogPosts } from "@/lib/blog-fn";
import { BlogCard } from "@/components/blog/BlogArticle";

const searchSchema = z.object({
  page: z.coerce.number().int().min(1).max(500).optional().catch(undefined),
  category: z.string().max(80).optional().catch(undefined),
  tag: z.string().max(80).optional().catch(undefined),
  q: z.string().max(120).optional().catch(undefined),
});

export const Route = createFileRoute("/blog/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps, context }) => {
    const [data, boot] = await Promise.all([
      getPublishedBlogPosts({
        data: {
          page: deps.page ?? 1,
          category: deps.category,
          tag: deps.tag,
          q: deps.q,
        },
      }),
      loadBootstrap(context.queryClient),
    ]);
    return { data, boot, deps };
  },
  staleTime: 60_000,

  head: ({ loaderData }) => {
    const config = loaderData?.boot?.config ?? storeConfig;
    const deps = loaderData?.deps ?? {};
    const data = loaderData?.data;
    const cat = data?.categories.find((c) => c.slug === deps.category);
    const page = deps.page ?? 1;

    const base = cat
      ? `${cat.name} — Guides & Tips`
      : deps.tag
        ? `#${deps.tag} — Articles`
        : "Blog — Inverter, Battery, Solar & Lighting Guides";
    const title = `${base}${page > 1 ? ` (Page ${page})` : ""} | ${config.name}`;
    const description = cat
      ? `Read ${cat.name.toLowerCase()} articles from ${config.name}: buying advice, comparisons and tips for homes and businesses in Nepal.`
      : `Expert buying guides, product comparisons and how-to tips on inverters, batteries, lithium & solar systems and LED lighting in Nepal — from ${config.name}.`;

    const qs = new URLSearchParams();
    if (deps.category) qs.set("category", deps.category);
    if (deps.tag) qs.set("tag", deps.tag);
    if (page > 1) qs.set("page", String(page));
    const path = `/blog${qs.toString() ? `?${qs}` : ""}`;
    const url = absoluteUrl(config.siteUrl, path);

    return {
      meta: [
        { title },
        { name: "description", content: description },
        ...(deps.q || (data && data.posts.length === 0)
          ? [{ name: "robots", content: "noindex, follow" }]
          : []),
        { property: "og:type", content: "website" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        jsonLdScript({
          "@context": "https://schema.org",
          "@type": "Blog",
          "@id": `${absoluteUrl(config.siteUrl, "/blog")}#blog`,
          name: `${config.name} Blog`,
          description,
          url: absoluteUrl(config.siteUrl, "/blog"),
          publisher: { "@type": "Organization", name: config.name },
          blogPost: (data?.posts ?? []).map((p) => ({
            "@type": "BlogPosting",
            headline: p.title,
            url: absoluteUrl(config.siteUrl, `/blog/${p.slug}`),
            datePublished: p.publishedAt,
            ...(p.coverImage ? { image: p.coverImage } : {}),
          })),
        }),
        jsonLdScript(
          breadcrumbJsonLd(config.siteUrl, [
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            ...(cat ? [{ name: cat.name, path: `/blog?category=${cat.slug}` }] : []),
          ]),
        ),
      ],
    };
  },
  component: BlogIndexPage,
});

function BlogIndexPage() {
  const { data, deps } = Route.useLoaderData();
  const navigate = useNavigate({ from: "/blog/" });
  const [q, setQ] = React.useState(deps.q ?? "");
  const page = deps.page ?? 1;
  const filtered = !!(deps.category || deps.tag || deps.q);
  const showFeatured = !filtered && page === 1 && data.posts.length > 0;
  const featured = showFeatured ? data.posts[0]! : null;
  const rest = featured ? data.posts.slice(1) : data.posts;
  const cat = data.categories.find((c) => c.slug === deps.category);

  return (
    <div className="pb-16">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_10%_0%,color-mix(in_oklab,var(--color-primary)_18%,transparent),transparent_60%),radial-gradient(ellipse_50%_70%_at_90%_10%,color-mix(in_oklab,var(--color-primary)_12%,transparent),transparent_60%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-10 md:px-6 md:py-14">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <Link to="/" className="hover:underline">
              Home
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="text-foreground">Blog</span>
          </nav>
          <div className="mt-4 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                <BookOpen className="size-3.5" /> Battery Mandu Blog
              </p>
              <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                {cat ? cat.name : deps.tag ? `#${deps.tag}` : "Guides to power your home"}
              </h1>
              <p className="mt-3 text-base text-muted-foreground md:text-lg">
                {cat
                  ? `Everything we've written about ${cat.name.toLowerCase()}.`
                  : "Honest buying guides, comparisons and tips on inverters, batteries, solar and lighting — written for Nepal's homes and businesses."}
              </p>
            </div>
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                void navigate({ search: { q: q.trim() || undefined } });
              }}
              className="relative w-full md:w-80"
            >
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search articles…"
                aria-label="Search articles"
                className="h-12 w-full rounded-full border border-border bg-card pl-11 pr-4 text-sm shadow-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </form>
          </div>

          {/* Categories */}
          {data.categories.length > 0 && (
            <div className="mt-8 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              <CategoryChip active={!deps.category && !deps.tag} label="All articles" />
              {data.categories.map((c) => (
                <CategoryChip
                  key={c.slug}
                  active={deps.category === c.slug}
                  label={c.name}
                  count={c.count}
                  category={c.slug}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 md:px-6">
        {deps.q && (
          <p className="mt-8 text-sm text-muted-foreground">
            {data.total} result{data.total === 1 ? "" : "s"} for “
            <span className="font-semibold text-foreground">{deps.q}</span>”{" "}
            <Link to="/blog" className="ml-2 font-semibold text-primary hover:underline">
              Clear
            </Link>
          </p>
        )}

        {data.posts.length === 0 ? (
          <div className="mx-auto mt-16 max-w-md rounded-3xl border border-dashed border-border p-10 text-center">
            <Sparkles className="mx-auto size-8 text-primary" />
            <h2 className="mt-3 text-xl font-extrabold">
              {filtered ? "No articles found" : "Articles coming soon"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {filtered
                ? "Try another search or category."
                : "We're writing buying guides for inverters, batteries and lights. Meanwhile, browse the shop."}
            </p>
            <Link
              to={filtered ? "/blog" : "/shop"}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              {filtered ? "All articles" : "Shop products"} <ArrowRight className="size-4" />
            </Link>
          </div>
        ) : (
          <>
            {featured && <BlogCard post={featured} size="lg" className="mt-10" />}
            {rest.length > 0 && (
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((p) => (
                  <BlogCard key={p.id} post={p} />
                ))}
              </div>
            )}
            {data.pages > 1 && <Pager page={page} pages={data.pages} />}
          </>
        )}

        {/* Shop CTA */}
        <section className="mt-16 overflow-hidden rounded-3xl bg-primary p-8 text-primary-foreground sm:p-10">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Ready to beat the next power cut?
              </h2>
              <p className="mt-2 max-w-xl text-primary-foreground/80">
                Shop inverters, batteries, lithium & solar and LED lights with delivery across
                Nepal.
              </p>
            </div>
            <Link
              to="/shop"
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-background px-6 py-3 text-sm font-bold text-foreground shadow-lg transition hover:translate-x-0.5 md:self-auto"
            >
              Shop now <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

function CategoryChip({
  active,
  label,
  count,
  category,
}: {
  active: boolean;
  label: string;
  count?: number;
  category?: string;
}) {
  return (
    <Link
      to="/blog"
      search={category ? { category } : {}}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground shadow-sm"
          : "border-border bg-card text-foreground hover:border-primary hover:text-primary",
      )}
    >
      {label}
      {count !== undefined && (
        <span className={cn("text-xs", active ? "text-primary-foreground/75" : "text-muted-foreground")}>
          {count}
        </span>
      )}
    </Link>
  );
}

function Pager({ page, pages }: { page: number; pages: number }) {
  const { deps } = Route.useLoaderData();
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === pages || Math.abs(n - page) <= 1,
  );
  const link = (n: number) => ({ ...deps, q: deps.q, page: n > 1 ? n : undefined });
  return (
    <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-1.5">
      {page > 1 && (
        <Link
          to="/blog"
          search={link(page - 1)}
          rel="prev"
          className="inline-flex size-10 items-center justify-center rounded-full border border-border hover:border-primary"
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" />
        </Link>
      )}
      {nums.map((n, i) => (
        <React.Fragment key={n}>
          {i > 0 && n - nums[i - 1]! > 1 && <span className="px-1 text-muted-foreground">…</span>}
          <Link
            to="/blog"
            search={link(n)}
            aria-current={n === page ? "page" : undefined}
            className={cn(
              "inline-flex size-10 items-center justify-center rounded-full text-sm font-semibold",
              n === page ? "bg-primary text-primary-foreground" : "border border-border hover:border-primary",
            )}
          >
            {n}
          </Link>
        </React.Fragment>
      ))}
      {page < pages && (
        <Link
          to="/blog"
          search={link(page + 1)}
          rel="next"
          className="inline-flex size-10 items-center justify-center rounded-full border border-border hover:border-primary"
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </Link>
      )}
    </nav>
  );
}
