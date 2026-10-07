/**
 * STORE SETTINGS SCHEMA — LightMart (client-safe)
 * ─────────────────────────────────────────────────────────────────────────────
 * Every key the admin settings pages may write, with its validator. The server
 * rejects unknown keys, so a page can only change what is declared here.
 * Keys match the ones read by dbGetStoreConfig (settings.repo.ts).
 */

import { z } from "zod";

const text = (max: number) => z.string().trim().max(max).nullable();
const url = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(https?:\/\/|\/)/.test(v), "Must start with https:// or /")
  .nullable();
const money = z.number().min(0).max(10_000_000).nullable();
<<<<<<< HEAD
const days = z.number().int().min(0).max(60);
=======
const days = z.number().int().min(0).max(365);
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b

export const SETTINGS_SCHEMA = {
  // General
  "store.name": z.string().trim().min(1, "Store name is required").max(80),
  "store.tagline": z.string().trim().max(160),
  "store.logoPath": z.string().trim().max(500),
  "store.siteUrl": z.string().trim().url("Enter a full URL like https://example.com"),
  "store.locale": z.string().trim().min(2).max(20),
<<<<<<< HEAD
  "store.timezone": z
    .string()
    .trim()
    .refine((v) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    }, "Unknown time zone (use e.g. Asia/Kathmandu)"),
=======
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  "currency.code": z.string().trim().length(3, "Use a 3-letter code like NPR"),
  "currency.symbol": z.string().trim().min(1).max(6),
  "currency.position": z.enum(["prefix", "suffix"]),
  "contact.email": z.string().trim().email("Enter a valid email").nullable().or(z.literal("")),
  "contact.phone": text(40),
  "contact.address": text(300),
  "social.facebook": url,
  "social.instagram": url,
  "social.twitter": url,
  "social.youtube": url,
  "social.whatsapp": url,
  "display.productsPerPage": z.number().int().min(4).max(100),
  "display.relatedProductsCount": z.number().int().min(0).max(24),
  "display.lowStockThreshold": z.number().int().min(0).max(1000).nullable(),
  // Shipping
  "shipping.freeThreshold": money,
<<<<<<< HEAD
  "shipping.processingDays": days,
  "shipping.cutoffHour": z.number().int().min(0).max(23).nullable(),
  "shipping.nonWorkingDays": z
    .array(z.number().int().min(0).max(6))
    .max(6, "At least one weekday must be a working day"),
  "shipping.holidays": z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD dates"))
    .max(366),
  "shipping.estimateDisplay": z.enum(["range", "date"]),
  "shipping.cartRule": z.enum(["highest", "sum", "per_item"]),
  // Reviews
  "reviews.requireLogin": z.boolean(),
  "reviews.requirePurchase": z.boolean(),
  "reviews.autoApprove": z.boolean(),
  "reviews.allowPhotos": z.boolean(),
  "reviews.maxPhotos": z.number().int().min(1).max(10),
=======
  "shipping.defaultCost": money,
  "shipping.deliveryMinDays": days,
  "shipping.deliveryMaxDays": days,
  "shipping.returnDays": days,
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  // Tax
  "tax.pricesIncludeTax": z.boolean(),
  "tax.defaultRate": z.number().min(0).max(1).nullable(),
  "tax.label": z.string().trim().min(1).max(20),
  "tax.registrationNumber": text(40),
  // Payments
  "payments.cod.enabled": z.boolean(),
  "payments.cod.label": z.string().trim().min(1).max(60),
  "payments.cod.description": z.string().trim().max(200),
  "payments.bankTransfer.enabled": z.boolean(),
  "payments.bankTransfer.label": z.string().trim().min(1).max(60),
  "payments.bankTransfer.description": z.string().trim().max(200),
  "payments.bankTransfer.instructions": z.string().trim().max(1000),
  // SEO
  "seo.metaTitle": text(70),
  "seo.metaDescription": text(170),
  "seo.keywords": text(500),
  "seo.ogImageUrl": url,
  "seo.allowIndexing": z.boolean(),
  "seo.googleVerification": text(120),
} as const;

export type SettingsKey = keyof typeof SETTINGS_SCHEMA;

/** Validates a partial map of settings; returns field errors keyed by setting key. */
export function validateSettings(
  values: Record<string, unknown>,
): { ok: true; data: Record<string, unknown> } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    const schema = SETTINGS_SCHEMA[key as SettingsKey] as z.ZodTypeAny | undefined;
    if (!schema) {
      errors[key] = "Unknown setting";
      continue;
    }
    const parsed = schema.safeParse(value);
    if (parsed.success) {
      // Empty strings are stored as null so the static default applies.
      data[key] = parsed.data === "" ? null : parsed.data;
    } else {
      errors[key] = parsed.error.issues[0]?.message ?? "Invalid value";
    }
  }
<<<<<<< HEAD
=======
  if (
    typeof data["shipping.deliveryMinDays"] === "number" &&
    typeof data["shipping.deliveryMaxDays"] === "number" &&
    (data["shipping.deliveryMaxDays"] as number) < (data["shipping.deliveryMinDays"] as number)
  ) {
    errors["shipping.deliveryMaxDays"] = "Must be at least the minimum days";
  }
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, data };
}
