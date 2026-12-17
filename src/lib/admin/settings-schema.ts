/**
 * STORE SETTINGS SCHEMA — ADS Wholesaler (client-safe)
 * ─────────────────────────────────────────────────────────────────────────────
 * Every key the admin settings pages may write, with its validator. The server
 * rejects unknown keys, so a page can only change what is declared here.
 * Keys match the ones read by dbGetStoreConfig (settings.repo.ts).
 */

import { z } from "zod";
import { TRUST_BAR_ICONS, TRUST_BAR_SLOTS, type TrustBarIcon } from "@/config/store";
import { CONTENT_PAGES, FOOTER_LINK_SLOTS } from "@/config/pages";

const text = (max: number) => z.string().trim().max(max).nullable();
const url = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(https?:\/\/|\/)/.test(v), "Must start with https:// or /")
  .nullable();
const cloudinaryUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === "" || /^(https?:\/\/|\/|data:)/.test(v), "Must be a valid URL or path")
  .nullable();
const money = z.number().min(0).max(10_000_000).nullable();
const days = z.number().int().min(0).max(60);
// Phone / WhatsApp number with country code, e.g. +1 512 555 0123
const phoneNumber = z
  .string()
  .trim()
  .max(25)
  .refine(
    (v) => v === "" || /^\+?[0-9][0-9\s-]{6,20}$/.test(v),
    "Use digits only, e.g. +1 512 555 0123",
  );

type TrustBarKey =
  `trustBar.${(typeof TRUST_BAR_SLOTS)[number]}.${"enabled" | "icon" | "title" | "sub"}`;

const trustIcon = z.enum(TRUST_BAR_ICONS.map((i) => i.value) as [TrustBarIcon, ...TrustBarIcon[]]);

// Homepage trust bar: on/off, icon, title and subtitle for each badge slot
const TRUST_BAR_SCHEMA = Object.fromEntries(
  TRUST_BAR_SLOTS.flatMap((n) => [
    [`trustBar.${n}.enabled`, z.boolean()],
    [`trustBar.${n}.icon`, trustIcon],
    [`trustBar.${n}.title`, z.string().trim().max(40)],
    [`trustBar.${n}.sub`, z.string().trim().max(60)],
  ]),
) as Record<TrustBarKey, z.ZodTypeAny>;

type PageKey = `pages.${(typeof CONTENT_PAGES)[number]["key"]}.${"title" | "intro" | "body"}`;
type FooterLinkKey =
  `footer.support.${(typeof FOOTER_LINK_SLOTS)[number]}.${"enabled" | "label" | "href"}`;

const PAGES_SCHEMA = Object.fromEntries(
  CONTENT_PAGES.flatMap((p) => [
    [`pages.${p.key}.title`, z.string().trim().max(100)],
    [`pages.${p.key}.intro`, z.string().trim().max(300)],
    [`pages.${p.key}.body`, z.string().trim().max(30_000)],
  ]),
) as unknown as Record<PageKey, z.ZodTypeAny>;

// Footer links: a site path ("/contact") or a full https:// URL
const FOOTER_LINKS_SCHEMA = Object.fromEntries(
  FOOTER_LINK_SLOTS.flatMap((n) => [
    [`footer.support.${n}.enabled`, z.boolean()],
    [`footer.support.${n}.label`, z.string().trim().max(40)],
    [
      `footer.support.${n}.href`,
      z
        .string()
        .trim()
        .max(500)
        .refine(
          (v) => v === "" || /^(https?:\/\/|\/|mailto:|tel:)/.test(v),
          "Use /page, https://…, mailto: or tel:",
        ),
    ],
  ]),
) as unknown as Record<FooterLinkKey, z.ZodTypeAny>;

export const SETTINGS_SCHEMA = {
  // General
  "store.name": z.string().trim().min(1, "Store name is required").max(80),
  "store.tagline": z.string().trim().max(160),
  "store.slogan": text(80),
  "store.logoPath": z.string().trim().max(500),
  "store.siteUrl": z.string().trim().url("Enter a full URL like https://example.com"),
  "store.locale": z.string().trim().min(2).max(20),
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
    }, "Unknown time zone (use e.g. America/Chicago)"),
  "currency.code": z.string().trim().length(3, "Use a 3-letter code like USD"),
  "currency.symbol": z.string().trim().min(1).max(6),
  "currency.position": z.enum(["prefix", "suffix"]),
  "contact.email": z.string().trim().email("Enter a valid email").nullable().or(z.literal("")),
  "contact.phone": text(40),
  "contact.address": text(300),
  "contact.hours": text(80),
  "contact.intro": text(500),
  "contact.mapEmbedUrl": z
    .string()
    .trim()
    .max(2000)
    .refine(
      (v) => v === "" || /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed/.test(v),
      "Paste the src link from Google Maps → Share → Embed a map",
    )
    .nullable(),
  "social.facebook": url,
  "social.instagram": url,
  "social.twitter": url,
  "social.youtube": url,
  "social.whatsapp": url,
  "social.tiktok": url,
  "social.linkedin": url,
  "apps.googlePlay": url,
  "apps.appStore": url,
  "display.productsPerPage": z.number().int().min(4).max(100),
  "display.relatedProductsCount": z.number().int().min(0).max(24),
  "display.lowStockThreshold": z.number().int().min(0).max(1000).nullable(),
  // Shipping
  "shipping.freeThreshold": money,
  "shipping.showFreeThresholdMessage": z.boolean(),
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
  "shipping.pickupEnabled": z.boolean(),
  // Returns & exchange terms (one point per line)
  "returns.policyText": z.string().trim().max(4000).nullable(),
  "returns.refundTerms": z.string().trim().max(4000).nullable(),
  "returns.exchangeTerms": z.string().trim().max(4000).nullable(),
  // Reviews
  "reviews.requireLogin": z.boolean(),
  "reviews.requirePurchase": z.boolean(),
  "reviews.autoApprove": z.boolean(),
  "reviews.allowPhotos": z.boolean(),
  "reviews.maxPhotos": z.number().int().min(1).max(10),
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
  // Display - Promo Banner
  "display.offerImageUrl": cloudinaryUrl,
  // Where the homepage offer banner goes when clicked (/shop?cat=…, /product/…, https://…)
  "display.offerLinkUrl": url,
  // Where the offer banner sits on the homepage
  "display.offerPosition": z.enum(["below_hero", "below_section_1"]),
  // Display - Festive Welcome Overlay
  "display.chatWidgetEnabled": z.boolean(),
  "display.theme": z.enum(["pro", "market", "fresh", "harvest", "berry", "ocean", "organic"]),
  "display.festiveHeroSlide": z.boolean(),
  "display.navBeam": z.boolean(),
  // Product page "Order on WhatsApp" / "Call Now" buttons
  "contactButtons.whatsapp.enabled": z.boolean(),
  "contactButtons.whatsapp.number": phoneNumber,
  "contactButtons.whatsapp.label": z.string().trim().min(1, "Button text is required").max(40),
  "contactButtons.whatsapp.message": z.string().trim().max(300),
  "contactButtons.call.enabled": z.boolean(),
  "contactButtons.call.number": phoneNumber,
  "contactButtons.call.label": z.string().trim().min(1, "Button text is required").max(40),
  // Homepage promo popup
  "display.popupEnabled": z.boolean(),
  "display.popupImageUrl": cloudinaryUrl,
  "display.popupLinkUrl": url,
  "display.popupDelaySeconds": z.number().int().min(0).max(60),
  "display.festiveOverlayEnabled": z.boolean(),
  "display.festiveOverlayImageUrl": cloudinaryUrl,
  "display.festiveOverlayHeading": text(100),
  "display.festiveOverlayDescription": text(300),
  "display.festiveOverlayButtonText": text(60),
  // SEO
  "seo.metaTitle": text(70),
  "seo.metaDescription": text(170),
  "seo.keywords": text(500),
  "seo.ogImageUrl": url,
  "seo.allowIndexing": z.boolean(),
  "seo.googleVerification": text(120),
  // Homepage trust bar
  ...TRUST_BAR_SCHEMA,
  // Content pages + footer links
  ...PAGES_SCHEMA,
  ...FOOTER_LINKS_SCHEMA,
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
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, data };
}
