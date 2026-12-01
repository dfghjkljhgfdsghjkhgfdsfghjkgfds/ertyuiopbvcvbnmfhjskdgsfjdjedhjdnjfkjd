/**
 * BLOG ARTICLE — Battery Mandu storefront
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders one post in the style chosen in the editor:
 *   classic  — single column, cover image under the title
 *   magazine — full-width cover with the title on it + large first letter
 *   guide    — sticky table of contents + numbered sections
 *   review   — "Top picks" product row on top + sticky product sidebar
 * Product shortcodes in the body become live ProductCards (SSR, so Google
 * sees the product links too).
 */

import * as React from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  Facebook,
  Link2,
  ListOrdered,
  MessageCircle,
  ShoppingBag,
  Twitter,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { imgUrl } from "@/lib/image-url";
import type { Product } from "@/lib/products";
import { ProductCard } from "@/components/shop/ProductCard";
import {
  blogCategorySlug,
  prepareBlogBody,
  type BlogPost,
  type BlogPostSummary,
  type TocItem,
} from "@/lib/blog";

export function formatBlogDate(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

// ─── Cards (blog index + related) ───────────────────────────────────────────

export function BlogCard({
  post,
  className,
  size = "md",
}: {
  post: BlogPostSummary;
  className?: string;
  size?: "md" | "lg";
}) {
  const lg = size === "lg";
  return (
    <article
      className={cn(
        "group relative flex overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(15,23,42,0.35)]",
        lg ? "flex-col md:flex-row" : "flex-col",
        className,
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden bg-muted",
          lg ? "aspect-[16/9] md:aspect-auto md:w-[58%]" : "aspect-[16/9]",
        )}
      >
        {post.coverImage ? (
          <img
            src={imgUrl(post.coverImage, lg ? 1100 : 640)}
            alt={post.coverAlt || post.title}
            loading={lg ? "eager" : "lazy"}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-primary/15 via-primary/5 to-transparent">
            <span className="px-6 text-center text-lg font-extrabold text-primary/70">
              {post.category}
            </span>
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-bold text-foreground shadow-sm backdrop-blur">
          {post.category}
        </span>
      </div>
      <div className={cn("flex flex-1 flex-col", lg ? "p-6 md:p-8" : "p-4 sm:p-5")}>
        {lg && (
          <span className="mb-2 text-xs font-bold uppercase tracking-widest text-primary">
            Featured guide
          </span>
        )}
        <h3
          className={cn(
            "font-extrabold leading-snug tracking-tight text-foreground",
            lg ? "text-2xl md:text-3xl" : "line-clamp-2 text-lg",
          )}
        >
          <Link
            to="/blog/$slug"
            params={{ slug: post.slug }}
            className="after:absolute after:inset-0 focus:outline-none"
          >
            {post.title}
          </Link>
        </h3>
        {post.excerpt && (
          <p
            className={cn(
              "mt-2 text-muted-foreground",
              lg ? "line-clamp-4 text-base" : "line-clamp-2 text-sm",
            )}
          >
            {post.excerpt}
          </p>
        )}
        <div className="mt-auto flex items-center gap-3 pt-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5" />
            {formatBlogDate(post.publishedAt)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" />
            {post.readingMinutes} min read
          </span>
          <ArrowRight className="ml-auto size-4 text-primary transition-transform group-hover:translate-x-1" />
        </div>
      </div>
    </article>
  );
}

// ─── Product embeds ─────────────────────────────────────────────────────────

function ProductEmbed({
  ids,
  single,
  products,
}: {
  ids: string[];
  single: boolean;
  products: Map<string, Product>;
}) {
  const list = ids.map((id) => products.get(id)).filter((p): p is Product => !!p);
  if (list.length === 0) return null;
  if (single && list.length === 1) {
    return (
      <div className="not-prose my-8 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.06] to-transparent p-3 sm:p-4">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
          <ShoppingBag className="size-3.5" /> Featured product
        </p>
        <ProductCard product={list[0]!} variant="horizontal" />
      </div>
    );
  }
  return (
    <div className="not-prose my-8">
      <div
        className={cn(
          "grid gap-3",
          list.length === 2 ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3",
        )}
      >
        {list.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
}

function ArticleBody({
  html,
  products,
  className,
}: {
  html: string;
  products: Map<string, Product>;
  className?: string;
}) {
  const { segments } = React.useMemo(() => prepareBlogBody(html), [html]);
  return (
    <div className={cn("blog-prose rich-text", className)}>
      {segments.map((s, i) =>
        s.kind === "html" ? (
          <div key={i} dangerouslySetInnerHTML={{ __html: s.html }} />
        ) : (
          <ProductEmbed key={i} ids={s.ids} single={s.single} products={products} />
        ),
      )}
    </div>
  );
}

// ─── Pieces ─────────────────────────────────────────────────────────────────

function Breadcrumbs({ post, light }: { post: BlogPost; light?: boolean }) {
  return (
    <nav
      aria-label="Breadcrumb"
      className={cn(
        "flex flex-wrap items-center gap-1 text-xs font-medium",
        light ? "text-white/80" : "text-muted-foreground",
      )}
    >
      <Link to="/" className="hover:underline">
        Home
      </Link>
      <ChevronRight className="size-3.5" />
      <Link to="/blog" className="hover:underline">
        Blog
      </Link>
      <ChevronRight className="size-3.5" />
      <Link
        to="/blog"
        search={{ category: blogCategorySlug(post.category) } as never}
        className="hover:underline"
      >
        {post.category}
      </Link>
    </nav>
  );
}

function Meta({ post, light }: { post: BlogPost; light?: boolean }) {
  const author = post.authorName || "Battery Mandu Team";
  const updated =
    post.publishedAt && post.updatedAt.slice(0, 10) > post.publishedAt.slice(0, 10)
      ? formatBlogDate(post.updatedAt)
      : null;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 text-sm",
        light ? "text-white/85" : "text-muted-foreground",
      )}
    >
      <span className="inline-flex items-center gap-2">
        <span
          className={cn(
            "grid size-8 place-items-center rounded-full text-xs font-extrabold",
            light ? "bg-white/20 text-white" : "bg-primary/10 text-primary",
          )}
          aria-hidden
        >
          {author.slice(0, 1).toUpperCase()}
        </span>
        <span className={cn("font-semibold", light ? "text-white" : "text-foreground")}>
          {author}
        </span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays className="size-4" />
        <time dateTime={post.publishedAt ?? undefined}>{formatBlogDate(post.publishedAt)}</time>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Clock className="size-4" /> {post.readingMinutes} min read
      </span>
      {updated && (
        <span className="text-xs">
          Updated <time dateTime={post.updatedAt}>{updated}</time>
        </span>
      )}
    </div>
  );
}

function Toc({ items, numbered }: { items: TocItem[]; numbered?: boolean }) {
  const [active, setActive] = React.useState<string | null>(null);
  React.useEffect(() => {
    const els = items
      .map((t) => document.getElementById(t.id))
      .filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items]);

  let n = 0;
  return (
    <nav aria-label="Table of contents">
      <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
        <ListOrdered className="size-4" /> In this guide
      </p>
      <ol className="space-y-1 border-l border-border">
        {items.map((t) => {
          if (t.level === 2) n += 1;
          return (
            <li key={t.id}>
              <a
                href={`#${t.id}`}
                className={cn(
                  "-ml-px flex gap-2 border-l-2 py-1 text-sm leading-snug transition-colors",
                  t.level === 3 ? "pl-7 text-[13px]" : "pl-3",
                  active === t.id
                    ? "border-primary font-semibold text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {numbered && t.level === 2 && (
                  <span className="w-4 shrink-0 font-bold tabular-nums">{n}.</span>
                )}
                <span>{t.text}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function MobileToc({ items, always }: { items: TocItem[]; always?: boolean }) {
  if (items.length < 3) return null;
  return (
    <details
      className={cn(
        "group mb-8 rounded-2xl border border-border bg-card p-4",
        !always && "lg:hidden",
      )}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-2">
          <ListOrdered className="size-4 text-primary" /> Table of contents
        </span>
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3">
        <Toc items={items} />
      </div>
    </details>
  );
}

function Faq({ post }: { post: BlogPost }) {
  if (!post.faq.length) return null;
  return (
    <section aria-labelledby="faq-title" className="mt-12">
      <h2 id="faq-title" className="text-2xl font-extrabold tracking-tight">
        Frequently asked questions
      </h2>
      <div className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {post.faq.map((f, i) => (
          <details key={i} className="group p-4 sm:p-5" open={i === 0}>
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 [&::-webkit-details-marker]:hidden">
              <h3 className="text-base font-bold leading-snug">{f.q}</h3>
              <ChevronDown className="mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">
              {f.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

function ShareBar({ post, url }: { post: BlogPost; url: string }) {
  const enc = encodeURIComponent;
  const links = [
    {
      label: "Facebook",
      icon: Facebook,
      href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
    },
    {
      label: "WhatsApp",
      icon: MessageCircle,
      href: `https://wa.me/?text=${enc(`${post.title} ${url}`)}`,
    },
    {
      label: "X",
      icon: Twitter,
      href: `https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(post.title)}`,
    },
  ];
  return (
    <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-border pt-6">
      <span className="mr-1 text-sm font-semibold">Share this article</span>
      {links.map(({ label, icon: Icon, href }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-primary hover:text-primary"
        >
          <Icon className="size-3.5" /> {label}
        </a>
      ))}
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(url).then(() => toast.success("Link copied"));
        }}
        className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-primary hover:text-primary"
      >
        <Link2 className="size-3.5" /> Copy link
      </button>
      {post.tags.length > 0 && (
        <div className="flex w-full flex-wrap gap-2 pt-3">
          {post.tags.map((t) => (
            <Link
              key={t}
              to="/blog"
              search={{ tag: t } as never}
              className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary"
            >
              #{t}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function ShopBox({ items, title = "Shop this article" }: { items: Product[]; title?: string }) {
  if (!items.length) return null;
  return (
    <section
      aria-label={title}
      className="mt-12 rounded-3xl border border-border bg-gradient-to-br from-primary/[0.07] via-card to-card p-5 sm:p-6"
    >
      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <ShoppingBag className="size-5 text-primary" /> {title}
        </h2>
        <Link to="/shop" className="text-sm font-semibold text-primary hover:underline">
          View all products
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.slice(0, 8).map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}

function Related({ posts }: { posts: BlogPostSummary[] }) {
  if (!posts.length) return null;
  return (
    <section aria-labelledby="related-title" className="mx-auto mt-16 max-w-7xl px-4 md:px-6">
      <div className="mb-5 flex items-end justify-between">
        <h2 id="related-title" className="text-2xl font-extrabold tracking-tight">
          Keep reading
        </h2>
        <Link to="/blog" className="text-sm font-semibold text-primary hover:underline">
          All articles
        </Link>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((p) => (
          <BlogCard key={p.id} post={p} />
        ))}
      </div>
    </section>
  );
}

function Cover({ post, className }: { post: BlogPost; className?: string }) {
  if (!post.coverImage) return null;
  return (
    <figure className={className}>
      <img
        src={imgUrl(post.coverImage, 1400)}
        alt={post.coverAlt || post.title}
        fetchPriority="high"
        className="aspect-[16/9] w-full rounded-3xl object-cover shadow-[0_24px_60px_-30px_rgba(15,23,42,0.5)]"
      />
    </figure>
  );
}

function Lead({ post }: { post: BlogPost }) {
  if (!post.excerpt) return null;
  return (
    <p className="mt-5 text-lg leading-relaxed text-muted-foreground md:text-xl">{post.excerpt}</p>
  );
}

// ─── Article (layout switch) ────────────────────────────────────────────────

export function BlogArticle({
  post,
  related,
  products,
  url,
}: {
  post: BlogPost;
  related: BlogPostSummary[];
  products: Product[];
  url: string;
}) {
  const map = React.useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const { toc } = React.useMemo(() => prepareBlogBody(post.content), [post.content]);
  const shop = post.productIds.map((id) => map.get(id)).filter((p): p is Product => !!p);
  const title = (
    <h1 className="mt-4 text-3xl font-extrabold leading-[1.15] tracking-tight text-foreground sm:text-4xl lg:text-5xl">
      {post.title}
    </h1>
  );

  // ── Magazine
  if (post.layout === "magazine") {
    return (
      <article className="pb-16">
        <header className="relative mx-auto mt-4 max-w-7xl overflow-hidden px-0 md:mt-6 md:px-6">
          <div className="relative min-h-[380px] overflow-hidden md:rounded-3xl md:min-h-[480px]">
            {post.coverImage ? (
              <img
                src={imgUrl(post.coverImage, 1800)}
                alt={post.coverAlt || post.title}
                fetchPriority="high"
                className="absolute inset-0 size-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary/60" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />
            <div className="relative flex min-h-[380px] flex-col justify-end p-6 sm:p-10 md:min-h-[480px] lg:p-14">
              <Breadcrumbs post={post} light />
              <h1 className="mt-4 max-w-4xl text-3xl font-extrabold leading-[1.1] tracking-tight text-white drop-shadow sm:text-5xl lg:text-6xl">
                {post.title}
              </h1>
              <div className="mt-5">
                <Meta post={post} light />
              </div>
            </div>
          </div>
        </header>
        <div className="mx-auto mt-10 max-w-3xl px-4">
          <Lead post={post} />
          <ArticleBody html={post.content} products={map} className="blog-dropcap mt-8" />
          <ShopBox items={shop} />
          <Faq post={post} />
          <ShareBar post={post} url={url} />
        </div>
        <Related posts={related} />
      </article>
    );
  }

  // ── Buying guide
  if (post.layout === "guide") {
    return (
      <article className="pb-16">
        <header className="border-b border-border bg-gradient-to-b from-primary/[0.07] to-transparent">
          <div className="mx-auto max-w-5xl px-4 pb-10 pt-8 md:pt-12">
            <Breadcrumbs post={post} />
            <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground">
              <ListOrdered className="size-3.5" /> Buying guide
            </span>
            {title}
            <Lead post={post} />
            <div className="mt-6">
              <Meta post={post} />
            </div>
          </div>
        </header>
        <div className="mx-auto mt-10 grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,760px)_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto pr-2">
              {toc.length > 0 && <Toc items={toc} numbered />}
            </div>
          </aside>
          <div className="min-w-0">
            <MobileToc items={toc} />
            <Cover post={post} className="mb-10" />
            <ArticleBody html={post.content} products={map} className="blog-numbered" />
            <ShopBox items={shop} title="Products in this guide" />
            <Faq post={post} />
            <ShareBar post={post} url={url} />
          </div>
        </div>
        <Related posts={related} />
      </article>
    );
  }

  // ── Review / top picks
  if (post.layout === "review") {
    return (
      <article className="pb-16">
        <header className="mx-auto max-w-7xl px-4 pt-8 md:px-6 md:pt-12">
          <div className="max-w-4xl">
            <Breadcrumbs post={post} />
            {title}
            <Lead post={post} />
            <div className="mt-6">
              <Meta post={post} />
            </div>
          </div>
          {shop.length > 0 && (
            <section
              aria-label="Our top picks"
              className="mt-8 rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-card p-4 dark:border-amber-900/50 dark:from-amber-950/30 sm:p-6"
            >
              <h2 className="mb-4 text-lg font-extrabold">⭐ Our top picks</h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {shop.slice(0, 4).map((p, i) => (
                  <div key={p.id} className="relative">
                    <span className="absolute -left-1.5 -top-1.5 z-10 grid size-7 place-items-center rounded-full bg-amber-500 text-xs font-extrabold text-white shadow">
                      {i + 1}
                    </span>
                    <ProductCard product={p} />
                  </div>
                ))}
              </div>
            </section>
          )}
        </header>
        <div className="mx-auto mt-10 grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 max-w-3xl">
            <MobileToc items={toc} />
            <Cover post={post} className="mb-10" />
            <ArticleBody html={post.content} products={map} />
            <Faq post={post} />
            <ShareBar post={post} url={url} />
          </div>
          <aside className="hidden lg:block">
            <div className="sticky top-28 space-y-4">
              {toc.length > 2 && (
                <div className="rounded-2xl border border-border bg-card p-4">
                  <Toc items={toc} />
                </div>
              )}
              {shop.length > 0 && (
                <div className="rounded-2xl border border-border bg-card p-4">
                  <p className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                    Products mentioned
                  </p>
                  <div className="space-y-3">
                    {shop.slice(0, 4).map((p) => (
                      <ProductCard key={p.id} product={p} variant="compact" />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
        <Related posts={related} />
      </article>
    );
  }

  // ── Classic (default)
  return (
    <article className="pb-16">
      <header className="mx-auto max-w-3xl px-4 pt-8 md:pt-12">
        <Breadcrumbs post={post} />
        <span className="mt-5 inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
          {post.category}
        </span>
        {title}
        <Lead post={post} />
        <div className="mt-6 border-b border-border pb-6">
          <Meta post={post} />
        </div>
      </header>
      <Cover post={post} className="mx-auto mt-8 max-w-5xl px-4" />
      <div className="mx-auto mt-10 max-w-3xl px-4">
        <MobileToc items={toc} always />
        <ArticleBody html={post.content} products={map} />
        <ShopBox items={shop} />
        <Faq post={post} />
        <ShareBar post={post} url={url} />
      </div>
      <Related posts={related} />
    </article>
  );
}
