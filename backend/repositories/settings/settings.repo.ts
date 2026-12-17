/**
 * SETTINGS REPOSITORY — ADS Wholesaler
 * DB-backed store settings queries.
 * Settings are stored as key/value JSON rows in store_settings.
 */

import { eq, like, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { storeSettings } from "@/lib/db/schema/index";
import type { StoreConfig } from "@/config/store";

// ─── Raw get/set ──────────────────────────────────────────────────────────────

export async function dbGetSetting(key: string): Promise<unknown | null> {
  const row = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.key, key))
    .then((rows) => rows[0]);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as unknown;
  } catch {
    return row.value;
  }
}

export async function dbSetSetting(
  key: string,
  value: unknown,
  updatedBy?: string | null,
  description?: string,
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .insert(storeSettings)
    .values({
      key,
      value: JSON.stringify(value),
      description: description ?? null,
      updatedBy: updatedBy ?? null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: {
        value: JSON.stringify(value),
        updatedBy: updatedBy ?? null,
        updatedAt: now,
      },
    });
}

/** Fetch all settings whose keys start with a given prefix (e.g. "store."). */
export async function dbGetSettingsByPrefix(prefix: string): Promise<Record<string, unknown>> {
  const rows = await db
    .select()
    .from(storeSettings)
    .where(like(storeSettings.key, `${prefix}%`));

  const out: Record<string, unknown> = {};
  for (const row of rows) {
    try {
      out[row.key] = JSON.parse(row.value) as unknown;
    } catch {
      out[row.key] = row.value;
    }
  }
  return out;
}

/** Fetch all settings as a flat key→value map. */
export async function dbGetAllSettings(): Promise<Record<string, unknown>> {
  const rows = await db.select().from(storeSettings);
  const out: Record<string, unknown> = {};
  for (const row of rows) {
    try {
      out[row.key] = JSON.parse(row.value) as unknown;
    } catch {
      out[row.key] = row.value;
    }
  }
  return out;
}

// ─── Typed store config builder ───────────────────────────────────────────────
// Builds a StoreConfig object from DB settings, falling back to the static
// storeConfig for any missing keys. Used when USE_DB=true.

/**
 * Older seeds wrote some settings under different keys. Each canonical key lists
 * the legacy keys it may be read from, so existing data keeps working.
 */
const LEGACY_KEYS: Record<string, string[]> = {
  "currency.code": ["store.currency"],
  "currency.symbol": ["store.currencySymbol"],
  "contact.email": ["store.email"],
  "contact.phone": ["store.phone"],
  "contact.address": ["store.address"],
  "tax.defaultRate": ["tax.rate"],
  "tax.pricesIncludeTax": ["tax.included"],
};

export async function dbGetStoreConfig(fallback: StoreConfig): Promise<StoreConfig> {
  const all = await dbGetAllSettings();

  function get<T>(key: string, fb: T): T {
    for (const k of [key, ...(LEGACY_KEYS[key] ?? [])]) {
      const v = all[k];
      if (v !== undefined && v !== null && v !== "") return v as T;
    }
    return fb;
  }

  return {
    name: get("store.name", fallback.name),
    tagline: get("store.tagline", fallback.tagline),
    slogan: get("store.slogan", fallback.slogan),
    logoPath: get("store.logoPath", fallback.logoPath),
    currencyCode: get("currency.code", fallback.currencyCode),
    currencySymbol: get("currency.symbol", fallback.currencySymbol),
    currencyPosition: get("currency.position", fallback.currencyPosition),
    siteUrl: get("store.siteUrl", fallback.siteUrl),
    locale: get("store.locale", fallback.locale),
    timezone: get("store.timezone", fallback.timezone),
    contact: {
      email: get("contact.email", fallback.contact.email),
      phone: get("contact.phone", fallback.contact.phone),
      address: get("contact.address", fallback.contact.address),
      hours: get("contact.hours", fallback.contact.hours),
      intro: get("contact.intro", fallback.contact.intro),
      mapEmbedUrl: get("contact.mapEmbedUrl", fallback.contact.mapEmbedUrl),
    },
    pages: Object.fromEntries(
      Object.entries(fallback.pages).map(([key, d]) => [
        key,
        {
          title: get(`pages.${key}.title`, d.title),
          intro: get(`pages.${key}.intro`, d.intro),
          body: get(`pages.${key}.body`, d.body),
        },
      ]),
    ) as StoreConfig["pages"],
    footer: {
      supportLinks: fallback.footer.supportLinks.map((d, i) => ({
        enabled: get(`footer.support.${i + 1}.enabled`, d.enabled),
        label: get(`footer.support.${i + 1}.label`, d.label),
        href: get(`footer.support.${i + 1}.href`, d.href),
      })),
    },
    social: {
      facebook: get("social.facebook", fallback.social.facebook),
      instagram: get("social.instagram", fallback.social.instagram),
      twitter: get("social.twitter", fallback.social.twitter),
      youtube: get("social.youtube", fallback.social.youtube),
      whatsapp: get("social.whatsapp", fallback.social.whatsapp),
      tiktok: get("social.tiktok", fallback.social.tiktok),
      linkedin: get("social.linkedin", fallback.social.linkedin),
    },
    apps: {
      googlePlay: get("apps.googlePlay", fallback.apps.googlePlay),
      appStore: get("apps.appStore", fallback.apps.appStore),
    },
    shipping: {
      freeShippingThreshold: get("shipping.freeThreshold", fallback.shipping.freeShippingThreshold),
      showFreeShippingThresholdMessage: get(
        "shipping.showFreeThresholdMessage",
        fallback.shipping.showFreeShippingThresholdMessage,
      ),
      processingDays: get("shipping.processingDays", fallback.shipping.processingDays),
      cutoffHour: get("shipping.cutoffHour", fallback.shipping.cutoffHour),
      pickupEnabled: get("shipping.pickupEnabled", fallback.shipping.pickupEnabled),
      nonWorkingDays: get("shipping.nonWorkingDays", fallback.shipping.nonWorkingDays),
      holidays: get("shipping.holidays", fallback.shipping.holidays),
      estimateDisplay: get("shipping.estimateDisplay", fallback.shipping.estimateDisplay),
      cartRule: get("shipping.cartRule", fallback.shipping.cartRule),
      codAvailable: get("payments.cod.enabled", fallback.shipping.codAvailable),
    },
    returns: {
      // Blank in the admin = use the built-in default text
      policyText: get<string | null>("returns.policyText", null) || fallback.returns.policyText,
      refundTerms: get<string | null>("returns.refundTerms", null) || fallback.returns.refundTerms,
      exchangeTerms:
        get<string | null>("returns.exchangeTerms", null) || fallback.returns.exchangeTerms,
    },
    reviews: {
      requireLogin: get("reviews.requireLogin", fallback.reviews.requireLogin),
      requirePurchase: get("reviews.requirePurchase", fallback.reviews.requirePurchase),
      autoApprove: get("reviews.autoApprove", fallback.reviews.autoApprove),
      allowPhotos: get("reviews.allowPhotos", fallback.reviews.allowPhotos),
      maxPhotos: get("reviews.maxPhotos", fallback.reviews.maxPhotos),
    },
    tax: {
      pricesIncludeTax: get("tax.pricesIncludeTax", fallback.tax.pricesIncludeTax),
      defaultRate: get("tax.defaultRate", fallback.tax.defaultRate),
      label: get("tax.label", fallback.tax.label),
      registrationNumber: get("tax.registrationNumber", fallback.tax.registrationNumber),
    },
    display: {
      productsPerPage: get("display.productsPerPage", fallback.display.productsPerPage),
      relatedProductsCount: get(
        "display.relatedProductsCount",
        fallback.display.relatedProductsCount,
      ),
      lowStockThreshold: get("display.lowStockThreshold", fallback.display.lowStockThreshold),
      offerImageUrl: get("display.offerImageUrl", fallback.display.offerImageUrl),
      offerLinkUrl: get("display.offerLinkUrl", fallback.display.offerLinkUrl),
      offerPosition: get("display.offerPosition", fallback.display.offerPosition),
      theme: get("display.theme", fallback.display.theme),
      festiveHeroSlide: get("display.festiveHeroSlide", fallback.display.festiveHeroSlide),
      navBeam: get("display.navBeam", fallback.display.navBeam),
      chatWidgetEnabled: get("display.chatWidgetEnabled", fallback.display.chatWidgetEnabled),
      promoPopup: {
        enabled: get("display.popupEnabled", fallback.display.promoPopup.enabled),
        imageUrl: get("display.popupImageUrl", fallback.display.promoPopup.imageUrl),
        linkUrl: get("display.popupLinkUrl", fallback.display.promoPopup.linkUrl),
        delaySeconds: get("display.popupDelaySeconds", fallback.display.promoPopup.delaySeconds),
      },
      festiveOverlay: {
        enabled: get("display.festiveOverlayEnabled", fallback.display.festiveOverlay.enabled),
        imageUrl: get("display.festiveOverlayImageUrl", fallback.display.festiveOverlay.imageUrl),
        heading: get("display.festiveOverlayHeading", fallback.display.festiveOverlay.heading),
        description: get(
          "display.festiveOverlayDescription",
          fallback.display.festiveOverlay.description,
        ),
        buttonText: get(
          "display.festiveOverlayButtonText",
          fallback.display.festiveOverlay.buttonText,
        ),
      },
      trustBar: fallback.display.trustBar.map((d, i) => ({
        enabled: get(`trustBar.${i + 1}.enabled`, d.enabled),
        icon: get(`trustBar.${i + 1}.icon`, d.icon),
        title: get(`trustBar.${i + 1}.title`, d.title),
        sub: get(`trustBar.${i + 1}.sub`, d.sub),
      })),
    },
    seo: {
      metaTitle: get("seo.metaTitle", fallback.seo.metaTitle),
      metaDescription: get("seo.metaDescription", fallback.seo.metaDescription),
      keywords: get("seo.keywords", fallback.seo.keywords),
      ogImageUrl: get("seo.ogImageUrl", fallback.seo.ogImageUrl),
      allowIndexing: get("seo.allowIndexing", fallback.seo.allowIndexing),
      googleVerification: get("seo.googleVerification", fallback.seo.googleVerification),
    },
    contactButtons: {
      whatsapp: {
        enabled: get("contactButtons.whatsapp.enabled", fallback.contactButtons.whatsapp.enabled),
        number: get("contactButtons.whatsapp.number", fallback.contactButtons.whatsapp.number),
        label: get("contactButtons.whatsapp.label", fallback.contactButtons.whatsapp.label),
        message: get("contactButtons.whatsapp.message", fallback.contactButtons.whatsapp.message),
      },
      call: {
        enabled: get("contactButtons.call.enabled", fallback.contactButtons.call.enabled),
        number: get("contactButtons.call.number", fallback.contactButtons.call.number),
        label: get("contactButtons.call.label", fallback.contactButtons.call.label),
      },
    },
    payments: {
      cod: {
        enabled: get("payments.cod.enabled", fallback.payments.cod.enabled),
        label: get("payments.cod.label", fallback.payments.cod.label),
        description: get("payments.cod.description", fallback.payments.cod.description),
      },
      bankTransfer: {
        enabled: get("payments.bankTransfer.enabled", fallback.payments.bankTransfer.enabled),
        label: get("payments.bankTransfer.label", fallback.payments.bankTransfer.label),
        description: get(
          "payments.bankTransfer.description",
          fallback.payments.bankTransfer.description,
        ),
        instructions: get(
          "payments.bankTransfer.instructions",
          fallback.payments.bankTransfer.instructions,
        ),
      },
    },
  };
}

/**
 * Upsert many settings at once. `null` values are stored as JSON null, which
 * dbGetStoreConfig treats as "not set" and falls back to the static default.
 */
export async function dbSaveSettings(
  values: Record<string, unknown>,
  updatedBy: string | null,
): Promise<void> {
  const entries = Object.entries(values).filter(([, v]) => v !== undefined);
  for (const [key, value] of entries) {
    await dbSetSetting(key, value, updatedBy);
  }
  // Retire legacy duplicates so the canonical key is the single source of truth.
  const legacy = entries.flatMap(([key]) => LEGACY_KEYS[key] ?? []);
  if (legacy.length > 0) {
    await db.delete(storeSettings).where(inArray(storeSettings.key, legacy));
  }
}
