/**
 * SETTINGS REPOSITORY — LightMart
 * DB-backed store settings queries.
 * Settings are stored as key/value JSON rows in store_settings.
 */

import { eq, like } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { storeSettings } from "@/lib/db/schema/index";
import type { StoreConfig } from "@/config/store";

// ─── Raw get/set ──────────────────────────────────────────────────────────────

export async function dbGetSetting(key: string): Promise<unknown | null> {
  const row = await db.select().from(storeSettings).where(eq(storeSettings.key, key)).get();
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

export async function dbGetStoreConfig(fallback: StoreConfig): Promise<StoreConfig> {
  const all = await dbGetAllSettings();

  function get<T>(key: string, fb: T): T {
    const v = all[key];
    return v !== undefined && v !== null ? (v as T) : fb;
  }

  return {
    name: get("store.name", fallback.name),
    tagline: get("store.tagline", fallback.tagline),
    logoPath: get("store.logoPath", fallback.logoPath),
    currencyCode: get("currency.code", fallback.currencyCode),
    currencySymbol: get("currency.symbol", fallback.currencySymbol),
    currencyPosition: get("currency.position", fallback.currencyPosition),
    siteUrl: get("store.siteUrl", fallback.siteUrl),
    locale: get("store.locale", fallback.locale),
    contact: {
      email: get("contact.email", fallback.contact.email),
      phone: get("contact.phone", fallback.contact.phone),
      address: get("contact.address", fallback.contact.address),
    },
    social: {
      facebook: get("social.facebook", fallback.social.facebook),
      instagram: get("social.instagram", fallback.social.instagram),
      twitter: get("social.twitter", fallback.social.twitter),
      youtube: get("social.youtube", fallback.social.youtube),
      whatsapp: get("social.whatsapp", fallback.social.whatsapp),
    },
    shipping: {
      freeShippingThreshold: get("shipping.freeThreshold", fallback.shipping.freeShippingThreshold),
      defaultShippingCost: get("shipping.defaultCost", fallback.shipping.defaultShippingCost),
    },
    tax: {
      pricesIncludeTax: get("tax.pricesIncludeTax", fallback.tax.pricesIncludeTax),
      defaultRate: get("tax.defaultRate", fallback.tax.defaultRate),
    },
    display: {
      productsPerPage: get("display.productsPerPage", fallback.display.productsPerPage),
      relatedProductsCount: get(
        "display.relatedProductsCount",
        fallback.display.relatedProductsCount,
      ),
      lowStockThreshold: get("display.lowStockThreshold", fallback.display.lowStockThreshold),
    },
  };
}
