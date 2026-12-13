/**
 * DELIVERY ENGINE — ADS Wholesaler (SERVER ONLY)
 * ─────────────────────────────────────────────────────────────────────────────
 * The single source of truth for:
 *   • which delivery zone a destination falls in
 *   • when an order will likely arrive
 *   • what delivery costs for a product / a whole cart
 *
 * Inputs are all admin-controlled: zones (Admin → Delivery Zones), product
 * overrides (product form → Delivery & Shipping) and global rules (Settings →
 * Shipping: processing days, cut-off hour, non-working days, holidays, cart rule).
 *
 * ESTIMATE
 *   start   = today in store time (next day if past the cut-off hour)
 *   from/to = start + the zone's / product's min/max days (calendar days), then
 *             moved to the next working day if that day is a non-working day or
 *             holiday. So "5–80 days" shows as 5–80 (at most a day or two more),
 *             never inflated by processing time or skipped weekends in between.
 *
 * ZONE MATCH (most specific wins; ties → higher zone priority)
 *   tole / locality > ward of a local level > local level (municipality) >
 *   district > province. No match → the active fallback zone; no fallback
 *   zone → "We don't deliver to … yet" (no fee or date is invented).
 */

import type { StoreConfig } from "@/config/store";
import type { Product, ProductVariant } from "@/lib/products";
import {
  deliveryLabel,
  type DeliveryEstimate,
  type Destination,
  type ProductDeliveryQuote,
  type ShippingChargeType,
} from "@/lib/fulfilment";
import type { ResolvedLocation, ZoneWithLocations } from "@/lib/db/repositories/shipping.repo";
import type { ProductZoneRule } from "@/lib/db/schema/index";

// ─── Calendar helpers (store time zone) ───────────────────────────────────────

type Ymd = { y: number; m: number; d: number };

/** Today's date and hour in the store's time zone. */
export function storeNow(
  timezone: string,
  now: Date = new Date(),
): { today: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { today: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

const toDate = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const toYmd = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (ymd: string, n: number) => toYmd(new Date(toDate(ymd).getTime() + n * 86_400_000));

type Calendar = { nonWorking: Set<number>; holidays: Set<string> };

function isWorkingDay(ymd: string, cal: Calendar): boolean {
  return !cal.nonWorking.has(toDate(ymd).getUTCDay()) && !cal.holidays.has(ymd);
}

function nextWorkingDay(ymd: string, cal: Calendar): string {
  let d = ymd;
  for (let i = 0; i < 400 && !isWorkingDay(d, cal); i++) d = addDays(d, 1);
  return d;
}

function calendarOf(config: StoreConfig): Calendar {
  const nonWorking = new Set(config.shipping.nonWorkingDays.filter((n) => n >= 0 && n <= 6));
  // Guard against a misconfiguration that would make every day non-working.
  if (nonWorking.size >= 7) nonWorking.clear();
  return { nonWorking, holidays: new Set(config.shipping.holidays) };
}

// ─── Zone resolution ──────────────────────────────────────────────────────────

export function resolveZone(
  zones: ZoneWithLocations[],
  loc: Pick<ResolvedLocation, "provinceId" | "districtId" | "areaId"> &
    Partial<Pick<ResolvedLocation, "wardNumber" | "localityId">>,
): ZoneWithLocations | null {
  let best: { zone: ZoneWithLocations; score: number } | null = null;
  for (const zone of zones) {
    if (!zone.isActive || zone.deletedAt) continue;
    let score = 0;
    for (const l of zone.locations) {
      if (l.localityId) {
        if (loc.localityId && l.localityId === loc.localityId) score = Math.max(score, 5);
      } else if (l.areaId && l.wardNumber) {
        if (l.areaId === loc.areaId && l.wardNumber === loc.wardNumber) score = Math.max(score, 4);
      } else if (l.areaId && loc.areaId && l.areaId === loc.areaId) score = Math.max(score, 3);
      else if (l.districtId && l.districtId === loc.districtId) score = Math.max(score, 2);
      else if (l.provinceId && l.provinceId === loc.provinceId) score = Math.max(score, 1);
    }
    if (score === 0) continue;
    if (
      !best ||
      score > best.score ||
      (score === best.score && zone.priority > best.zone.priority)
    ) {
      best = { zone, score };
    }
  }
  return best?.zone ?? zones.find((z) => z.isFallback && z.isActive && !z.deletedAt) ?? null;
}

// ─── Estimates ────────────────────────────────────────────────────────────────

/** Delivery window for the given min/max delivery days, counted from now. */
export function estimateWindow(
  config: StoreConfig,
  zone: { id: string; name: string },
  minDays: number,
  maxDays: number,
  now: Date = new Date(),
): DeliveryEstimate {
  const cal = calendarOf(config);
  const { today, hour } = storeNow(config.timezone, now);
  const pastCutoff = config.shipping.cutoffHour !== null && hour >= config.shipping.cutoffHour;
  const start = pastCutoff ? addDays(today, 1) : today;
  const lo = Math.max(0, minDays);
  const hi = Math.max(lo, maxDays);
  const from = nextWorkingDay(addDays(start, lo), cal);
  let to = nextWorkingDay(addDays(start, hi), cal);
  if (to < from) to = from;
  const span = (ymd: string) =>
    Math.round((toDate(ymd).getTime() - toDate(today).getTime()) / 86_400_000);
  return {
    zoneId: zone.id,
    zoneName: zone.name,
    minDays: span(from),
    maxDays: span(to),
    estimatedFrom: from,
    estimatedTo: to,
    label: deliveryLabel(today, from, to, config.shipping.estimateDisplay),
  };
}

type ProductLike = Pick<Product, "id" | "name" | "fulfilment" | "shipping"> & { price?: number };

function chargeTypeOf(p: ProductLike): ShippingChargeType {
  return p.fulfilment?.chargeType ?? (p.shipping.freeShipping ? "free" : "standard");
}

/** Per-product delivery terms in a zone (availability, days, charge). */
export function productTerms(
  config: StoreConfig,
  product: ProductLike,
  zone: ZoneWithLocations,
  rules: ProductZoneRule[],
):
  | {
      available: true;
      minDays: number;
      maxDays: number;
      charge: number;
      chargeType: ShippingChargeType;
    }
  | { available: false } {
  const rule = rules.find((r) => r.productId === product.id && r.zoneId === zone.id);
  if (rule && !rule.isAvailable) return { available: false };

  // Custom days apply only to Custom / Free delivery — Standard uses the zone's days
  const custom =
    product.fulfilment?.deliveryMode === "custom" &&
    chargeTypeOf(product) !== "standard" &&
    rule?.minDays != null;
  const minDays = custom ? rule!.minDays! : zone.minDays;
  const maxDays = custom ? Math.max(rule!.maxDays ?? rule!.minDays!, rule!.minDays!) : zone.maxDays;

  const chargeType = chargeTypeOf(product);
  const charge =
    chargeType === "free"
      ? 0
      : chargeType === "custom"
        ? (rule?.charge ?? zone.standardCharge)
        : zone.standardCharge;

  return {
    available: true,
    minDays,
    maxDays,
    charge,
    chargeType,
  };
}

export function destinationLabel(loc: ResolvedLocation): string {
  return [loc.area, loc.district].filter(Boolean).join(", ");
}

/** Quote shown on the product page for one product (and optional variant). */
export function quoteProduct(
  config: StoreConfig,
  product: ProductLike,
  _variant: ProductVariant | null,
  loc: ResolvedLocation,
  zones: ZoneWithLocations[],
  rules: ProductZoneRule[],
  now: Date = new Date(),
): ProductDeliveryQuote {
  const label = destinationLabel(loc);
  const zone = resolveZone(zones, loc);
  if (!zone)
    return {
      available: false,
      reason: `We don't deliver to ${label} yet.`,
      destinationLabel: label,
    };
  const terms = productTerms(config, product, zone, rules);
  if (!terms.available) {
    return {
      available: false,
      reason: `This item can't be delivered to ${label}.`,
      destinationLabel: label,
    };
  }
  // Quote the configured product/zone charge here. The order-wide free-shipping
  // threshold is applied from the complete cart subtotal at checkout.
  const freeShippingAbove = zone.freeShippingAbove ?? config.shipping.freeShippingThreshold;
  return {
    available: true,
    estimate: estimateWindow(config, zone, terms.minDays, terms.maxDays, now),
    chargeType: terms.chargeType,
    charge: terms.charge,
    freeShippingAbove,
    destinationLabel: label,
  };
}

// ─── Cart shipping ────────────────────────────────────────────────────────────

export type ShippingLine = { product: ProductLike; quantity: number; lineTotal: number };

export type CartShippingResult =
  | {
      ok: true;
      zone: ZoneWithLocations;
      shippingCost: number;
      /** Charge attributed to each input line (same order) */
      perLine: number[];
      freeByThreshold: boolean;
      freeShippingAbove: number | null;
      estimate: DeliveryEstimate;
    }
  | { ok: false; error: string; unavailableProductIds: string[] };

/**
 * Delivery charge + estimate for a whole cart going to one destination.
 * The admin-selected cart rule decides how per-product charges combine.
 */
export function quoteCartShipping(
  config: StoreConfig,
  lines: ShippingLine[],
  loc: ResolvedLocation,
  zones: ZoneWithLocations[],
  rules: ProductZoneRule[],
  now: Date = new Date(),
): CartShippingResult {
  const label = destinationLabel(loc);
  const zone = resolveZone(zones, loc);
  if (!zone) {
    return {
      ok: false,
      error: `We don't deliver to ${label} yet.`,
      unavailableProductIds: lines.map((l) => l.product.id),
    };
  }

  const terms = lines.map((l) => productTerms(config, l.product, zone, rules));
  const blocked = lines.filter((_, i) => !terms[i]!.available).map((l) => l.product.id);
  if (blocked.length > 0) {
    const names = lines
      .filter((l) => blocked.includes(l.product.id))
      .map((l) => `"${l.product.name}"`);
    return {
      ok: false,
      error: `${names.join(", ")} can't be delivered to ${label}. Remove ${names.length > 1 ? "them" : "it"} or choose another address.`,
      unavailableProductIds: blocked,
    };
  }
  const ok = terms as Extract<(typeof terms)[number], { available: true }>[];

  // Combine charges according to the cart rule.
  const perLine = lines.map(() => 0);
  const rule = config.shipping.cartRule;
  if (rule === "highest") {
    let maxIdx = -1;
    ok.forEach((t, i) => {
      if (t.charge > 0 && (maxIdx < 0 || t.charge > ok[maxIdx]!.charge)) maxIdx = i;
    });
    if (maxIdx >= 0) perLine[maxIdx] = ok[maxIdx]!.charge;
  } else {
    ok.forEach((t, i) => {
      perLine[i] = rule === "per_item" ? t.charge * lines[i]!.quantity : t.charge;
    });
  }

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const freeShippingAbove = zone.freeShippingAbove ?? config.shipping.freeShippingThreshold;
  const freeByThreshold = freeShippingAbove !== null && subtotal >= freeShippingAbove;
  if (freeByThreshold) perLine.fill(0);
  const shippingCost = perLine.reduce((s, c) => s + c, 0);

  // The order arrives when its slowest item does.
  const minDays = Math.max(...ok.map((t) => t.minDays));
  const maxDays = Math.max(...ok.map((t) => t.maxDays));
  const estimate = estimateWindow(config, zone, minDays, maxDays, now);

  return { ok: true, zone, shippingCost, perLine, freeByThreshold, freeShippingAbove, estimate };
}

// ─── Loaders (DB) ─────────────────────────────────────────────────────────────

/** Load delivery rules for a free-text city. Province/district selection is no longer required. */
export async function loadDeliveryContext(dest: Destination, productIds: string[]) {
  const repo = await import("@/lib/db/repositories/shipping.repo");
  const [zones, rules] = await Promise.all([
    repo.dbGetActiveZones(),
    (async () => {
      const { cached, TTL } = await import("@/lib/server-cache");
      const ids = [...new Set(productIds)].sort();
      return cached(`zone-rules:${ids.join(",")}`, TTL.config, () => repo.dbGetProductZoneRules(ids));
    })(),
  ]);
  return { resolved: await resolveDestination(dest), zones, rules };
}

/**
 * Destination → province / district / area. The dropdown ids are used when
 * present; otherwise the text (old saved locations, typed addresses) is matched
 * against Admin → Address Data. Unrecognised text is not guessed — the shopper
 * is asked to pick their district so the right zone, charge and days apply.
 */
async function resolveDestination(
  dest: Destination,
): Promise<
  | { ok: true; location: ResolvedLocation }
  | { ok: false; error: string }
> {
  const repo = await import("@/lib/db/repositories/shipping.repo");
  if (dest.districtId) {
    return repo.dbResolveLocation({
      provinceId: dest.provinceId ?? null,
      districtId: dest.districtId,
      areaId: dest.areaId ?? null,
      wardNumber: dest.wardNumber ?? null,
      localityId: dest.localityId ?? null,
      localityName: dest.localityName ?? null,
    });
  }
  // US addresses arrive as free text: "Austin, TX 78701". There is no
  // location reference data, so zones with no locations (the fallback /
  // statewide zone) handle the quote.
  const text = dest.city?.trim() ?? "";
  if (!text) return { ok: false, error: "Please enter your city, state and ZIP code." };
  const m = /^(.+?),\s*([A-Za-z]{2})(?:\s+(\d{5}(?:-\d{4})?))?$/.exec(text);
  const city = (m?.[1] ?? text).trim();
  const state = (m?.[2] ?? "").toUpperCase();
  return {
    ok: true,
    location: {
      provinceId: state,
      province: state,
      districtId: "",
      district: city,
      areaId: null,
      area: null,
    },
  };
}
