/**
 * FULFILMENT TYPES & LABELS — ADS Wholesaler (client-safe)
 * ─────────────────────────────────────────────────────────────────────────────
 * Shared shapes for delivery estimates, shipping quotes and product policies
 * (returns / warranty / guarantee / expiry). The server computes every value;
 * these helpers only turn configured data into customer-facing text, so the
 * product page, cart, checkout and order snapshots all word things the same way.
 */

import { storeConfig } from "@/config/store";

// ─── Destination ──────────────────────────────────────────────────────────────

export type Destination = {
  /** Label shown to the shopper, e.g. "Baneshwor, Kathmandu" */
  city: string;
  /** From the Province → District → Area dropdowns — decides the delivery zone */
  provinceId?: string | null | undefined;
  districtId?: string | null | undefined;
  areaId?: string | null | undefined;
  /** Ward / tole — only zones with ward or tole rules use them */
  wardNumber?: number | null | undefined;
  localityId?: string | null | undefined;
  /** Tole typed by the customer when it is not listed */
  localityName?: string | null | undefined;
};

/** Stable cache key for a destination (label + zone-deciding ids). */
export function destinationKey(d: Destination | null | undefined): string | null {
  return d
    ? [
        d.city,
        d.provinceId ?? "",
        d.districtId ?? "",
        d.areaId ?? "",
        d.wardNumber ?? "",
        d.localityId ?? "",
      ].join("|")
    : null;
}

// ─── Delivery estimate ───────────────────────────────────────────────────────

export type DeliveryEstimate = {
  zoneId: string;
  zoneName: string;
  /** Days from today (calendar) to the earliest / latest delivery date */
  minDays: number;
  maxDays: number;
  /** YYYY-MM-DD in store time */
  estimatedFrom: string;
  estimatedTo: string;
  label: string;
};

export type ProductDeliveryQuote =
  | {
      available: true;
      estimate: DeliveryEstimate;
      chargeType: ShippingChargeType;
      /** Charge for this product alone (before cart-level free-shipping rules) */
      charge: number;
      freeShippingAbove: number | null;
      destinationLabel: string;
    }
  | { available: false; reason: string; destinationLabel: string };

export type ShippingChargeType = "standard" | "custom" | "free";

// ─── Policies ─────────────────────────────────────────────────────────────────

export type DurationUnit = "days" | "months" | "years";

export type ReturnTerms = {
  returnable: boolean;
  days: number;
  /** Policy name, e.g. "7 Days Return" / "No Returns" */
  name: string;
  /** Short badge text, e.g. "7 Days Return" */
  short: string;
  reasons: string[];
  conditions: string[];
  returnShippingPaidBy: "customer" | "store";
  note: string | null;
  /** Where the policy came from (product / category / store) */
  source: "product" | "category" | "store" | "none";
  /** What the customer can get back: a refund, an exchange, or either (default) */
  resolution?: ReturnResolution;
};

export type ReturnResolution = "refund" | "exchange" | "both";

export const RESOLUTION_LABEL: Record<ReturnResolution, string> = {
  refund: "Refund only",
  exchange: "Exchange only",
  both: "Refund or Exchange",
};

/** Admin text (one point per line) → bullet lines */
export function termLines(text: string | null | undefined): string[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);
}

/** Which choices a customer has for a return with this setting */
export function resolutionChoices(r: ReturnResolution | undefined | null): ("refund" | "exchange")[] {
  return r === "refund" ? ["refund"] : r === "exchange" ? ["exchange"] : ["refund", "exchange"];
}

export type WarrantyTerms = {
  type: "none" | "seller" | "brand" | "custom";
  duration: number | null;
  unit: DurationUnit | null;
  terms: string | null;
  /** e.g. "1 Year Brand Warranty" · null when there's no warranty */
  label: string | null;
};

export type GuaranteeTerms = {
  type: "none" | "available" | "custom";
  duration: number | null;
  unit: DurationUnit | null;
  terms: string | null;
  label: string | null;
};

export type ExpiryTerms = {
  mode: "none" | "fixed" | "shelf_life";
  date: string | null;
  shelfLife: number | null;
  unit: DurationUnit | null;
  /** Customer-facing text, null when expiry isn't tracked or hidden */
  label: string | null;
};

export type ProductPolicies = {
  returns: ReturnTerms;
  warranty: WarrantyTerms;
  guarantee: GuaranteeTerms;
  expiry: ExpiryTerms;
};

// ─── Formatting helpers ───────────────────────────────────────────────────────

const KG_TO_LB = 2.20462;

/**
 * Weights are stored in kg; US stores display pounds/ounces.
 *   US:     0.2 → "7.1 oz", 2.27 → "5 lb"
 *   Metric: 0.05 → "50 g", 1.5 → "1.5 kg"
 */
export function formatWeight(kg: number, locale: string = storeConfig.locale): string {
  if (locale === "en-US") {
    const lb = kg * KG_TO_LB;
    if (lb > 0 && lb < 1) {
      return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(lb * 16)} oz`;
    }
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(lb)} lb`;
  }
  if (kg > 0 && kg < 1) {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(kg * 1000)} g`;
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(kg)} kg`;
}

/** "1 Year", "6 Months", "15 Days" */
export function formatDuration(n: number, unit: DurationUnit): string {
  const singular = unit === "days" ? "Day" : unit === "months" ? "Month" : "Year";
  return `${n} ${n === 1 ? singular : `${singular}s`}`;
}

const WARRANTY_NAMES = { seller: "Seller Warranty", brand: "Brand Warranty", custom: "Warranty" };

export function warrantyLabel(
  type: WarrantyTerms["type"],
  duration: number | null,
  unit: DurationUnit | null,
): string | null {
  if (type === "none") return null;
  const name = WARRANTY_NAMES[type];
  return duration && unit ? `${formatDuration(duration, unit)} ${name}` : name;
}

export function guaranteeLabel(
  type: GuaranteeTerms["type"],
  duration: number | null,
  unit: DurationUnit | null,
): string | null {
  if (type === "none") return null;
  return duration && unit ? `${formatDuration(duration, unit)} Guarantee` : "Guarantee available";
}

export function expiryLabel(
  mode: ExpiryTerms["mode"],
  date: string | null,
  shelfLife: number | null,
  unit: DurationUnit | null,
): string | null {
  if (mode === "fixed" && date) {
    const d = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return null;
    return `Best before ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`;
  }
  if (mode === "shelf_life" && shelfLife && unit) {
    return `Shelf life ${formatDuration(shelfLife, unit).toLowerCase()} from manufacture`;
  }
  return null;
}

export type ReturnPolicyFields = {
  name: string;
  returnDays: number;
  changeOfMind: boolean;
  damaged: boolean;
  defective: boolean;
  wrongItem: boolean;
  missingParts: boolean;
  requiresUnused: boolean;
  requiresOriginalPackaging: boolean;
  requiresTags: boolean;
  returnShippingPaidBy: "customer" | "store";
  description: string | null;
};

/** Turns a stored return policy into display terms. */
export function returnTermsFromPolicy(
  p: ReturnPolicyFields,
  source: ReturnTerms["source"],
  overrideDays?: number | null,
  note?: string | null,
): ReturnTerms {
  const days = overrideDays ?? p.returnDays;
  const returnable = days > 0;
  const reasons = [
    p.changeOfMind && "Change of mind",
    p.damaged && "Damaged item",
    p.defective && "Defective item",
    p.wrongItem && "Wrong item delivered",
    p.missingParts && "Missing parts / incomplete",
  ].filter((r): r is string => !!r);
  const conditions = [
    p.requiresUnused && "Item must be unused",
    p.requiresOriginalPackaging && "Original packaging required",
    p.requiresTags && "Tags & accessories must be included",
  ].filter((r): r is string => !!r);
  const short = returnable ? `${days} ${days === 1 ? "Day" : "Days"} Return` : "No Returns";
  return {
    returnable,
    days: returnable ? days : 0,
    name: overrideDays != null ? short : p.name,
    short,
    reasons: returnable ? reasons : [],
    conditions: returnable ? conditions : [],
    returnShippingPaidBy: p.returnShippingPaidBy,
    note: note ?? p.description ?? null,
    source,
  };
}

export const NO_RETURNS: ReturnTerms = {
  returnable: false,
  days: 0,
  name: "No Returns",
  short: "No Returns",
  reasons: [],
  conditions: [],
  returnShippingPaidBy: "customer",
  note: null,
  source: "none",
};

// ─── Delivery label ───────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;

/** Parse "YYYY-MM-DD" as a UTC calendar date. */
export function parseYmd(ymd: string): Date {
  return new Date(`${ymd}T00:00:00Z`);
}

/**
 * "Likely delivered in 2–3 days" (range) or "Likely delivered by 11 Oct" (date).
 * `today` and the estimate dates are YYYY-MM-DD in store time.
 */
export function deliveryLabel(
  today: string,
  from: string,
  to: string,
  mode: "range" | "date",
): string {
  const a = Math.round((parseYmd(from).getTime() - parseYmd(today).getTime()) / DAY_MS);
  const b = Math.round((parseYmd(to).getTime() - parseYmd(today).getTime()) / DAY_MS);
  if (mode === "date") {
    const fmt = (ymd: string) =>
      parseYmd(ymd).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      });
    if (from === to) return `Likely delivered by ${fmt(to)}`;
    const sameMonth = from.slice(0, 7) === to.slice(0, 7);
    return sameMonth
      ? `Likely delivered ${parseYmd(from).getUTCDate()}–${fmt(to)}`
      : `Likely delivered ${fmt(from)} – ${fmt(to)}`;
  }
  if (b <= 0) return "Likely delivered today";
  if (b === 1 && a === 1) return "Likely delivered tomorrow";
  if (a === b) return `Likely delivered in ${b} days`;
  return `Likely delivered in ${Math.max(a, 1)}–${b} days`;
}
