/**
 * BLOG POST EDITOR — Battery Mandu Admin
 * /admin/blog/new | /admin/blog/:id
 *
 *  • Word-like editor (paste from Google Docs / Word keeps formatting & images)
 *  • "Insert product" drops live product cards anywhere in the article
 *  • 4 page styles: Classic, Magazine, Buying guide, Product review / Top picks
 *  • FAQ builder (shown on the page + FAQ schema for Google)
 *  • Live SEO score with Google preview and a fix-it checklist
 */

import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  CircleDot,
  ExternalLink,
  HelpCircle,
  LayoutTemplate,
  Loader2,
  Package,
  Plus,
  Save,
  Search,
  Send,
  ShoppingBag,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { imgUrl } from "@/lib/image-url";
import { formatPrice } from "@/config/store";
import { useStoreConfig } from "@/providers/StoreProvider";
import { AdminErrorState } from "@/components/admin/shared/AdminStates";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
import { RichTextEditor, type RichTextEditorApi } from "@frontend/admin/products/RichTextEditor";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  adminBlogProductOptions,
  adminGetBlogPost,
  adminSaveBlogPost,
  type BlogPostInput,
} from "@/lib/admin/blog-fn";
import {
  analyzeSeo,
  BLOG_CATEGORIES,
  BLOG_LAYOUT_OPTIONS,
  effectiveSeoDescription,
  effectiveSeoTitle,
  shortcodeProductIds,
  slugifyTitle,
  wordCount,
  type BlogFaq,
  type BlogLayoutId,
} from "@/lib/blog";

export const Route = createFileRoute("/admin/blog/$id")({
  head: ({ params }) => ({
    meta: [{ title: `${params.id === "new" ? "New post" : "Edit post"} — Blog — Admin` }],
  }),
  component: BlogEditorPage,
});

type FormState = Omit<BlogPostInput, "seoTitle" | "seoDescription" | "focusKeyword"> & {
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  tagsText: string;
};

const EMPTY: FormState = {
  id: null,
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  coverImage: null,
  coverAlt: "",
  layout: "classic",
  category: "Buying Guides",
  tags: [],
  tagsText: "",
  authorName: "",
  productIds: [],
  faq: [],
  seoTitle: "",
  seoDescription: "",
  focusKeyword: "",
  noindex: false,
  status: "draft",
  isFeatured: false,
  publishedAt: null,
};

type ProductOption = Awaited<ReturnType<typeof adminBlogProductOptions>>[number];

// ─── Page ────────────────────────────────────────────────────────────────────

function BlogEditorPage() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const qc = useQueryClient();
  const config = useStoreConfig();

  const postQ = useQuery({
    queryKey: ["admin", "blog-post", id],
    queryFn: () => adminGetBlogPost({ data: { id } }),
    enabled: !isNew,
  });
  const productsQ = useQuery({
    queryKey: ["admin", "blog-product-options"],
    queryFn: () => adminBlogProductOptions(),
    staleTime: 5 * 60_000,
  });
  const productMap = React.useMemo(
    () => new Map((productsQ.data ?? []).map((p) => [p.id, p])),
    [productsQ.data],
  );

  const [f, setF] = React.useState<FormState>(EMPTY);
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [loadedId, setLoadedId] = React.useState<string | null>(null);
  const [picker, setPicker] = React.useState<null | { mode: "insert" | "attach" }>(null);
  const editorApi = React.useRef<RichTextEditorApi | null>(null);

  // Load the post once
  React.useEffect(() => {
    if (isNew) {
      if (loadedId !== "new") {
        setF(EMPTY);
        setSlugTouched(false);
        setLoadedId("new");
      }
      return;
    }
    const p = postQ.data;
    if (p && loadedId !== p.id) {
      setF({
        ...EMPTY,
        ...p,
        seoTitle: p.seoTitle ?? "",
        seoDescription: p.seoDescription ?? "",
        focusKeyword: p.focusKeyword ?? "",
        tagsText: p.tags.join(", "),
      });
      setSlugTouched(true);
      setLoadedId(p.id);
    }
  }, [isNew, postQ.data, loadedId]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setF((prev) => ({ ...prev, [k]: v }));

  const onTitle = (title: string) =>
    setF((prev) => ({ ...prev, title, slug: slugTouched ? prev.slug : slugifyTitle(title) }));

  const embeddedIds = React.useMemo(() => shortcodeProductIds(f.content), [f.content]);
  const words = React.useMemo(() => wordCount(f.content), [f.content]);

  const seo = React.useMemo(
    () =>
      analyzeSeo({
        title: f.title,
        seoTitle: f.seoTitle,
        seoDescription: f.seoDescription,
        excerpt: f.excerpt,
        slug: f.slug,
        focusKeyword: f.focusKeyword,
        content: f.content,
        coverImage: f.coverImage ?? "",
        coverAlt: f.coverAlt,
        productCount: new Set([...embeddedIds, ...f.productIds]).size,
        faqCount: f.faq.filter((x) => x.q && x.a).length,
        storeName: config.name,
      }),
    [f, embeddedIds, config.name],
  );

  const save = useMutation({
    mutationFn: (status: "draft" | "published") =>
      adminSaveBlogPost({
        data: {
          ...f,
          status,
          id: isNew ? null : id,
          tags: f.tagsText
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          faq: f.faq.filter((x) => x.q.trim() && x.a.trim()),
          seoTitle: f.seoTitle || null,
          seoDescription: f.seoDescription || null,
          focusKeyword: f.focusKeyword || null,
        },
      }),
    onSuccess: (res, status) => {
      toast.success(status === "published" ? "Published — live on your blog" : "Draft saved");
      setF((prev) => ({ ...prev, status, content: res.content }));
      void qc.invalidateQueries({ queryKey: ["admin", "blog"] });
      if (isNew) {
        setLoadedId(res.id);
        void navigate({ to: "/admin/blog/$id", params: { id: res.id }, replace: true });
      } else {
        void qc.invalidateQueries({ queryKey: ["admin", "blog-post", id] });
      }
    },
    onError: (e: Error) => toast.error(e.message || "Could not save"),
  });

  const problems = [
    f.title.trim().length < 3 && "Add a title",
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.slug) && "Fix the URL (lowercase letters, numbers, hyphens)",
  ].filter(Boolean) as string[];

  if (!isNew && postQ.isError) return <AdminErrorState onRetry={() => void postQ.refetch()} />;
  if (!isNew && (postQ.isLoading || loadedId !== id)) {
    if (!postQ.isLoading && postQ.data === null)
      return (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="font-semibold">Post not found</p>
          <Link to="/admin/blog" className="mt-2 inline-block text-sm text-primary underline">
            Back to blog
          </Link>
        </div>
      );
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="mr-2 size-5 animate-spin" /> Loading post…
      </div>
    );
  }

  const busy = save.isPending;
  const doSave = (status: "draft" | "published") => {
    if (problems.length) {
      toast.error(problems[0]);
      return;
    }
    save.mutate(status);
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Top bar */}
      <div className="sticky top-0 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to="/admin/blog"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Back to posts"
          >
            <ChevronLeft className="size-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold">{isNew ? "New blog post" : f.title || "Edit post"}</h1>
            <p className="text-xs text-muted-foreground">
              {f.status === "published" ? "Published" : "Draft"} · {words} words ·{" "}
              {Math.max(1, Math.round(words / 200))} min read
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ScorePill score={seo.score} />
          {!isNew && (
            <a
              href={f.status === "published" ? `/blog/${f.slug}` : `/blog/${f.slug}?preview=1`}
              target="_blank"
              rel="noreferrer"
              title={f.status === "published" ? "View on site" : "Preview the last saved version"}
              className="hidden items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted sm:inline-flex"
            >
              <ExternalLink className="size-4" /> {f.status === "published" ? "View" : "Preview"}
            </a>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => doSave("draft")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60"
          >
            {busy && save.variables === "draft" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {f.status === "published" ? "Unpublish & save" : "Save draft"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => doSave("published")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {busy && save.variables === "published" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
            {f.status === "published" ? "Update" : "Publish"}
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ── Main column ── */}
        <div className="min-w-0 space-y-5">
          <Card>
            <input
              value={f.title}
              onChange={(e) => onTitle(e.target.value)}
              placeholder="Post title — e.g. Best Inverter for Home in Nepal (2026 Buying Guide)"
              className="w-full bg-transparent text-2xl font-extrabold tracking-tight outline-none placeholder:text-muted-foreground/60 sm:text-3xl"
            />
            <div className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
              <span className="shrink-0">/blog/</span>
              <input
                value={f.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                }}
                placeholder="url-of-the-post"
                className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-foreground outline-none hover:border-border focus:border-ring"
              />
              {slugTouched && f.title && (
                <button
                  type="button"
                  className="shrink-0 text-xs text-primary hover:underline"
                  onClick={() => {
                    setSlugTouched(false);
                    set("slug", slugifyTitle(f.title));
                  }}
                >
                  From title
                </button>
              )}
            </div>
            <label className="mt-4 block">
              <span className="text-sm font-semibold">Summary</span>
              <span className="ml-2 text-xs text-muted-foreground">
                Shown on blog cards and as the Google description if you leave the SEO one empty.
              </span>
              <textarea
                value={f.excerpt}
                onChange={(e) => set("excerpt", e.target.value)}
                rows={2}
                maxLength={400}
                placeholder="One or two sentences that tell readers what they will learn."
                className="mt-1.5 w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
          </Card>

          <div>
            <RichTextEditor
              value={f.content}
              onChange={(html) => set("content", html)}
              minHeight="520px"
              placeholder="Start writing… Use Heading 2 for main sections. Paste from Google Docs or Word to keep formatting."
              toolbarExtra={(api) => {
                editorApi.current = api;
                return (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      api.saveSelection();
                    }}
                    onClick={() => setPicker({ mode: "insert" })}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary/10 px-2.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                    title="Insert product cards here"
                  >
                    <ShoppingBag className="size-4" /> Insert product
                  </button>
                );
              }}
            />
            {embeddedIds.length > 0 && (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <Package className="size-3.5" /> Products in the article:
                {embeddedIds.map((pid) => (
                  <span key={pid} className="rounded-full bg-muted px-2 py-0.5 text-foreground">
                    {productMap.get(pid)?.name ?? pid}
                  </span>
                ))}
                <span>
                  — the <code className="rounded bg-muted px-1">[[product:…]]</code> lines become
                  live product cards on the site.
                </span>
              </p>
            )}
          </div>

          <FaqEditor value={f.faq} onChange={(v) => set("faq", v)} />
        </div>

        {/* ── Sidebar ── */}
        <div className="space-y-5">
          <SeoPanel
            f={f}
            set={set}
            seo={seo}
            storeName={config.name}
            siteUrl={config.siteUrl}
          />

          <Card title="Page style" icon={LayoutTemplate}>
            <div className="grid grid-cols-2 gap-2">
              {BLOG_LAYOUT_OPTIONS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => set("layout", l.id as BlogLayoutId)}
                  className={cn(
                    "rounded-lg border p-2 text-left transition-colors",
                    f.layout === l.id
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border hover:border-primary/50",
                  )}
                >
                  <LayoutThumb id={l.id as BlogLayoutId} />
                  <span className="mt-1.5 block text-xs font-semibold leading-tight">{l.label}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {BLOG_LAYOUT_OPTIONS.find((l) => l.id === f.layout)?.hint}
            </p>
          </Card>

          <Card title="Cover image">
            <MediaPicker value={f.coverImage} onChange={(url) => set("coverImage", url)} />
            <Field label="Alt text" hint="Describe the image for Google Images & screen readers">
              <input
                value={f.coverAlt}
                onChange={(e) => set("coverAlt", e.target.value)}
                placeholder="e.g. 1500VA inverter with tubular battery"
                className={INPUT}
              />
            </Field>
          </Card>

          <Card title="Products to shop" icon={ShoppingBag}>
            <p className="text-xs text-muted-foreground">
              Shown {f.layout === "review" ? "at the top and in a sticky sidebar" : "in a “Shop this article” box"}. Products
              you insert into the text are added automatically.
            </p>
            <ul className="mt-2 space-y-1.5">
              {f.productIds.map((pid, i) => {
                const p = productMap.get(pid);
                return (
                  <li key={pid} className="flex items-center gap-2 rounded-lg border border-border p-1.5">
                    <div className="size-9 shrink-0 overflow-hidden rounded bg-muted">
                      {p?.image && <img src={imgUrl(p.image, 80)} alt="" className="size-full object-contain" />}
                    </div>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium">{p?.name ?? pid}</span>
                    <IconBtn
                      title="Up"
                      disabled={i === 0}
                      onClick={() => set("productIds", move(f.productIds, i, i - 1))}
                    >
                      <ArrowUp className="size-3.5" />
                    </IconBtn>
                    <IconBtn
                      title="Down"
                      disabled={i === f.productIds.length - 1}
                      onClick={() => set("productIds", move(f.productIds, i, i + 1))}
                    >
                      <ArrowDown className="size-3.5" />
                    </IconBtn>
                    <IconBtn
                      title="Remove"
                      onClick={() => set("productIds", f.productIds.filter((x) => x !== pid))}
                    >
                      <X className="size-3.5" />
                    </IconBtn>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => setPicker({ mode: "attach" })}
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border py-2 text-sm font-medium text-muted-foreground hover:border-primary hover:text-primary"
            >
              <Plus className="size-4" /> Add products
            </button>
          </Card>

          <Card title="Organise">
            <Field label="Category">
              <input
                list="blog-categories"
                value={f.category}
                onChange={(e) => set("category", e.target.value)}
                className={INPUT}
              />
              <datalist id="blog-categories">
                {BLOG_CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field label="Tags" hint="Comma separated — e.g. inverter, load shedding, tubular battery">
              <input
                value={f.tagsText}
                onChange={(e) => set("tagsText", e.target.value)}
                className={INPUT}
              />
            </Field>
            <Field label="Author name" hint="Blank = your admin name">
              <input
                value={f.authorName}
                onChange={(e) => set("authorName", e.target.value)}
                placeholder="Battery Mandu Team"
                className={INPUT}
              />
            </Field>
            <Field label="Publish date" hint="Leave empty to use the moment you publish">
              <input
                type="datetime-local"
                value={toLocalInput(f.publishedAt)}
                onChange={(e) =>
                  set("publishedAt", e.target.value ? new Date(e.target.value).toISOString() : null)
                }
                className={INPUT}
              />
            </Field>
            <Toggle
              checked={f.isFeatured}
              onChange={(v) => set("isFeatured", v)}
              label="Feature on blog home"
              hint="Pinned as the big story at the top of /blog"
            />
          </Card>
        </div>
      </div>

      <ProductPickerDialog
        open={!!picker}
        mode={picker?.mode ?? "insert"}
        products={productsQ.data ?? []}
        loading={productsQ.isLoading}
        exclude={picker?.mode === "attach" ? f.productIds : []}
        onClose={() => setPicker(null)}
        onPick={(ids, asGrid) => {
          if (picker?.mode === "attach") {
            set("productIds", [...f.productIds, ...ids.filter((x) => !f.productIds.includes(x))]);
          } else {
            const code =
              ids.length === 1 && !asGrid ? `[[product:${ids[0]}]]` : `[[products:${ids.join(",")}]]`;
            editorApi.current?.insertHtml(`<p>${code}</p><p><br></p>`);
          }
          setPicker(null);
        }}
      />
    </div>
  );
}

// ─── SEO panel ───────────────────────────────────────────────────────────────

function SeoPanel({
  f,
  set,
  seo,
  storeName,
  siteUrl,
}: {
  f: FormState;
  set: <K extends keyof FormState>(k: K, v: FormState[K]) => void;
  seo: ReturnType<typeof analyzeSeo>;
  storeName: string;
  siteUrl: string;
}) {
  const [showAll, setShowAll] = React.useState(false);
  const title = effectiveSeoTitle({ title: f.title || "Post title", seoTitle: f.seoTitle, storeName });
  const desc = effectiveSeoDescription(f) || "Add a summary or meta description…";
  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const sorted = [...seo.checks].sort(
    (a, b) => ["bad", "ok", "good"].indexOf(a.status) - ["bad", "ok", "good"].indexOf(b.status),
  );
  const visible = showAll ? sorted : sorted.slice(0, 6);

  return (
    <Card title="Google ranking (SEO)" icon={Search}>
      <div className="flex items-center gap-3">
        <ScoreRing score={seo.score} />
        <p className="text-xs text-muted-foreground">
          {seo.score >= 80
            ? "Great — this post is well optimised."
            : seo.score >= 55
              ? "Good start. Fix the red items to rank higher."
              : "Needs work. Follow the checklist below."}
        </p>
      </div>

      <Field label="Focus keyword" hint="The phrase people type in Google">
        <input
          value={f.focusKeyword}
          onChange={(e) => set("focusKeyword", e.target.value)}
          placeholder="best inverter for home in nepal"
          className={INPUT}
        />
      </Field>

      {/* Google preview */}
      <div className="mt-3 rounded-lg border border-border bg-background p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Google preview
        </p>
        <p className="mt-1.5 truncate text-xs text-muted-foreground">
          {host} › blog › {f.slug || "post-url"}
        </p>
        <p className="mt-0.5 line-clamp-2 text-base leading-snug text-[#1a0dab] dark:text-[#8ab4f8]">
          {title}
        </p>
        <p className="mt-0.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{desc}</p>
      </div>

      <Field label={`SEO title (${(f.seoTitle || title).length}/60)`} hint="Blank = post title + store name">
        <input
          value={f.seoTitle}
          onChange={(e) => set("seoTitle", e.target.value)}
          placeholder={title}
          className={INPUT}
        />
      </Field>
      <Field
        label={`Meta description (${f.seoDescription.length || effectiveSeoDescription(f).length}/160)`}
        hint="Blank = summary"
      >
        <textarea
          value={f.seoDescription}
          onChange={(e) => set("seoDescription", e.target.value)}
          rows={3}
          placeholder={effectiveSeoDescription(f)}
          className={cn(INPUT, "h-auto resize-y py-2")}
        />
      </Field>

      <ul className="mt-3 space-y-2">
        {visible.map((c) => (
          <li key={c.id} className="flex gap-2 text-xs">
            {c.status === "good" ? (
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
            ) : c.status === "ok" ? (
              <CircleDot className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
            ) : (
              <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-red-600" />
            )}
            <span>
              <span className="font-semibold text-foreground">{c.label}.</span>{" "}
              <span className="text-muted-foreground">{c.tip}</span>
            </span>
          </li>
        ))}
      </ul>
      {sorted.length > 6 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-2 text-xs font-medium text-primary hover:underline"
        >
          {showAll ? "Show less" : `Show all ${sorted.length} checks`}
        </button>
      )}

      <div className="mt-3 border-t border-border pt-3">
        <Toggle
          checked={f.noindex}
          onChange={(v) => set("noindex", v)}
          label="Hide from Google (noindex)"
          hint="Only for thin / temporary posts"
        />
      </div>
    </Card>
  );
}

function ScoreRing({ score }: { score: number }) {
  const color = score >= 80 ? "#059669" : score >= 55 ? "#f59e0b" : "#dc2626";
  return (
    <div
      className="grid size-14 shrink-0 place-items-center rounded-full"
      style={{ background: `conic-gradient(${color} ${score * 3.6}deg, var(--color-muted, #e5e7eb) 0)` }}
      aria-label={`SEO score ${score} of 100`}
    >
      <div className="grid size-11 place-items-center rounded-full bg-card text-sm font-extrabold" style={{ color }}>
        {score}
      </div>
    </div>
  );
}

function ScorePill({ score }: { score: number }) {
  return (
    <span
      className={cn(
        "hidden items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold sm:inline-flex",
        score >= 80
          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
          : score >= 55
            ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
            : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
      )}
      title="SEO score"
    >
      SEO {score}
    </span>
  );
}

// ─── FAQ editor ──────────────────────────────────────────────────────────────

function FaqEditor({ value, onChange }: { value: BlogFaq[]; onChange: (v: BlogFaq[]) => void }) {
  const update = (i: number, patch: Partial<BlogFaq>) =>
    onChange(value.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <Card title="FAQ" icon={HelpCircle}>
      <p className="text-xs text-muted-foreground">
        Questions people ask Google (“How long does an inverter battery last?”). Shown at the end of
        the post and sent to Google as FAQ data.
      </p>
      <div className="mt-3 space-y-3">
        {value.map((item, i) => (
          <div key={i} className="rounded-lg border border-border p-3">
            <div className="flex items-start gap-2">
              <span className="mt-2 text-xs font-bold text-muted-foreground">Q{i + 1}</span>
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  value={item.q}
                  onChange={(e) => update(i, { q: e.target.value })}
                  placeholder="Question"
                  className={cn(INPUT, "font-medium")}
                />
                <textarea
                  value={item.a}
                  onChange={(e) => update(i, { a: e.target.value })}
                  rows={2}
                  placeholder="Short, direct answer (2–4 sentences)"
                  className={cn(INPUT, "h-auto resize-y py-2")}
                />
              </div>
              <div className="flex flex-col">
                <IconBtn title="Up" disabled={i === 0} onClick={() => onChange(move(value, i, i - 1))}>
                  <ArrowUp className="size-3.5" />
                </IconBtn>
                <IconBtn
                  title="Down"
                  disabled={i === value.length - 1}
                  onClick={() => onChange(move(value, i, i + 1))}
                >
                  <ArrowDown className="size-3.5" />
                </IconBtn>
                <IconBtn title="Remove" onClick={() => onChange(value.filter((_, j) => j !== i))}>
                  <Trash2 className="size-3.5" />
                </IconBtn>
              </div>
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange([...value, { q: "", a: "" }])}
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2 text-sm font-medium text-muted-foreground hover:border-primary hover:text-primary"
      >
        <Plus className="size-4" /> Add question
      </button>
    </Card>
  );
}

// ─── Product picker ──────────────────────────────────────────────────────────

function ProductPickerDialog({
  open,
  mode,
  products,
  loading,
  exclude,
  onClose,
  onPick,
}: {
  open: boolean;
  mode: "insert" | "attach";
  products: ProductOption[];
  loading: boolean;
  exclude: string[];
  onClose: () => void;
  onPick: (ids: string[], asGrid: boolean) => void;
}) {
  const [q, setQ] = React.useState("");
  const [sel, setSel] = React.useState<string[]>([]);
  React.useEffect(() => {
    if (open) {
      setQ("");
      setSel([]);
    }
  }, [open]);

  const list = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    return products
      .filter((p) => !exclude.includes(p.id))
      .filter((p) => !needle || p.name.toLowerCase().includes(needle) || p.category.includes(needle))
      .slice(0, 80);
  }, [products, q, exclude]);

  const toggle = (id: string) =>
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === "insert" ? "Insert products into the article" : "Add products to shop"}</DialogTitle>
          <DialogDescription>
            {mode === "insert"
              ? "Pick one product for a large card, or several for a product grid. Prices and stock stay live."
              : "These appear in the “Shop this article” box."}
          </DialogDescription>
        </DialogHeader>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products…"
            className={cn(INPUT, "pl-9")}
          />
        </label>
        <div className="max-h-[50vh] overflow-y-auto rounded-lg border border-border">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" /> Loading products…
            </div>
          ) : list.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No products found</p>
          ) : (
            <ul className="divide-y divide-border">
              {list.map((p) => {
                const on = sel.includes(p.id);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => toggle(p.id)}
                      className={cn(
                        "flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted/60",
                        on && "bg-primary/5",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-5 shrink-0 place-items-center rounded border text-[10px] font-bold",
                          on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                        )}
                      >
                        {on ? sel.indexOf(p.id) + 1 : ""}
                      </span>
                      <div className="size-10 shrink-0 overflow-hidden rounded bg-muted">
                        {p.image && (
                          <img src={imgUrl(p.image, 80)} alt="" className="size-full object-contain" />
                        )}
                      </div>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="text-xs text-muted-foreground">{formatPrice(p.price)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <span className="self-center text-xs text-muted-foreground">{sel.length} selected</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              Cancel
            </button>
            {mode === "insert" && sel.length === 1 && (
              <button
                type="button"
                onClick={() => onPick(sel, true)}
                className="rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5"
              >
                Insert as small card
              </button>
            )}
            <button
              type="button"
              disabled={sel.length === 0}
              onClick={() => onPick(sel, false)}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {mode === "insert"
                ? sel.length > 1
                  ? `Insert grid of ${sel.length}`
                  : "Insert large card"
                : "Add"}
            </button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Small UI helpers ────────────────────────────────────────────────────────

const INPUT =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring";

function Card({
  title,
  icon: Icon,
  children,
}: {
  title?: string;
  icon?: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
      {title && (
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
          {Icon && <Icon className="size-4 text-muted-foreground" />}
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="mt-3 block first:mt-0">
      <span className="text-xs font-semibold text-foreground">{label}</span>
      {hint && <span className="ml-1.5 text-[11px] text-muted-foreground">{hint}</span>}
      <div className="mt-1">{children}</div>
    </label>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="mt-3 flex cursor-pointer items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors",
          checked ? "bg-primary" : "bg-muted-foreground/30",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-4 rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-4" : "translate-x-0.5",
          )}
        />
      </button>
      <span>
        <span className="flex items-center gap-1 text-sm font-medium">
          {label === "Feature on blog home" && <Star className="size-3.5 text-amber-500" />}
          {label}
        </span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

function IconBtn({
  children,
  title,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function LayoutThumb({ id }: { id: BlogLayoutId }) {
  const bar = "rounded-sm bg-muted-foreground/25";
  return (
    <div className="aspect-[4/3] w-full overflow-hidden rounded-md border border-border bg-background p-1.5">
      {id === "classic" && (
        <div className="mx-auto flex h-full w-3/4 flex-col gap-1">
          <div className="h-1/3 rounded-sm bg-sky-300/60" />
          <div className={cn(bar, "h-1.5 w-4/5")} />
          <div className={cn(bar, "h-1")} />
          <div className={cn(bar, "h-1")} />
          <div className={cn(bar, "h-1 w-2/3")} />
        </div>
      )}
      {id === "magazine" && (
        <div className="flex h-full flex-col gap-1">
          <div className="relative h-1/2 rounded-sm bg-indigo-400/70">
            <div className="absolute bottom-1 left-1 h-1.5 w-1/2 rounded-sm bg-white/90" />
          </div>
          <div className="mx-auto flex w-3/4 flex-col gap-1">
            <div className={cn(bar, "h-1")} />
            <div className={cn(bar, "h-1")} />
          </div>
        </div>
      )}
      {id === "guide" && (
        <div className="flex h-full gap-1">
          <div className="flex w-1/4 flex-col gap-0.5 rounded-sm bg-emerald-200/70 p-0.5">
            <div className="h-0.5 rounded bg-emerald-600/60" />
            <div className="h-0.5 rounded bg-emerald-600/60" />
            <div className="h-0.5 rounded bg-emerald-600/60" />
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <div className={cn(bar, "h-1.5 w-3/4")} />
            <div className={cn(bar, "h-1")} />
            <div className="h-1.5 w-1/2 rounded-sm bg-emerald-500/50" />
            <div className={cn(bar, "h-1")} />
          </div>
        </div>
      )}
      {id === "review" && (
        <div className="flex h-full gap-1">
          <div className="flex flex-1 flex-col gap-1">
            <div className="flex gap-0.5">
              <div className="h-4 flex-1 rounded-sm bg-amber-300/70" />
              <div className="h-4 flex-1 rounded-sm bg-amber-300/70" />
              <div className="h-4 flex-1 rounded-sm bg-amber-300/70" />
            </div>
            <div className={cn(bar, "h-1")} />
            <div className={cn(bar, "h-1")} />
          </div>
          <div className="w-1/4 rounded-sm bg-amber-200/70" />
        </div>
      )}
    </div>
  );
}

function move<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item as T);
  return copy;
}

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
