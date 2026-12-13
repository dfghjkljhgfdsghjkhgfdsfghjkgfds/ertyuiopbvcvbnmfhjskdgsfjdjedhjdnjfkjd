/**
 * PRODUCT FORM SCHEMA — ADS Wholesaler Admin (client-safe)
 * Shared by the product form (client validation) and upsertProduct (server
 * validation) so both enforce exactly the same rules.
 */

import { z } from "zod";
import { youtubeId } from "@/lib/youtube";

/** Blank number inputs arrive as "" — treat them as "not set" instead of 0. */
const blankToNull = (v: unknown) =>
  v === "" || v === null || v === undefined || (typeof v === "number" && Number.isNaN(v))
    ? null
    : v;
export const optionalNumber = z.preprocess(
  blankToNull,
  z.coerce.number().min(0, "Can't be negative").nullable().optional(),
);
export const optionalInt = z.preprocess(
  blankToNull,
  z.coerce.number().int("Whole numbers only").min(0, "Can't be negative").nullable().optional(),
);

const durationUnit = z.enum(["days", "months", "years"]);

export const variantRowSchema = z.object({
  /** Option name → value label */
  attributes: z.record(z.string(), z.string()),
  sku: z.string().trim().max(80).nullable().optional(),
  barcode: z.string().trim().max(80).nullable().optional(),
  price: z.coerce.number().positive("Price required"),
  compareAtPrice: optionalNumber,
  stockQty: optionalInt,
  lowStockThreshold: optionalInt,
  weightKg: optionalNumber,
  isActive: z.boolean().default(true),
  imageUrls: z.array(z.string().max(500)).max(20).default([]),
});

export const optionValueSchema = z.object({
  label: z.string().trim().min(1).max(60),
  /** Hex colour for a swatch, e.g. #000000 */
  swatch: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #1A2B3C")
    .nullable()
    .optional(),
  /** Photos shown when this value is chosen (e.g. the colour's photos) */
  imageUrls: z.array(z.string().max(500)).max(20).default([]),
});

export const attributeSchema = z.object({
  name: z.string().trim().min(1, "Option name required").max(40),
  values: z.array(optionValueSchema).min(1, "Add at least one value").max(100),
});

export const zoneRuleSchema = z
  .object({
    zoneId: z.string().min(1),
    isAvailable: z.boolean(),
    minDays: optionalInt,
    maxDays: optionalInt,
    charge: optionalNumber,
  })
  .refine((r) => r.minDays == null || r.maxDays == null || r.maxDays >= r.minDays, {
    path: ["maxDays"],
    message: "Max days must be ≥ min days",
  });

export const productSchema = z
  .object({
    id: z
      .string()
      .min(2)
      .max(500)
      .regex(/^[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?$/, "Lowercase letters, numbers, hyphens"),
    name: z.string().trim().min(1, "Product name required").max(200),
    shortDescription: z.string().max(300).optional(),
    // Rich HTML; may carry base64 images until the server moves them to Cloudinary
    longDescription: z.string().max(25_000_000).optional(),
    brandId: z.string().nullable().optional(),
    sku: z.string().trim().max(80).nullable().optional(),
    categoryId: z.string().min(1, "Category required"),
    additionalCategoryIds: z.array(z.string()).max(50).default([]),
    subcategoryId: z.string().nullable().optional(),
    // Pricing
    compareAtPrice: optionalNumber,
    price: z.coerce
      .number({ invalid_type_error: "Price required" })
      .positive("Price must be above 0"),
    // Inventory
    stockQty: optionalInt,
    trackInventory: z.boolean().optional(),
    allowBackorder: z.boolean().optional(),
    lowStockThreshold: optionalInt,
    // Display
    badgeTone: z.enum(["sale", "new", "off", "hot", "custom", ""]).optional(),
    badgeLabel: z.string().max(30).nullable().optional(),
    /** Background colour for a custom badge */
    badgeColor: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i, "Pick a colour")
      .nullable()
      .optional()
      .or(z.literal("")),
    isPublished: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    // Delivery & shipping
    /** Weight of one unit (kg) */
    weightKg: optionalNumber,
    /** Weight of the whole product / pack (kg) */
    packageWeightKg: optionalNumber,
    shippingChargeType: z.enum(["standard", "custom", "free"]),
    deliveryMode: z.enum(["default", "custom"]),
    processingDays: optionalInt,
    zoneRules: z.array(zoneRuleSchema).max(200).optional(),
    // Returns
    returnMode: z.enum(["inherit", "policy", "custom"]),
    returnPolicyId: z.string().nullable().optional(),
    returnCustomDays: optionalInt,
    returnCustomNote: z.string().trim().max(1000).nullable().optional(),
    /** What the customer can get for a return */
    returnResolution: z.enum(["refund", "exchange", "both"]).optional(),
    // Warranty & guarantee
    warrantyType: z.enum(["none", "seller", "brand", "custom"]),
    warrantyDuration: optionalInt,
    warrantyUnit: durationUnit.nullable().optional(),
    warrantyTerms: z.string().trim().max(2000).nullable().optional(),
    guaranteeType: z.enum(["none", "available", "custom"]),
    guaranteeDuration: optionalInt,
    guaranteeUnit: durationUnit.nullable().optional(),
    guaranteeTerms: z.string().trim().max(2000).nullable().optional(),
    // Expiry
    expiryMode: z.enum(["none", "fixed", "shelf_life"]),
    expiryDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
      .nullable()
      .optional()
      .or(z.literal("")),
    shelfLifeValue: optionalInt,
    shelfLifeUnit: durationUnit.nullable().optional(),
    showExpiry: z.boolean().optional(),
    // Tags
    tagsRaw: z.string().optional(),
    // YouTube videos — one link per line
    videoUrlsRaw: z
      .string()
      .max(5000)
      .optional()
      .superRefine((v, ctx) => {
        const bad = (v ?? "")
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l && !youtubeId(l));
        if (bad.length > 0)
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Not a YouTube link: ${bad[0]}`,
          });
      }),
    // SEO
    seoTitle: z.string().max(80).nullable().optional(),
    seoDescription: z.string().max(200).nullable().optional(),
    seoKeywords: z.string().max(300).nullable().optional(),
    // Listing: show each value of this option (slug, e.g. "colour") as its own card
    splitVariantsBy: z.string().max(60).nullable().optional(),
    // Homepage placement
    sectionIds: z.array(z.string()).optional(),
    // Variants — any number of option types (Colour, Storage, RAM, …)
    attributes: z.array(attributeSchema).max(20).optional(),
    variants: z.array(variantRowSchema).max(1000).optional(),
    // Images
    primaryImageUrl: z.string().nullable().optional(),
    // Product page gallery order (photos + videos)
    mediaOrder: z.array(z.string().max(1200)).max(120).optional(),
    galleryImageUrls: z.array(z.string()).optional(),
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });

    // Options: unique names, unique values per option
    const names = (v.attributes ?? []).map((a) => a.name.trim().toLowerCase());
    if (new Set(names).size !== names.length) issue("attributes", "Two options have the same name");
    (v.attributes ?? []).forEach((a) => {
      const vals = a.values.map((x) => x.label.trim().toLowerCase());
      if (new Set(vals).size !== vals.length)
        issue("attributes", `“${a.name}” has duplicate values`);
    });

    // Variants: real combinations only, no duplicates, unique SKUs
    const attrs = v.attributes ?? [];
    const seen = new Set<string>();
    const skus = new Set<string>();
    for (const row of v.variants ?? []) {
      for (const a of attrs) {
        const val = row.attributes[a.name];
        if (!val || !a.values.some((x) => x.label === val)) {
          issue("variants", `Every variant needs a valid “${a.name}” value`);
          return;
        }
      }
      const key = attrs.map((a) => row.attributes[a.name]).join("¦");
      if (seen.has(key)) issue("variants", `Duplicate combination: ${key.replace(/¦/g, " / ")}`);
      seen.add(key);
      if (row.sku) {
        const k = row.sku.toLowerCase();
        if (skus.has(k)) issue("variants", `SKU “${row.sku}” is used twice`);
        skus.add(k);
      }
      if (row.compareAtPrice != null && row.compareAtPrice > 0 && row.compareAtPrice < row.price) {
        issue("variants", "A variant's MRP is lower than its price");
      }
    }
    if (v.sku && skus.has(v.sku.toLowerCase()))
      issue("sku", "Product SKU is also used by a variant");
    if (attrs.length > 0 && (v.variants ?? []).length === 0) {
      issue("variants", "Generate or add at least one variant, or remove the options");
    }

    // Pricing
    if (v.compareAtPrice != null && v.compareAtPrice > 0 && v.compareAtPrice < v.price) {
      issue("compareAtPrice", "MRP should be higher than the selling price");
    }

    // Badge
    if (v.badgeTone === "custom" && !v.badgeLabel?.trim()) {
      issue("badgeLabel", "Type the text for your custom badge");
    }

    // Delivery
    if (
      v.deliveryMode === "custom" &&
      v.shippingChargeType !== "standard" &&
      !(v.zoneRules ?? []).some((r) => r.minDays != null)
    ) {
      issue("zoneRules", "Enter delivery days for at least one zone, or use the zone defaults");
    }
    if (v.shippingChargeType === "custom" && !(v.zoneRules ?? []).some((r) => r.charge != null)) {
      issue("zoneRules", "Enter a delivery charge for at least one zone, or pick Standard / Free");
    }

    // Returns
    if (v.returnMode === "policy" && !v.returnPolicyId)
      issue("returnPolicyId", "Choose a return policy");
    if (v.returnMode === "custom" && v.returnCustomDays == null) {
      issue("returnCustomDays", "Enter the return period (0 = no returns)");
    }

    // Warranty / guarantee
    if (v.warrantyType !== "none" && (!v.warrantyDuration || !v.warrantyUnit)) {
      issue("warrantyDuration", "Enter the warranty period");
    }
    if (v.guaranteeType !== "none" && (!v.guaranteeDuration || !v.guaranteeUnit)) {
      issue("guaranteeDuration", "Enter the guarantee period");
    }

    // Expiry
    if (v.expiryMode === "fixed" && !v.expiryDate) issue("expiryDate", "Pick the expiry date");
    if (v.expiryMode === "shelf_life" && (!v.shelfLifeValue || !v.shelfLifeUnit)) {
      issue("shelfLifeValue", "Enter the shelf life");
    }
  });

export type ProductValues = z.infer<typeof productSchema>;
export type VariantRow = z.infer<typeof variantRowSchema>;
export type AttributeValues = z.infer<typeof attributeSchema>;
export type ZoneRuleValues = z.infer<typeof zoneRuleSchema>;

export const slugify = (v: string) =>
  v
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "option";
