/**
 * BLOG HELPERS — Battery Mandu (client + server safe, no DB imports)
 * ─────────────────────────────────────────────────────────────────────────────
 *  • Types shared by the storefront and the admin editor
 *  • Product shortcodes:   [[product:ID]]   [[products:ID1,ID2,ID3]]
 *    The editor inserts them on their own line; the post page renders them as
 *    live product cards (price / stock / add-to-cart always current).
 *  • Heading ids + table of contents, reading time, plain-text helpers
 *  • analyzeSeo(): the on-page checklist shown in the editor (Yoast-style)
 */

import { sanitizeHtml } from "@shared/utils/sanitize-html";

export const BLOG_LAYOUT_OPTIONS = [
  {
    id: "classic",
    label: "Classic article",
    hint: "Clean single column with cover image. Good for news & tips.",
  },
  {
    id: "magazine",
    label: "Magazine",
    hint: "Full-width cover with the title on it, large first letter. Good for stories.",
  },
  {
    id: "guide",
    label: "Buying guide",
    hint: "Sticky table of contents + numbered sections. Good for long how-to guides.",
  },
  {
    id: "review",
    label: "Product review / Top picks",
    hint: "Products shown at the top and in a sticky sidebar. Good for 'best X' lists.",
  },
] as const;

export type BlogLayoutId = (typeof BLOG_LAYOUT_OPTIONS)[number]["id"];

export const BLOG_CATEGORIES = [
  "Buying Guides",
  "Inverters & UPS",
  "Batteries",
  "Solar & Lithium",
  "Lighting",
  "Tips & How-to",
  "News & Offers",
] as const;

export type BlogFaq = { q: string; a: string };

/** A post as the storefront sees it (JSON columns already parsed). */
export type BlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  coverAlt: string;
  layout: BlogLayoutId;
  category: string;
  tags: string[];
  authorName: string;
  productIds: string[];
  faq: BlogFaq[];
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  noindex: boolean;
  status: "draft" | "published";
  isFeatured: boolean;
  readingMinutes: number;
  views: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** List-card subset (no body) */
export type BlogPostSummary = Pick<
  BlogPost,
  | "id"
  | "slug"
  | "title"
  | "excerpt"
  | "coverImage"
  | "coverAlt"
  | "category"
  | "authorName"
  | "readingMinutes"
  | "publishedAt"
  | "updatedAt"
  | "isFeatured"
  | "layout"
>;

export function parseJsonArray<T>(raw: string | null | undefined): T[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? (v as T[]) : [];
  } catch {
    return [];
  }
}

export function slugifyTitle(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 90)
    .replace(/-+$/, "");
}

export function blogCategorySlug(category: string): string {
  return slugifyTitle(category) || "general";
}

// ─── Text helpers ───────────────────────────────────────────────────────────

const SHORTCODE_RE = /\[\[(products?):([^\]]*)\]\]/g;

export function htmlToText(html: string): string {
  return html
    .replace(SHORTCODE_RE, " ")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

export function wordCount(html: string): number {
  const t = htmlToText(html);
  return t ? t.split(/\s+/).filter(Boolean).length : 0;
}

/** ~200 words per minute, minimum 1 */
export function readingMinutes(html: string): number {
  return Math.max(1, Math.round(wordCount(html) / 200));
}

/** Product ids referenced by shortcodes in the body, in order, unique. */
export function shortcodeProductIds(html: string): string[] {
  const ids: string[] = [];
  for (const m of html.matchAll(SHORTCODE_RE)) {
    for (const id of m[2]!.split(",")) {
      const clean = id.trim();
      if (clean && !ids.includes(clean)) ids.push(clean);
    }
  }
  return ids;
}

// ─── Rendering: segments + table of contents ────────────────────────────────

export type BlogSegment =
  | { kind: "html"; html: string }
  | { kind: "products"; ids: string[]; single: boolean };

export type TocItem = { id: string; text: string; level: 2 | 3 };

/**
 * Sanitizes the body, gives every h2/h3 a stable id (for the table of contents
 * and "#jump" links) and splits it at product shortcodes.
 */
export function prepareBlogBody(html: string): { segments: BlogSegment[]; toc: TocItem[] } {
  const clean = sanitizeHtml(html || "");
  const toc: TocItem[] = [];
  const used = new Map<string, number>();

  const withIds = clean.replace(
    /<h([23])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi,
    (_all, lvl: string, attrs: string | undefined, inner: string) => {
      const text = htmlToText(inner);
      let id = slugifyTitle(text) || "section";
      const n = used.get(id) ?? 0;
      used.set(id, n + 1);
      if (n) id = `${id}-${n + 1}`;
      if (text) toc.push({ id, text, level: lvl === "2" ? 2 : 3 });
      return `<h${lvl}${attrs ?? ""} id="${id}">${inner}</h${lvl}>`;
    },
  );

  const segments: BlogSegment[] = [];
  // A shortcode alone in its paragraph swallows the <p>; inline ones split the text.
  const re = /<p[^>]*>\s*(\[\[(products?):([^\]]*)\]\])\s*<\/p>|\[\[(products?):([^\]]*)\]\]/gi;
  let last = 0;
  for (const m of withIds.matchAll(re)) {
    const before = withIds.slice(last, m.index);
    if (before.trim()) segments.push({ kind: "html", html: before });
    const kind = (m[2] ?? m[4] ?? "product").toLowerCase();
    const ids = (m[3] ?? m[5] ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.length) segments.push({ kind: "products", ids, single: kind === "product" });
    last = (m.index ?? 0) + m[0].length;
  }
  const rest = withIds.slice(last);
  if (rest.trim()) segments.push({ kind: "html", html: rest });
  return { segments, toc };
}

// ─── SEO analysis (editor checklist) ────────────────────────────────────────

export type SeoCheck = {
  id: string;
  label: string;
  status: "good" | "ok" | "bad";
  tip: string;
};

export type SeoInput = {
  title: string;
  seoTitle: string;
  seoDescription: string;
  excerpt: string;
  slug: string;
  focusKeyword: string;
  content: string;
  coverImage: string;
  coverAlt: string;
  productCount: number;
  faqCount: number;
  storeName: string;
};

const has = (hay: string, needle: string) =>
  !!needle && hay.toLowerCase().includes(needle.toLowerCase());

export function effectiveSeoTitle(i: Pick<SeoInput, "title" | "seoTitle" | "storeName">) {
  return i.seoTitle.trim() || `${i.title.trim()} | ${i.storeName}`;
}
export function effectiveSeoDescription(
  i: Pick<SeoInput, "seoDescription" | "excerpt" | "content">,
) {
  const d = i.seoDescription.trim() || i.excerpt.trim() || htmlToText(i.content).slice(0, 160);
  return d.length > 160 ? `${d.slice(0, 157).trimEnd()}…` : d;
}

export function analyzeSeo(i: SeoInput): { score: number; checks: SeoCheck[] } {
  const kw = i.focusKeyword.trim();
  const title = effectiveSeoTitle(i);
  const desc = effectiveSeoDescription(i);
  const text = htmlToText(i.content);
  const words = text ? text.split(/\s+/).length : 0;
  const firstPara = text.split("\n").find((l) => l.trim().length > 30) ?? text.slice(0, 300);
  const h2s = [...i.content.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => htmlToText(m[1]!));
  const imgs = [...i.content.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const imgsNoAlt = imgs.filter((t) => !/\salt="[^"]+"/i.test(t)).length;
  const links = [...i.content.matchAll(/<a\b[^>]*href="([^"]+)"/gi)].map((m) => m[1]!);
  const internal = links.filter((h) => h.startsWith("/") || /batterymandu\.com/i.test(h)).length;
  const kwCount = kw
    ? (text.toLowerCase().match(new RegExp(kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ?? [])
        .length
    : 0;
  const density = words ? (kwCount / words) * 100 : 0;

  const c = (id: string, label: string, status: SeoCheck["status"], tip: string): SeoCheck => ({
    id,
    label,
    status,
    tip,
  });

  const checks: SeoCheck[] = [
    kw
      ? c("kw", "Focus keyword set", "good", `Optimising for “${kw}”.`)
      : c("kw", "Focus keyword set", "bad", "Add the main search phrase, e.g. “best inverter for home in Nepal”."),
    c(
      "title-len",
      "SEO title length",
      title.length >= 35 && title.length <= 62 ? "good" : title.length < 25 || title.length > 70 ? "bad" : "ok",
      `${title.length} characters — aim for 35–60 so Google shows it fully.`,
    ),
    c(
      "kw-title",
      "Keyword in SEO title",
      !kw ? "bad" : has(title, kw) ? (title.toLowerCase().indexOf(kw.toLowerCase()) < 25 ? "good" : "ok") : "bad",
      "Put the focus keyword in the title, ideally near the start.",
    ),
    c(
      "desc-len",
      "Meta description length",
      desc.length >= 120 && desc.length <= 160 ? "good" : desc.length >= 70 ? "ok" : "bad",
      `${desc.length} characters — aim for 120–160 and make it make people click.`,
    ),
    c("kw-desc", "Keyword in meta description", has(desc, kw) ? "good" : "bad", "Mention the keyword once in the description."),
    c(
      "kw-slug",
      "Keyword in URL",
      kw && i.slug.includes(slugifyTitle(kw)) ? "good" : kw && slugifyTitle(kw).split("-").some((w) => w.length > 3 && i.slug.includes(w)) ? "ok" : "bad",
      "Short URL with the keyword, e.g. /blog/best-inverter-for-home-nepal",
    ),
    c("kw-intro", "Keyword in first paragraph", has(firstPara, kw) ? "good" : "bad", "Use the keyword in the opening 1–2 sentences."),
    c(
      "kw-h2",
      "Keyword in a sub-heading (H2)",
      h2s.some((h) => has(h, kw)) ? "good" : h2s.length ? "ok" : "bad",
      h2s.length ? "Use the keyword (or a variation) in at least one H2." : "Split the post with H2 headings (Heading 2 in the toolbar).",
    ),
    c(
      "length",
      "Content length",
      words >= 900 ? "good" : words >= 500 ? "ok" : "bad",
      `${words} words — guides that rank usually have 900+ words of useful detail.`,
    ),
    c(
      "density",
      "Keyword usage",
      !kw ? "bad" : density >= 0.4 && density <= 2.5 ? "good" : kwCount > 0 ? "ok" : "bad",
      kw ? `Used ${kwCount}× (${density.toFixed(1)}%). Natural use of 0.5–2% is ideal — don't stuff.` : "Set a focus keyword first.",
    ),
    c(
      "headings",
      "Structure with headings",
      h2s.length >= 3 ? "good" : h2s.length >= 1 ? "ok" : "bad",
      `${h2s.length} H2 headings — 3+ make the post easy to skim and can win featured snippets.`,
    ),
    c(
      "cover",
      "Cover image with alt text",
      i.coverImage && i.coverAlt.trim() ? "good" : i.coverImage ? "ok" : "bad",
      i.coverImage ? "Describe the cover in the alt text (helps Google Images)." : "Add a cover image — it is used on Google, Facebook and WhatsApp previews.",
    ),
    c(
      "img-alt",
      "Images have alt text",
      imgs.length === 0 ? "ok" : imgsNoAlt === 0 ? "good" : "bad",
      imgs.length === 0 ? "Add a photo or two inside the article." : `${imgsNoAlt} of ${imgs.length} images have no alt text.`,
    ),
    c(
      "links",
      "Internal links",
      internal >= 2 ? "good" : internal === 1 ? "ok" : "bad",
      "Link to 2+ category, product or blog pages (e.g. /shop?cat=inverter).",
    ),
    c(
      "products",
      "Products embedded",
      i.productCount >= 1 ? "good" : "ok",
      i.productCount ? `${i.productCount} product(s) — readers can buy straight from the post.` : "Insert the products you mention so readers can buy them.",
    ),
    c(
      "faq",
      "FAQ section",
      i.faqCount >= 3 ? "good" : i.faqCount > 0 ? "ok" : "ok",
      i.faqCount ? `${i.faqCount} questions (shown on the page + FAQ schema).` : "Answer 3–5 common questions people search for.",
    ),
  ];

  const pts = checks.reduce((s, ch) => s + (ch.status === "good" ? 2 : ch.status === "ok" ? 1 : 0), 0);
  return { score: Math.round((pts / (checks.length * 2)) * 100), checks };
}
