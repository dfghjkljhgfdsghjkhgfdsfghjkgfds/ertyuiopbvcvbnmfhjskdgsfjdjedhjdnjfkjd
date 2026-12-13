/**
 * PRODUCT JSON IMPORT / EXPORT (SERVER ONLY) — ADS Wholesaler Admin
 * ─────────────────────────────────────────────────────────────────────────────
 * One JSON format controls everything about a product, and export produces the
 * same format, so you can: export → edit in any editor / ChatGPT → import.
 *
 *  • Modes: "upsert" (default: create new, update existing), "create", "update"
 *  • Each product is validated on its own — one bad row never blocks the rest
 *  • Brands / categories / subcategories / homepage sections can be given by
 *    name, slug or id; with createMissing they are created automatically
 *  • Updates are partial: only fields present in the JSON change. Arrays that
 *    are present (images, specifications, variants, tags…) replace the old list
 *  • dryRun: run every check and report what would happen, write nothing
 *
 * Friendly aliases are accepted (category, brand, images, description, stock,
 * mrp, …) — see normalizeItem().
 */

import { z } from "zod";

// ─── Public types ───────────────────────────────────────────────────────────

export type ImportMode = "upsert" | "create" | "update";
export type PublishChoice = "json" | "draft" | "publish";

export type ImportOptions = {
  mode: ImportMode;
  /** "json" = use each product's isPublished (new products default to draft) */
  publish: PublishChoice;
  /** Create brands / categories / subcategories that don't exist yet */
  createMissing: boolean;
  dryRun: boolean;
};

export type ImportRowResult = {
  index: number;
  id: string | null;
  name: string;
  action: "created" | "updated" | "would-create" | "would-update" | "skipped" | "failed";
  errors: string[];
  warnings: string[];
};

// ─── Helpers ────────────────────────────────────────────────────────────────

const slugify = (v: string) =>
  v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const titleCase = (s: string) =>
  s
    .split(/[-\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

/** "$1,250", "1250.00", 1250 → 1250 ; "", null → null */
const toNumber = (v: unknown) => {
  if (v === null || v === undefined || v === "") return v === "" ? null : v;
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/\$|usd|rs\.?|npr|,|\s/gi, ""));
    return Number.isFinite(n) ? n : v;
  }
  return v;
};
const toBool = (v: unknown) => {
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (["true", "yes", "y", "1", "on", "published"].includes(s)) return true;
    if (["false", "no", "n", "0", "off", "draft"].includes(s)) return false;
  }
  if (v === 1) return true;
  if (v === 0) return false;
  return v;
};
const toList = (v: unknown) =>
  typeof v === "string"
    ? v
        .split(/[,\n|]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : v;

const num = (opts?: { int?: boolean; min?: number }) => {
  let s = z.number({ invalid_type_error: "must be a number" });
  if (opts?.int) s = s.int("must be a whole number");
  if (opts?.min !== undefined) s = s.min(opts.min, `must be ${opts.min} or more`);
  return z.preprocess(toNumber, s.nullable());
};
const bool = () => z.preprocess(toBool, z.boolean({ invalid_type_error: "must be true or false" }));
const str = (max: number) => z.string().trim().max(max, `must be at most ${max} characters`);
const unit = z.preprocess(
  (v) => (typeof v === "string" ? v.toLowerCase().replace(/s?$/, "s") : v),
  z.enum(["days", "months", "years"]).nullable(),
);
const httpUrl = z
  .string()
  .trim()
  .refine((u) => /^https?:\/\//i.test(u) || u.startsWith("/"), "must be a full https:// link");

const imageSchema = z.union([
  httpUrl.transform((url) => ({ url, alt: "" })),
  z.object({ url: httpUrl, alt: z.string().max(200).optional().default("") }),
]);

const specListSchema = z.array(
  z.object({
    groupName: str(80).optional(),
    group: str(80).optional(),
    label: str(120).min(1),
    value: z.preprocess((v) => (v == null ? v : String(v)), str(1000).min(1)),
  }),
);

const optionSchema = z.object({
  name: str(60).min(1),
  values: z
    .array(
      z.union([
        z.preprocess((v) => String(v), str(80).min(1)).transform((label) => ({ label })),
        z.object({
          label: z.preprocess((v) => String(v), str(80).min(1)).optional(),
          value: z.preprocess((v) => (v == null ? v : String(v)), str(80)).optional(),
          swatch: z.string().max(40).nullable().optional(),
          images: z.array(httpUrl).max(20).optional(),
        }),
      ]),
    )
    .min(1, "needs at least one value"),
});

const variantSchema = z.object({
  options: z.record(z.preprocess((v) => String(v), z.string().trim().min(1))),
  price: num({ min: 0 }).optional(),
  compareAtPrice: num({ min: 0 }).optional(),
  stockQty: num({ int: true, min: 0 }).optional(),
  sku: str(80).nullable().optional(),
  barcode: str(80).nullable().optional(),
  images: z.array(httpUrl).max(20).optional(),
  isActive: bool().optional(),
  lowStockThreshold: num({ int: true, min: 0 }).optional(),
  weightKg: num({ min: 0 }).optional(),
});

/** Canonical product shape after aliases are resolved. Everything optional (partial update). */
const itemSchema = z.object({
  id: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "use lowercase letters, numbers and hyphens (e.g. 12w-led-bulb)",
    )
    .max(160)
    .optional(),
  name: str(200).min(1, "is required").optional(),
  category: z.preprocess((v) => (v == null ? v : String(v)), str(120)).optional(),
  subcategory: z
    .preprocess((v) => (v == null ? v : String(v)), str(120))
    .nullable()
    .optional(),
  additionalCategories: z
    .array(z.preprocess((v) => String(v), str(120)))
    .max(30)
    .optional(),
  brand: z
    .preprocess((v) => (v == null ? v : String(v)), str(120))
    .nullable()
    .optional(),
  sku: z
    .preprocess((v) => (v == null ? v : String(v)), str(80))
    .nullable()
    .optional(),
  price: num({ min: 0 }).optional(),
  compareAtPrice: num({ min: 0 }).optional(),
  stockQty: num({ int: true, min: 0 }).optional(),
  trackInventory: bool().optional(),
  allowBackorder: bool().optional(),
  lowStockThreshold: num({ int: true, min: 0 }).optional(),
  shortDescription: str(1000).optional(),
  longDescription: z.string().max(5_000_000).optional(),
  images: z.array(imageSchema).max(30).optional(),
  videos: z.array(z.string().trim()).max(20).optional(),
  tags: z
    .array(z.preprocess((v) => String(v), str(80)))
    .max(60)
    .optional(),
  specifications: specListSchema.max(300).optional(),
  options: z.array(optionSchema).max(5).optional(),
  variants: z.array(variantSchema).max(300).optional(),
  splitVariantsBy: z
    .preprocess((v) => (v === false || v === "" ? null : v), str(60).nullable())
    .optional(),
  sections: z
    .array(z.preprocess((v) => String(v), str(160)))
    .max(30)
    .optional(),
  isPublished: bool().optional(),
  isFeatured: bool().optional(),
  badgeTone: z.enum(["sale", "new", "off", "hot", "custom"]).nullable().optional(),
  badgeLabel: str(30).nullable().optional(),
  badgeColor: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i, "must be a colour like #e11d48")
    .nullable()
    .optional(),
  seoTitle: str(120).nullable().optional(),
  seoDescription: str(320).nullable().optional(),
  seoKeywords: str(500).nullable().optional(),
  weightKg: num({ min: 0 }).optional(),
  packageWeightKg: num({ min: 0 }).optional(),
  shippingChargeType: z.enum(["standard", "custom", "free"]).optional(),
  deliveryMode: z.enum(["default", "custom"]).optional(),
  returnMode: z.enum(["inherit", "policy", "custom"]).optional(),
  returnPolicyId: z.string().nullable().optional(),
  returnCustomDays: num({ int: true, min: 0 }).optional(),
  returnCustomNote: str(1000).nullable().optional(),
  returnResolution: z.enum(["refund", "exchange", "both"]).optional(),
  warrantyType: z.enum(["none", "seller", "brand", "custom"]).optional(),
  warrantyDuration: num({ int: true, min: 0 }).optional(),
  warrantyUnit: unit.optional(),
  warrantyTerms: str(2000).nullable().optional(),
  guaranteeType: z.enum(["none", "available", "custom"]).optional(),
  guaranteeDuration: num({ int: true, min: 0 }).optional(),
  guaranteeUnit: unit.optional(),
  guaranteeTerms: str(2000).nullable().optional(),
  expiryMode: z.enum(["none", "fixed", "shelf_life"]).optional(),
  expiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "must look like 2027-12-31")
    .nullable()
    .optional(),
  shelfLifeValue: num({ int: true, min: 0 }).optional(),
  shelfLifeUnit: unit.optional(),
  showExpiry: bool().optional(),
});
type Item = z.infer<typeof itemSchema>;

const FULFILMENT_KEYS = [
  "shippingChargeType",
  "deliveryMode",
  "allowBackorder",
  "lowStockThreshold",
  "returnMode",
  "returnPolicyId",
  "returnCustomDays",
  "returnCustomNote",
  "returnResolution",
  "warrantyType",
  "warrantyDuration",
  "warrantyUnit",
  "warrantyTerms",
  "guaranteeType",
  "guaranteeDuration",
  "guaranteeUnit",
  "guaranteeTerms",
  "expiryMode",
  "expiryDate",
  "shelfLifeValue",
  "shelfLifeUnit",
  "showExpiry",
] as const;

/**
 * Accept the many shapes people (and AI tools) write product JSON in and map
 * them onto the canonical keys of itemSchema.
 */
function normalizeItem(raw: Record<string, unknown>): Record<string, unknown> {
  const has = (k: string) => Object.prototype.hasOwnProperty.call(raw, k);
  const first = (...keys: string[]) => {
    for (const k of keys) if (has(k) && raw[k] !== undefined) return { found: true, value: raw[k] };
    return { found: false, value: undefined };
  };
  const out: Record<string, unknown> = {};
  const set = (key: string, ...aliases: string[]) => {
    const r = first(key, ...aliases);
    if (r.found) out[key] = r.value;
  };

  set("id", "slug", "productId", "handle");
  set("name", "title", "productName");
  set("category", "categoryId", "categoryName", "categorySlug");
  set("subcategory", "subcategoryId", "subcategoryName", "subcategorySlug", "subCategory");
  set("additionalCategories", "additionalCategoryIds", "extraCategories", "categories");
  set("brand", "brandId", "brandName", "brandSlug");
  set("sku", "SKU", "code", "modelNumber");
  set("price", "salePrice", "sellingPrice");
  set("compareAtPrice", "mrp", "MRP", "originalPrice", "regularPrice", "listPrice");
  set("stockQty", "stock", "quantity", "qty", "inventory");
  set("trackInventory");
  set("shortDescription", "summary", "excerpt", "shortDesc");
  set("longDescription", "description", "descriptionHtml", "body", "details", "html");
  set("videos", "videoUrls", "youtube", "youtubeUrls");
  set("tags", "keywords");
  set("sections", "homepageSections", "sectionIds");
  set("isPublished", "published", "status");
  set("isFeatured", "featured");
  set("weightKg", "weight");
  set("splitVariantsBy", "listVariantsSeparately", "splitBy", "separateCardsBy");
  set("packageWeightKg", "packageWeight", "shippingWeight");
  for (const k of [
    "badgeTone",
    "badgeLabel",
    "badgeColor",
    "seoTitle",
    "seoDescription",
    "seoKeywords",
    "options",
    "variants",
    ...FULFILMENT_KEYS,
  ])
    set(k);
  if (Array.isArray(out["categories"])) delete out["categories"];

  // tags given as a comma string
  if (typeof out["tags"] === "string") out["tags"] = toList(out["tags"]);
  if (typeof out["additionalCategories"] === "string")
    out["additionalCategories"] = toList(out["additionalCategories"]);
  if (typeof out["sections"] === "string") out["sections"] = toList(out["sections"]);
  if (typeof out["videos"] === "string") out["videos"] = toList(out["videos"]);

  // Images: images[] | imageUrl + galleryImageUrls | image | gallery
  if (
    has("images") ||
    has("imageUrl") ||
    has("image") ||
    has("galleryImageUrls") ||
    has("gallery")
  ) {
    const list: unknown[] = [];
    const primary = raw["imageUrl"] ?? raw["image"];
    if (primary) list.push(primary);
    for (const k of ["images", "galleryImageUrls", "gallery"]) {
      const v = toList(raw[k]);
      if (Array.isArray(v)) list.push(...v);
    }
    out["images"] = list.filter(Boolean);
  }

  // Nested groups
  const seo = raw["seo"];
  if (seo && typeof seo === "object") {
    const s = seo as Record<string, unknown>;
    if ("title" in s) out["seoTitle"] = s["title"];
    if ("description" in s) out["seoDescription"] = s["description"];
    if ("keywords" in s)
      out["seoKeywords"] = Array.isArray(s["keywords"]) ? s["keywords"].join(", ") : s["keywords"];
  }
  if (Array.isArray(out["seoKeywords"]))
    out["seoKeywords"] = (out["seoKeywords"] as unknown[]).join(", ");
  const badge = raw["badge"];
  if (typeof badge === "string") {
    out["badgeTone"] = "custom";
    out["badgeLabel"] = badge;
  } else if (badge && typeof badge === "object") {
    const b = badge as Record<string, unknown>;
    if ("tone" in b) out["badgeTone"] = b["tone"];
    if ("label" in b) out["badgeLabel"] = b["label"];
    if ("color" in b) out["badgeColor"] = b["color"];
  } else if (badge === null) {
    out["badgeTone"] = null;
  }
  for (const group of ["warranty", "guarantee"] as const) {
    const g = raw[group];
    if (g && typeof g === "object") {
      const o = g as Record<string, unknown>;
      if ("type" in o) out[`${group}Type`] = o["type"];
      if ("duration" in o) out[`${group}Duration`] = o["duration"];
      if ("unit" in o) out[`${group}Unit`] = o["unit"];
      if ("terms" in o) out[`${group}Terms`] = o["terms"];
    } else if (g === null || g === "none") {
      out[`${group}Type`] = "none";
    }
  }
  if (
    typeof out["isPublished"] === "string" &&
    /^(active|live)$/i.test(out["isPublished"] as string)
  )
    out["isPublished"] = true;

  // Specifications: array | {label: value} | {group: {label: value}}
  const specs = raw["specifications"] ?? raw["specs"] ?? raw["attributesTable"];
  if (specs !== undefined) {
    if (Array.isArray(specs)) {
      out["specifications"] = specs;
    } else if (specs && typeof specs === "object") {
      const list: Array<{ groupName: string; label: string; value: unknown }> = [];
      for (const [k, v] of Object.entries(specs as Record<string, unknown>)) {
        if (v && typeof v === "object" && !Array.isArray(v)) {
          for (const [l, val] of Object.entries(v as Record<string, unknown>))
            list.push({ groupName: k, label: l, value: val });
        } else {
          list.push({ groupName: "General", label: k, value: Array.isArray(v) ? v.join(", ") : v });
        }
      }
      out["specifications"] = list;
    }
  }

  // Options: [{name, values}] | {Capacity: ["150Ah", "200Ah"]}
  const options = raw["options"] ?? raw["attributes"];
  if (options !== undefined) {
    out["options"] =
      options && typeof options === "object" && !Array.isArray(options)
        ? Object.entries(options as Record<string, unknown>).map(([name, values]) => ({
            name,
            values: toList(values),
          }))
        : Array.isArray(options)
          ? (options as Array<Record<string, unknown>>).map((o) => ({
              name: o?.["name"],
              values: toList(o?.["values"] ?? o?.["options"]),
            }))
          : options;
  }
  // Variants: options | attributes | combination
  if (Array.isArray(raw["variants"])) {
    out["variants"] = (raw["variants"] as Array<Record<string, unknown>>).map((v) => {
      if (!v || typeof v !== "object") return v;
      const { attributes, combination, stock, quantity, mrp, imageUrls, image, ...rest } = v;
      return {
        ...rest,
        options: rest["options"] ?? attributes ?? combination,
        ...(rest["stockQty"] === undefined && (stock ?? quantity) !== undefined
          ? { stockQty: stock ?? quantity }
          : {}),
        ...(rest["compareAtPrice"] === undefined && mrp !== undefined
          ? { compareAtPrice: mrp }
          : {}),
        ...(rest["images"] === undefined && (imageUrls ?? image) !== undefined
          ? { images: Array.isArray(imageUrls) ? imageUrls : [imageUrls ?? image] }
          : {}),
      };
    });
  }
  if (typeof out["id"] === "string" && /[A-Z\s_]/.test(out["id"] as string))
    out["id"] = slugify(out["id"] as string);
  return out;
}

function zodMessages(err: z.ZodError): string[] {
  return err.issues.map((i) => {
    const path = i.path.join(".");
    const msg = i.code === "invalid_type" && i.received === "undefined" ? "is required" : i.message;
    return path ? `${path}: ${msg}` : msg;
  });
}

// ─── Lookups ────────────────────────────────────────────────────────────────

async function loadLookups() {
  const { db } = await import("@/lib/db/client");
  const { categories, subcategories, brands } = await import("@/lib/db/schema/catalog");
  const { featuredSections } = await import("@/lib/db/schema/homepage");
  const { isNull } = await import("drizzle-orm");
  const [cats, subs, brs, secs] = await Promise.all([
    db
      .select({ id: categories.id, slug: categories.slug, label: categories.label })
      .from(categories)
      .where(isNull(categories.deletedAt)),
    db
      .select({
        id: subcategories.id,
        slug: subcategories.slug,
        label: subcategories.label,
        parentId: subcategories.parentId,
      })
      .from(subcategories),
    db
      .select({ id: brands.id, slug: brands.slug, name: brands.name })
      .from(brands)
      .where(isNull(brands.deletedAt)),
    db
      .select({ id: featuredSections.id, heading: featuredSections.heading })
      .from(featuredSections)
      .where(isNull(featuredSections.deletedAt)),
  ]);
  const index = <T extends { id: string }>(rows: T[], keys: (r: T) => (string | null)[]) => {
    const m = new Map<string, T>();
    for (const r of rows)
      for (const k of keys(r)) {
        if (!k) continue;
        m.set(k.toLowerCase(), r);
        m.set(slugify(k), r);
      }
    return m;
  };
  return {
    cats,
    subs,
    brs,
    secs,
    catMap: index(cats, (c) => [c.id, c.slug, c.label]),
    brandMap: index(brs, (b) => [b.id, b.slug, b.name]),
    secMap: index(secs, (s) => [s.id, s.heading]),
  };
}
type Lookups = Awaited<ReturnType<typeof loadLookups>>;

const find = <T>(map: Map<string, T>, ref: string) =>
  map.get(ref.trim().toLowerCase()) ??
  map.get(slugify(ref.replace(/^replace-with-(.+)-category-id$/i, "$1")));

// ─── Import ─────────────────────────────────────────────────────────────────

export async function importProducts(
  rawItems: unknown[],
  opts: ImportOptions,
  admin: { id: string },
  baseIndex = 0,
): Promise<ImportRowResult[]> {
  const { db } = await import("@/lib/db/client");
  const { products, productImages } = await import("@/lib/db/schema/catalog");
  const { eq, inArray, or } = await import("drizzle-orm");
  const repo = await import("@/lib/db/repositories/catalog-write.repo");
  const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
  const { prepareDescriptionHtml } = await import("@/lib/rich-text.server");
  const { parseVideoLines, youtubeWatchUrl } = await import("@/lib/youtube");
  const { isUniqueViolation } = await import("@/lib/db/errors");

  const lk: Lookups = await loadLookups();
  const results: ImportRowResult[] = [];

  // Existing products referenced by id or sku in this batch
  const parsed = rawItems.map((raw) =>
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? itemSchema.safeParse(normalizeItem(raw as Record<string, unknown>))
      : null,
  );
  const refIds = parsed.flatMap((p) => (p?.success && p.data.id ? [p.data.id] : []));
  const refSkus = parsed.flatMap((p) => (p?.success && p.data.sku ? [p.data.sku] : []));
  const existingRows =
    refIds.length || refSkus.length
      ? await db
          .select({
            id: products.id,
            sku: products.sku,
            price: products.price,
            compareAtPrice: products.compareAtPrice,
            categoryId: products.categoryId,
            deletedAt: products.deletedAt,
          })
          .from(products)
          .where(
            refIds.length && refSkus.length
              ? or(inArray(products.id, refIds), inArray(products.sku, refSkus))
              : refIds.length
                ? inArray(products.id, refIds)
                : inArray(products.sku, refSkus),
          )
      : [];
  const byId = new Map(existingRows.map((r) => [r.id, r]));
  const bySku = new Map(
    existingRows.filter((r) => r.sku && !r.deletedAt).map((r) => [r.sku!.toLowerCase(), r]),
  );
  const usedIds = new Set<string>();

  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    const rawObj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const name0 = String(rawObj["name"] ?? rawObj["title"] ?? "") || `Product ${baseIndex + i + 1}`;
    const res: ImportRowResult = {
      index: baseIndex + i,
      id: null,
      name: name0,
      action: "failed",
      errors: [],
      warnings: [],
    };
    results.push(res);
    const p = parsed[i];
    if (!p) {
      res.errors.push("Each product must be a JSON object { … }.");
      continue;
    }
    if (!p.success) {
      res.errors.push(...zodMessages(p.error));
      continue;
    }
    const item: Item = p.data;

    try {
      // ── Create or update?
      let existing = item.id ? byId.get(item.id) : undefined;
      if (existing?.deletedAt) {
        if (opts.mode === "update")
          throw new Error(`Product "${item.id}" was archived — restore it first.`);
        throw new Error(`ID "${item.id}" belongs to an archived product. Use a different id.`);
      }
      if (!existing && !item.id && item.sku) existing = bySku.get(item.sku.toLowerCase());
      const isUpdate = !!existing && opts.mode !== "create";
      if (existing && opts.mode === "create") {
        throw new Error(
          `Product "${existing.id}" already exists. Choose "Create or update" to update it.`,
        );
      }
      if (!existing && opts.mode === "update") {
        res.action = "skipped";
        res.warnings.push(
          item.id
            ? `No product with id "${item.id}" — skipped (update-only mode).`
            : "No id or matching SKU — skipped (update-only mode).",
        );
        continue;
      }

      // ── Id for new products
      let id = existing?.id ?? item.id ?? (item.name ? slugify(item.name) : "");
      if (!isUpdate) {
        if (!item.name) throw new Error("name: is required for a new product");
        if (item.price == null && !item.variants?.length)
          throw new Error("price: is required for a new product");
        if (!item.category)
          throw new Error("category: is required for a new product (name, slug or id)");
        if (!id) throw new Error("Could not make an id from the name — add an id.");
        if (!item.id) {
          // Auto ids get a suffix instead of colliding
          let n = 2;
          const base = id;
          while (byId.has(id) || usedIds.has(id)) id = `${base}-${n++}`;
        }
      }
      if (usedIds.has(id)) throw new Error(`The id "${id}" appears twice in this file.`);
      usedIds.add(id);
      res.id = id;
      if (item.name) res.name = item.name;

      // ── Category / subcategory / brand / sections
      let categoryId = existing?.categoryId;
      if (item.category !== undefined) {
        const c = find(lk.catMap, item.category!);
        if (c) categoryId = c.id;
        else if (opts.createMissing) {
          const label = titleCase(item.category!.replace(/^replace-with-(.+)-category-id$/i, "$1"));
          if (opts.dryRun) {
            categoryId = `(new) ${label}`;
            res.warnings.push(`Category "${label}" will be created.`);
          } else {
            const created = await repo.dbCreateCategory({
              slug: slugify(label),
              label,
              icon: "other",
              navOrder: 50,
              isActive: true,
            });
            lk.cats.push({ id: created.id, slug: created.slug, label: created.label });
            lk.catMap
              .set(created.id.toLowerCase(), lk.cats.at(-1)!)
              .set(slugify(label), lk.cats.at(-1)!);
            categoryId = created.id;
            res.warnings.push(`Created category "${label}".`);
          }
        } else {
          throw new Error(
            `category: "${item.category}" not found. Use one of: ${lk.cats
              .map((c) => c.label)
              .slice(0, 12)
              .join(", ")}… — or tick "Create missing brands/categories".`,
          );
        }
      }

      let subcategoryId: string | null | undefined;
      if (item.subcategory === null || item.subcategory === "") subcategoryId = null;
      else if (item.subcategory !== undefined) {
        const ref = item.subcategory;
        const sub = lk.subs.find(
          (s) =>
            s.parentId === categoryId &&
            [s.id, s.slug, s.label].some(
              (k) => k.toLowerCase() === ref.toLowerCase() || slugify(k) === slugify(ref),
            ),
        );
        if (sub) subcategoryId = sub.id;
        else if (opts.createMissing && categoryId) {
          if (opts.dryRun) res.warnings.push(`Subcategory "${ref}" will be created.`);
          else {
            const created = (await repo.dbCreateSubcategory({
              parentId: categoryId,
              slug: slugify(ref),
              label: titleCase(ref),
              isActive: true,
            })) as { id: string };
            lk.subs.push({
              id: created.id,
              slug: slugify(ref),
              label: titleCase(ref),
              parentId: categoryId,
            });
            subcategoryId = created.id;
            res.warnings.push(`Created subcategory "${titleCase(ref)}".`);
          }
        } else {
          throw new Error(`subcategory: "${ref}" not found in this category.`);
        }
      } else if (isUpdate && item.category !== undefined && categoryId !== existing?.categoryId) {
        subcategoryId = null; // moved to another category
      }

      let brandId: string | null | undefined;
      if (item.brand === null || item.brand === "") brandId = null;
      else if (item.brand !== undefined) {
        const b = find(lk.brandMap, item.brand);
        if (b) brandId = b.id;
        else if (opts.createMissing) {
          const bid = slugify(item.brand);
          if (opts.dryRun) {
            brandId = bid;
            res.warnings.push(`Brand "${item.brand}" will be created.`);
          } else {
            const created = await repo.dbCreateBrand({
              id: bid,
              name: item.brand,
              shopUrl: `/shop?brand=${bid}`,
              isActive: true,
            });
            const row = { id: created.id, slug: created.slug ?? null, name: created.name };
            lk.brs.push(row);
            lk.brandMap.set(bid, row).set(item.brand.toLowerCase(), row);
            brandId = created.id;
            res.warnings.push(`Created brand "${item.brand}".`);
          }
        } else {
          throw new Error(
            `brand: "${item.brand}" not found. Use an existing brand name or tick "Create missing brands/categories".`,
          );
        }
      }

      const additionalCategoryIds = item.additionalCategories?.map((ref) => {
        const c = find(lk.catMap, ref);
        if (!c) throw new Error(`additionalCategories: "${ref}" not found.`);
        return c.id;
      });
      const sectionIds = item.sections?.map((ref) => {
        const s = find(lk.secMap, ref);
        if (!s) throw new Error(`sections: homepage section "${ref}" not found.`);
        return s.id;
      });

      // ── Variants
      let attrs:
        | Array<{
            name: string;
            slug: string;
            options: Array<{
              value: string;
              label: string;
              swatch: string | null;
              imageUrls: string[];
            }>;
          }>
        | undefined;
      let variants: Parameters<typeof repo.dbUpsertProductVariants>[1] | undefined;
      if (item.options) {
        attrs = item.options.map((o) => ({
          name: o.name,
          slug: slugify(o.name),
          options: o.values.map((v) => {
            const o = v as {
              label?: string;
              value?: string;
              swatch?: string | null;
              images?: string[];
            };
            const label = (o.label ?? o.value ?? "").trim();
            return { value: label, label, swatch: o.swatch ?? null, imageUrls: o.images ?? [] };
          }),
        }));
        const valid = new Map(
          attrs.map((a) => [
            a.slug,
            new Map(a.options.map((o) => [o.label.toLowerCase(), o.label])),
          ]),
        );
        const basePrice = item.price ?? existing?.price ?? 0;
        if (item.variants?.length) {
          variants = item.variants.map((v, vi) => {
            const combo: Record<string, string> = {};
            for (const [k, val] of Object.entries(v.options)) {
              const slug = slugify(k);
              const opt = valid.get(slug);
              if (!opt)
                throw new Error(
                  `variants.${vi}.options: "${k}" is not one of the options (${attrs!.map((a) => a.name).join(", ")}).`,
                );
              const label = opt.get(val.toLowerCase());
              if (!label)
                throw new Error(`variants.${vi}.options.${k}: "${val}" is not a value of ${k}.`);
              combo[slug] = label;
            }
            if (Object.keys(combo).length !== attrs!.length)
              throw new Error(
                `variants.${vi}: give a value for every option (${attrs!.map((a) => a.name).join(", ")}).`,
              );
            return {
              sku: v.sku || null,
              barcode: v.barcode || null,
              price: v.price ?? basePrice,
              compareAtPrice: v.compareAtPrice ?? null,
              stockQty: v.stockQty ?? null,
              lowStockThreshold: v.lowStockThreshold ?? null,
              weightKg: v.weightKg ?? null,
              isActive: v.isActive ?? true,
              imageUrls: v.images ?? [],
              attributes: combo,
            };
          });
        } else {
          // No variants listed → one variant per combination at the product price
          const combos = attrs.reduce<Record<string, string>[]>(
            (acc, a) => acc.flatMap((c) => a.options.map((o) => ({ ...c, [a.slug]: o.label }))),
            [{}],
          );
          variants = combos.map((attributes) => ({
            price: basePrice,
            stockQty: item.stockQty ?? null,
            isActive: true,
            attributes,
          }));
          res.warnings.push(`Generated ${variants.length} variants at the product price.`);
        }
      } else if (item.variants?.length) {
        throw new Error(
          'variants: also add "options" (e.g. [{"name":"Capacity","values":["150Ah","200Ah"]}]).',
        );
      }

      // ── Prices & rules
      const price =
        item.price ?? (variants?.length ? Math.min(...variants.map((v) => v.price)) : undefined);
      const effPrice = price ?? existing?.price;
      const effCompare =
        item.compareAtPrice !== undefined ? item.compareAtPrice : existing?.compareAtPrice;
      if (effCompare != null && effCompare > 0 && effPrice != null && effCompare < effPrice)
        throw new Error("compareAtPrice (MRP) must be greater than or equal to price.");
      const wt = item.warrantyType;
      if (wt && wt !== "none" && (!item.warrantyDuration || !item.warrantyUnit))
        throw new Error("warranty: duration and unit are required when warranty is on.");
      const gt = item.guaranteeType;
      if (gt && gt !== "none" && (!item.guaranteeDuration || !item.guaranteeUnit))
        throw new Error("guarantee: duration and unit are required when guarantee is on.");
      if (item.expiryMode === "fixed" && !item.expiryDate)
        throw new Error("expiryDate is required for fixed expiry.");
      if (item.expiryMode === "shelf_life" && (!item.shelfLifeValue || !item.shelfLifeUnit))
        throw new Error("shelfLifeValue and shelfLifeUnit are required for shelf-life expiry.");
      if (item.images?.some((im) => im.url.startsWith("/")))
        res.warnings.push(
          "Some image links are relative (/…) — they only work if the file is in /public.",
        );

      const videoUrls = item.videos
        ? (() => {
            const parsedV = parseVideoLines(item.videos.join("\n"));
            if (parsedV.ids.length < item.videos.length)
              res.warnings.push("Some video links are not YouTube links and were skipped.");
            return parsedV.ids.map(youtubeWatchUrl);
          })()
        : undefined;

      // One card per option value in listings: option name or slug
      let splitVariantsBy: string | null | undefined;
      if (item.splitVariantsBy === null) splitVariantsBy = null;
      else if (item.splitVariantsBy !== undefined) {
        splitVariantsBy = slugify(item.splitVariantsBy);
        if (attrs && !attrs.some((a) => a.slug === splitVariantsBy))
          throw new Error(
            `splitVariantsBy: "${item.splitVariantsBy}" is not one of the options (${attrs.map((a) => a.name).join(", ")}).`,
          );
        if (!attrs && !isUpdate)
          throw new Error(
            'splitVariantsBy: add "options" too (e.g. {"Colour": ["Black", "White"]}).',
          );
      }

      if (opts.dryRun) {
        res.action = isUpdate ? "would-update" : "would-create";
        continue;
      }

      // ── Build the write
      const discountPercent =
        effCompare && effPrice != null && effCompare > effPrice
          ? Math.round(((effCompare - effPrice) / effCompare) * 100)
          : null;
      const publish =
        opts.publish === "publish" ? true : opts.publish === "draft" ? false : item.isPublished;
      const fulfilment: Record<string, unknown> = {};
      for (const k of FULFILMENT_KEYS) if (item[k] !== undefined) fulfilment[k] = item[k];
      if (wt === "none")
        Object.assign(fulfilment, {
          warrantyDuration: null,
          warrantyUnit: null,
          warrantyTerms: null,
        });
      if (gt === "none")
        Object.assign(fulfilment, {
          guaranteeDuration: null,
          guaranteeUnit: null,
          guaranteeTerms: null,
        });
      const longDescription =
        item.longDescription !== undefined
          ? item.longDescription
            ? await prepareDescriptionHtml(item.longDescription)
            : ""
          : undefined;

      const fields = {
        ...(item.name !== undefined ? { name: item.name } : {}),
        ...(categoryId && item.category !== undefined ? { categoryId } : {}),
        ...(subcategoryId !== undefined ? { subcategoryId } : {}),
        ...(brandId !== undefined ? { brandId } : {}),
        ...(item.sku !== undefined ? { sku: item.sku || null } : {}),
        ...(price !== undefined ? { price } : {}),
        ...(item.compareAtPrice !== undefined
          ? { compareAtPrice: item.compareAtPrice || null }
          : {}),
        ...(price !== undefined || item.compareAtPrice !== undefined ? { discountPercent } : {}),
        ...(item.stockQty !== undefined ? { stockQty: item.stockQty } : {}),
        ...(item.trackInventory !== undefined ? { trackInventory: item.trackInventory } : {}),
        ...(item.shortDescription !== undefined ? { shortDescription: item.shortDescription } : {}),
        ...(longDescription !== undefined ? { longDescription } : {}),
        ...(item.weightKg !== undefined ? { weightKg: item.weightKg } : {}),
        ...(item.packageWeightKg !== undefined ? { packageWeightKg: item.packageWeightKg } : {}),
        ...(item.badgeTone !== undefined
          ? {
              badgeTone: item.badgeTone,
              badgeLabel: item.badgeTone ? (item.badgeLabel ?? null) : null,
              badgeColor: item.badgeTone === "custom" ? (item.badgeColor ?? "#e11d48") : null,
            }
          : {}),
        ...(publish !== undefined ? { isPublished: publish } : {}),
        ...(item.isFeatured !== undefined ? { isFeatured: item.isFeatured } : {}),
        ...(item.tags !== undefined ? { tags: item.tags } : {}),
        ...(videoUrls !== undefined ? { videoUrls } : {}),
        ...(item.seoTitle !== undefined ? { seoTitle: item.seoTitle || null } : {}),
        ...(item.seoDescription !== undefined
          ? { seoDescription: item.seoDescription || null }
          : {}),
        ...(item.seoKeywords !== undefined ? { seoKeywords: item.seoKeywords || null } : {}),
        ...(splitVariantsBy !== undefined ? { splitVariantsBy } : {}),
        ...(item.shippingChargeType !== undefined
          ? { freeShipping: item.shippingChargeType === "free" }
          : {}),
        ...(Object.keys(fulfilment).length ? { fulfilment } : {}),
      };

      if (isUpdate) {
        await repo.dbUpdateProduct(id, fields as Parameters<typeof repo.dbUpdateProduct>[1]);
      } else {
        await repo.dbCreateProduct({
          ...(fields as Omit<Parameters<typeof repo.dbCreateProduct>[0], "id">),
          id,
          name: item.name!,
          categoryId: categoryId!,
          price: price ?? 0,
          isPublished: publish ?? false,
          trackInventory: item.trackInventory ?? true,
          fulfilment: {
            shippingChargeType: "standard",
            deliveryMode: "default",
            returnMode: "inherit",
            returnResolution: "both",
            warrantyType: "none",
            guaranteeType: "none",
            expiryMode: "none",
            showExpiry: true,
            ...fulfilment,
          },
        } as Parameters<typeof repo.dbCreateProduct>[0]);
        byId.set(id, {
          id,
          sku: item.sku ?? null,
          price: price ?? 0,
          compareAtPrice: item.compareAtPrice ?? null,
          categoryId: categoryId!,
          deletedAt: null,
        });
      }

      // ── Related data (only when present in the JSON)
      try {
        if (additionalCategoryIds && categoryId)
          await repo.dbSetProductCategories(id, categoryId, additionalCategoryIds);
        if (sectionIds) await repo.dbSetProductSections(id, sectionIds);
        if (item.specifications)
          await repo.dbUpsertProductSpecifications(
            id,
            item.specifications.map((s) => ({
              groupName: s.groupName || s.group || "General",
              label: s.label,
              value: s.value,
            })),
          );
        if (item.images) {
          const old = await db
            .select({ id: productImages.id })
            .from(productImages)
            .where(eq(productImages.productId, id));
          for (const o of old) await repo.dbDeleteProductImage(o.id);
          for (let k = 0; k < item.images.length; k++) {
            const im = item.images[k]!;
            await repo.dbAddProductImage({
              productId: id,
              url: im.url,
              alt: im.alt || item.name || name0,
              isPrimary: k === 0,
              sortOrder: k,
            });
          }
          if (isUpdate) await repo.dbUpdateProduct(id, { mediaOrder: [] });
        }
        if (attrs && variants) {
          await repo.dbUpsertProductAttributes(id, attrs);
          await repo.dbUpsertProductVariants(id, variants);
        }
      } catch (err) {
        const msg = isUniqueViolation(err)
          ? "a variant SKU is already used by another product"
          : err instanceof Error
            ? err.message
            : "unknown error";
        throw new Error(
          `Product ${isUpdate ? "updated" : "created"}, but saving extras failed: ${msg}`,
        );
      }

      res.action = isUpdate ? "updated" : "created";
      await writeAuditLog({
        userId: admin.id,
        action: isUpdate ? "update" : "create",
        resource: "products",
        resourceId: id,
        newValue: { jsonImport: true, fields: Object.keys(item) },
      });
    } catch (err) {
      res.action = "failed";
      const { isUniqueViolation: uv } = await import("@/lib/db/errors");
      res.errors.push(
        uv(err)
          ? "SKU or id is already used by another product."
          : err instanceof Error
            ? err.message
            : "Import failed",
      );
    }
  }

  return results;
}

// ─── Export ─────────────────────────────────────────────────────────────────

export async function exportProducts(ids: string[] | null) {
  const { db } = await import("@/lib/db/client");
  const cat = await import("@/lib/db/schema/catalog");
  const { featuredSections } = await import("@/lib/db/schema/homepage");
  const { and, asc, inArray, isNull } = await import("drizzle-orm");
  const lk = await loadLookups();

  const rows = await db
    .select()
    .from(cat.products)
    .where(and(isNull(cat.products.deletedAt), ids ? inArray(cat.products.id, ids) : undefined))
    .orderBy(asc(cat.products.name));
  const pids = rows.map((r) => r.id);
  if (!pids.length) return [];

  const [imgs, specs, attrRows, varRows, extraCats, secs] = await Promise.all([
    db
      .select()
      .from(cat.productImages)
      .where(inArray(cat.productImages.productId, pids))
      .orderBy(asc(cat.productImages.sortOrder)),
    db
      .select()
      .from(cat.productSpecifications)
      .where(inArray(cat.productSpecifications.productId, pids))
      .orderBy(asc(cat.productSpecifications.sortOrder)),
    db
      .select()
      .from(cat.productAttributes)
      .where(inArray(cat.productAttributes.productId, pids))
      .orderBy(asc(cat.productAttributes.sortOrder)),
    db
      .select()
      .from(cat.productVariants)
      .where(
        and(inArray(cat.productVariants.productId, pids), isNull(cat.productVariants.deletedAt)),
      )
      .orderBy(asc(cat.productVariants.sortOrder)),
    db.select().from(cat.productCategories).where(inArray(cat.productCategories.productId, pids)),
    db
      .select({
        id: featuredSections.id,
        heading: featuredSections.heading,
        productIds: featuredSections.productIds,
      })
      .from(featuredSections)
      .where(isNull(featuredSections.deletedAt)),
  ]);
  const optRows = attrRows.length
    ? await db
        .select()
        .from(cat.attributeOptions)
        .where(
          inArray(
            cat.attributeOptions.attributeId,
            attrRows.map((a) => a.id),
          ),
        )
        .orderBy(asc(cat.attributeOptions.sortOrder))
    : [];

  const group = <T, K extends keyof T>(list: T[], key: K) => {
    const m = new Map<unknown, T[]>();
    for (const r of list) m.set(r[key], [...(m.get(r[key]) ?? []), r]);
    return m;
  };
  const imgBy = group(imgs, "productId");
  const specBy = group(specs, "productId");
  const attrBy = group(attrRows, "productId");
  const optBy = group(optRows, "attributeId");
  const varBy = group(varRows, "productId");
  const extraBy = group(extraCats, "productId");
  const json = <T>(s: string | null | undefined, fb: T): T => {
    try {
      return s ? (JSON.parse(s) as T) : fb;
    } catch {
      return fb;
    }
  };
  const catSlug = (id: string | null) => lk.cats.find((c) => c.id === id)?.slug ?? id;
  const secIdsOf = (pid: string) =>
    secs.filter((s) => json<string[]>(s.productIds, []).includes(pid)).map((s) => s.heading);

  return rows.map((r) => {
    const attrs = attrBy.get(r.id) ?? [];
    const slugToName = new Map(attrs.map((a) => [a.slug, a.name]));
    const images = (imgBy.get(r.id) ?? []).sort(
      (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder,
    );
    const warrantyOn = r.warrantyType && r.warrantyType !== "none";
    const guaranteeOn = r.guaranteeType && r.guaranteeType !== "none";
    return {
      id: r.id,
      name: r.name,
      category: catSlug(r.categoryId),
      subcategory: lk.subs.find((s) => s.id === r.subcategoryId)?.slug ?? null,
      additionalCategories: (extraBy.get(r.id) ?? []).map((c) => catSlug(c.categoryId)),
      brand: lk.brs.find((b) => b.id === r.brandId)?.name ?? null,
      sku: r.sku,
      price: r.price,
      compareAtPrice: r.compareAtPrice,
      stockQty: r.stockQty,
      trackInventory: r.trackInventory,
      isPublished: r.isPublished,
      isFeatured: r.isFeatured,
      shortDescription: r.shortDescription,
      longDescription: r.longDescription,
      images: images.map((im) =>
        im.alt && im.alt !== r.name ? { url: im.url, alt: im.alt } : im.url,
      ),
      videos: json<string[]>(r.videoUrls as string | null, []),
      tags: json<string[]>(r.tags as string | null, []),
      specifications: (specBy.get(r.id) ?? []).map((s) => ({
        groupName: s.groupName,
        label: s.label,
        value: s.value,
      })),
      ...(attrs.length
        ? {
            options: attrs.map((a) => ({
              name: a.name,
              values: (optBy.get(a.id) ?? []).map((o) => {
                const imgsO = json<string[]>(o.imageUrls, []);
                return o.swatch || imgsO.length
                  ? {
                      label: o.label,
                      ...(o.swatch ? { swatch: o.swatch } : {}),
                      ...(imgsO.length ? { images: imgsO } : {}),
                    }
                  : o.label;
              }),
            })),
            variants: (varBy.get(r.id) ?? []).map((v) => ({
              options: Object.fromEntries(
                Object.entries(json<Record<string, string>>(v.attributes, {})).map(([k, val]) => [
                  slugToName.get(k) ?? k,
                  val,
                ]),
              ),
              price: v.price,
              compareAtPrice: v.compareAtPrice,
              stockQty: v.stockQty,
              sku: v.sku,
              ...(v.barcode ? { barcode: v.barcode } : {}),
              ...(json<string[]>(v.imageUrls, []).length
                ? { images: json<string[]>(v.imageUrls, []) }
                : {}),
              isActive: v.isActive,
            })),
          }
        : {}),
      sections: secIdsOf(r.id),
      splitVariantsBy: r.splitVariantsBy
        ? (slugToName.get(r.splitVariantsBy) ?? r.splitVariantsBy)
        : null,
      badge: r.badgeTone ? { tone: r.badgeTone, label: r.badgeLabel, color: r.badgeColor } : null,
      seo: { title: r.seoTitle, description: r.seoDescription, keywords: r.seoKeywords },
      weightKg: r.weightKg,
      packageWeightKg: r.packageWeightKg,
      shippingChargeType: r.shippingChargeType,
      deliveryMode: r.deliveryMode,
      allowBackorder: r.allowBackorder,
      lowStockThreshold: r.lowStockThreshold,
      returnMode: r.returnMode,
      returnPolicyId: r.returnPolicyId,
      returnCustomDays: r.returnCustomDays,
      returnCustomNote: r.returnCustomNote,
      returnResolution: r.returnResolution,
      warranty: warrantyOn
        ? {
            type: r.warrantyType,
            duration: r.warrantyDuration,
            unit: r.warrantyUnit,
            terms: r.warrantyTerms,
          }
        : null,
      guarantee: guaranteeOn
        ? {
            type: r.guaranteeType,
            duration: r.guaranteeDuration,
            unit: r.guaranteeUnit,
            terms: r.guaranteeTerms,
          }
        : null,
      expiryMode: r.expiryMode,
      expiryDate: r.expiryDate,
      shelfLifeValue: r.shelfLifeValue,
      shelfLifeUnit: r.shelfLifeUnit,
      showExpiry: r.showExpiry,
    };
  });
}
