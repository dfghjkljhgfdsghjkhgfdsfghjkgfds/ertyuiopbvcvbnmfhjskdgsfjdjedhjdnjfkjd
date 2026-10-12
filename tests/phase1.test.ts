/**
 * Phase 1 unit tests — delivery engine, shipping charges, variants, policies,
 * review photo validation and product form validation.
 *
 *   node --import tsx/esm --test tests/phase1.test.ts
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { storeConfig, type StoreConfig } from "../src/config/store";
import {
  estimateWindow,
  quoteCartShipping,
  quoteProduct,
  resolveZone,
  storeNow,
} from "../src/lib/delivery.server";
import {
  deliveryLabel,
  expiryLabel,
  guaranteeLabel,
  returnTermsFromPolicy,
  warrantyLabel,
} from "../src/lib/fulfilment";
import { findVariant, optionState, reconcile, selectionImages } from "../src/lib/variants";
import { matchLocation } from "../src/lib/location-match";
import { sniffImage, validatePhotos } from "../src/lib/review-photos.server";
import { productSchema } from "../src/lib/admin/product-schema";
import type { ZoneWithLocations, ResolvedLocation } from "../src/lib/db/repositories/shipping.repo";
import type { Product } from "../src/lib/products";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const cfg = (shipping: Partial<StoreConfig["shipping"]> = {}): StoreConfig => ({
  ...storeConfig,
  timezone: "Asia/Kathmandu",
  shipping: {
    ...storeConfig.shipping,
    processingDays: 0,
    cutoffHour: null,
    nonWorkingDays: [],
    holidays: [],
    estimateDisplay: "range",
    cartRule: "highest",
    freeShippingThreshold: null,
    ...shipping,
  },
});

const zone = (
  o: Partial<ZoneWithLocations> & Pick<ZoneWithLocations, "id" | "name">,
): ZoneWithLocations => ({
  code: o.id.toUpperCase(),
  description: null,
  priority: 0,
  isActive: true,
  isFallback: false,
  minDays: 1,
  maxDays: 2,
  standardCharge: 100,
  freeShippingAbove: null,
  sortOrder: 0,
  createdAt: "",
  updatedAt: "",
  deletedAt: null,
  locations: [],
  ...o,
});

const VALLEY = zone({
  id: "valley",
  name: "Kathmandu Valley",
  minDays: 2,
  maxDays: 3,
  standardCharge: 100,
  priority: 10,
  locations: ["kathmandu", "lalitpur", "bhaktapur"].map((d) => ({
    provinceId: null,
    districtId: d,
    areaId: null,
  })),
});
const OUTSIDE = zone({
  id: "outside",
  name: "Outside Valley",
  minDays: 5,
  maxDays: 7,
  standardCharge: 200,
  isFallback: true,
});
const POKHARA = zone({
  id: "pokhara",
  name: "Pokhara",
  minDays: 3,
  maxDays: 4,
  standardCharge: 180,
  locations: [{ provinceId: null, districtId: null, areaId: "kaski--pokhara" }],
});
const GANDAKI = zone({
  id: "gandaki",
  name: "Gandaki",
  minDays: 4,
  maxDays: 6,
  standardCharge: 220,
  locations: [{ provinceId: "gandaki", districtId: null, areaId: null }],
});
const ZONES = [VALLEY, OUTSIDE, POKHARA, GANDAKI];

const loc = (
  districtId: string,
  provinceId = "bagmati",
  areaId: string | null = null,
): ResolvedLocation => ({
  provinceId,
  province: provinceId,
  districtId,
  district: districtId,
  areaId,
  area: areaId,
});
const KTM = loc("kathmandu");
const CHITWAN = loc("chitwan");

const product = (o: Partial<Product> = {}): Product => ({
  id: "p1",
  name: "Bulb",
  shortDescription: "",
  longDescription: "",
  brand: null,
  sku: null,
  categorySlug: "lighting",
  subCategorySlug: null,
  tags: [],
  price: 500,
  compareAtPrice: null,
  discountPercent: null,
  images: [{ url: "/p.jpg", alt: "", isPrimary: true }],
  stockQty: 10,
  trackInventory: true,
  attributes: [],
  variants: [],
  rating: 0,
  ratingsCount: 0,
  soldCount: 0,
  badge: null,
  isPublished: true,
  isFeatured: false,
  shipping: { weightKg: null, freeShipping: false },
  fulfilment: {
    chargeType: "standard",
    deliveryMode: "default",
    processingDays: null,
    allowBackorder: false,
    lowStockThreshold: null,
  },
  createdAt: "",
  updatedAt: "",
  ...o,
});

// Wednesday 2026-10-07 09:00 Nepal time (03:15 UTC)
const NOW = new Date("2026-10-07T03:15:00Z");

// ─── Delivery ─────────────────────────────────────────────────────────────────

test("1. Kathmandu → configured valley window 2–3 days", () => {
  const q = quoteProduct(cfg(), product(), null, KTM, ZONES, [], NOW);
  assert.ok(q.available);
  assert.equal(q.estimate.zoneName, "Kathmandu Valley");
  assert.equal(q.estimate.minDays, 2);
  assert.equal(q.estimate.maxDays, 3);
  assert.equal(q.estimate.label, "Likely delivered in 2–3 days");
});

test("2. Outside valley → fallback zone 5–7 days", () => {
  const q = quoteProduct(cfg(), product(), null, CHITWAN, ZONES, [], NOW);
  assert.ok(q.available);
  assert.equal(q.estimate.zoneName, "Outside Valley");
  assert.equal(q.estimate.minDays, 5);
  assert.equal(q.estimate.maxDays, 7);
});

test("3. Custom product delivery override per zone", () => {
  const p = product({
    fulfilment: { ...product().fulfilment!, chargeType: "custom", deliveryMode: "custom" },
  });
  const rules = [
    {
      id: "r",
      productId: "p1",
      zoneId: "valley",
      isAvailable: true,
      minDays: 1,
      maxDays: 1,
      charge: null,
    },
  ];
  const q = quoteProduct(cfg(), p, null, KTM, ZONES, rules, NOW);
  assert.ok(q.available);
  assert.equal(q.estimate.label, "Likely delivered tomorrow");

  // Standard delivery always uses the zone's own days, even if old custom days exist
  const std = product({ fulfilment: { ...product().fulfilment!, deliveryMode: "custom" } });
  const s = quoteProduct(cfg(), std, null, KTM, ZONES, rules, NOW);
  assert.ok(s.available);
  assert.equal(s.estimate.label, "Likely delivered in 2–3 days");
});

test("Custom per-zone delivery: valley 5 days / Rs 150, outside 10 days / Rs 300", () => {
  const p = product({
    fulfilment: { ...product().fulfilment!, chargeType: "custom", deliveryMode: "custom" },
  });
  const rule = (zoneId: string, days: number, charge: number) => ({
    id: zoneId,
    productId: "p1",
    zoneId,
    isAvailable: true,
    minDays: days,
    maxDays: days,
    charge,
  });
  const rules = [rule("valley", 5, 150), rule("outside", 10, 300)];
  const ktm = quoteProduct(cfg(), p, null, KTM, ZONES, rules, NOW);
  const far = quoteProduct(cfg(), p, null, CHITWAN, ZONES, rules, NOW);
  assert.ok(ktm.available && far.available);
  assert.equal(ktm.estimate.zoneName, "Kathmandu Valley");
  assert.equal(ktm.estimate.maxDays, 5);
  assert.equal(ktm.charge, 150);
  assert.equal(far.estimate.zoneName, "Outside Valley");
  assert.equal(far.estimate.maxDays, 10);
  assert.equal(far.charge, 300);
});

test("Address text and GPS results are matched to a district", () => {
  const tree = {
    provinces: [
      { id: "bagmati", name: "Bagmati", code: null },
      { id: "gandaki", name: "Gandaki", code: null },
    ],
    districts: [
      { id: "kathmandu", provinceId: "bagmati", name: "Kathmandu" },
      { id: "lalitpur", provinceId: "bagmati", name: "Lalitpur" },
      { id: "kaski", provinceId: "gandaki", name: "Kaski" },
    ],
    areas: [
      { id: "kaski--pokhara", districtId: "kaski", name: "Pokhara Metropolitan City", type: "metro" },
    ],
  } as never;
  assert.equal(matchLocation(tree, "Baneshwor, Kathmandu")?.districtId, "kathmandu");
  assert.equal(matchLocation(tree, "Lakeside, Pokhara Metropolitan City")?.areaId, "kaski--pokhara");
  assert.equal(matchLocation(tree, "Jawalakhel", { district: "Lalitpur District" })?.districtId, "lalitpur");
  assert.equal(matchLocation(tree, "somewhere unknown"), null);
});

test("4. Changing destination changes zone, days and charge", () => {
  const a = quoteProduct(cfg(), product(), null, KTM, ZONES, [], NOW);
  const b = quoteProduct(cfg(), product(), null, CHITWAN, ZONES, [], NOW);
  assert.ok(a.available && b.available);
  assert.notEqual(a.estimate.zoneId, b.estimate.zoneId);
  assert.equal(a.charge, 100);
  assert.equal(b.charge, 200);
});

test("5. Estimate is computed from configuration, never a fixed date", () => {
  const later = new Date("2026-11-20T03:15:00Z");
  const a = estimateWindow(cfg(), VALLEY, 2, 3, NOW);
  const b = estimateWindow(cfg(), VALLEY, 2, 3, later);
  assert.equal(a.estimatedFrom, "2026-10-09");
  assert.equal(b.estimatedFrom, "2026-11-22");
});

test("Delivery days stay as entered; holidays and cut-off only nudge the end dates", () => {
  // Saturday off, Fri 9 Oct holiday. Wed 7 + 2 = Fri 9 (holiday) → Sat (off) → Sun 11;
  // Wed 7 + 3 = Sat 10 (off) → Sun 11
  const e = estimateWindow(
    cfg({ nonWorkingDays: [6], holidays: ["2026-10-09"], processingDays: 1 }),
    VALLEY,
    2,
    3,
    NOW,
  );
  assert.equal(e.estimatedFrom, "2026-10-11");
  assert.equal(e.estimatedTo, "2026-10-11");

  // 5–80 days is shown as 5–80, not inflated by skipping every Saturday on the way
  const long = estimateWindow(cfg({ nonWorkingDays: [6], processingDays: 2 }), VALLEY, 5, 80, NOW);
  assert.ok(long.minDays >= 5 && long.minDays <= 6, `min ${long.minDays}`);
  assert.ok(long.maxDays >= 80 && long.maxDays <= 81, `max ${long.maxDays}`);

  const cutoff = estimateWindow(cfg({ cutoffHour: 8 }), VALLEY, 1, 1, NOW);
  assert.equal(cutoff.estimatedFrom, "2026-10-09"); // started tomorrow
  assert.equal(storeNow("Asia/Kathmandu", NOW).hour, 9);
});

test("Date display mode", () => {
  assert.equal(
    deliveryLabel("2026-10-07", "2026-10-11", "2026-10-11", "date"),
    "Likely delivered by 11 Oct",
  );
  assert.equal(
    deliveryLabel("2026-10-07", "2026-10-09", "2026-10-11", "date"),
    "Likely delivered 9–11 Oct",
  );
});

test("Zone matching: area beats province, fallback when unmatched", () => {
  assert.equal(resolveZone(ZONES, loc("kaski", "gandaki", "kaski--pokhara"))?.id, "pokhara");
  assert.equal(resolveZone(ZONES, loc("kaski", "gandaki"))?.id, "gandaki");
  assert.equal(resolveZone(ZONES, loc("jhapa", "koshi"))?.id, "outside");
  assert.equal(resolveZone([VALLEY], loc("jhapa", "koshi")), null);
});

// ─── Shipping ─────────────────────────────────────────────────────────────────

test("6. Standard delivery uses the zone charge", () => {
  const r = quoteCartShipping(
    cfg(),
    [{ product: product(), quantity: 1, lineTotal: 500 }],
    KTM,
    ZONES,
    [],
    NOW,
  );
  assert.ok(r.ok);
  assert.equal(r.shippingCost, 100);
});

test("7/9. Custom delivery charge per zone", () => {
  const p = product({ fulfilment: { ...product().fulfilment!, chargeType: "custom" } });
  const rules = [
    {
      id: "a",
      productId: "p1",
      zoneId: "valley",
      isAvailable: true,
      minDays: null,
      maxDays: null,
      charge: 60,
    },
    {
      id: "b",
      productId: "p1",
      zoneId: "outside",
      isAvailable: true,
      minDays: null,
      maxDays: null,
      charge: 300,
    },
  ];
  const valley = quoteCartShipping(
    cfg(),
    [{ product: p, quantity: 1, lineTotal: 500 }],
    KTM,
    ZONES,
    rules,
    NOW,
  );
  const outside = quoteCartShipping(
    cfg(),
    [{ product: p, quantity: 1, lineTotal: 500 }],
    CHITWAN,
    ZONES,
    rules,
    NOW,
  );
  assert.ok(valley.ok && outside.ok);
  assert.equal(valley.shippingCost, 60);
  assert.equal(outside.shippingCost, 300);
});

test("8. Free delivery is Rs. 0 but keeps delivery times", () => {
  const p = product({ fulfilment: { ...product().fulfilment!, chargeType: "free" } });
  const r = quoteCartShipping(
    cfg(),
    [{ product: p, quantity: 1, lineTotal: 500 }],
    CHITWAN,
    ZONES,
    [],
    NOW,
  );
  assert.ok(r.ok);
  assert.equal(r.shippingCost, 0);
  assert.equal(r.estimate.minDays, 5);
});

test("10. Product override: not deliverable to a zone", () => {
  const rules = [
    {
      id: "x",
      productId: "p1",
      zoneId: "outside",
      isAvailable: false,
      minDays: null,
      maxDays: null,
      charge: null,
    },
  ];
  const r = quoteCartShipping(
    cfg(),
    [{ product: product(), quantity: 1, lineTotal: 500 }],
    CHITWAN,
    ZONES,
    rules,
    NOW,
  );
  assert.equal(r.ok, false);
});

test("Cart rules: highest / sum / per item + free threshold", () => {
  const a = product({ id: "a" });
  const b = product({ id: "b", fulfilment: { ...product().fulfilment!, chargeType: "custom" } });
  const rules = [
    {
      id: "r",
      productId: "b",
      zoneId: "valley",
      isAvailable: true,
      minDays: null,
      maxDays: null,
      charge: 150,
    },
  ];
  const lines = [
    { product: a, quantity: 2, lineTotal: 1000 },
    { product: b, quantity: 1, lineTotal: 500 },
  ];
  const run = (c: StoreConfig) => {
    const r = quoteCartShipping(c, lines, KTM, ZONES, rules, NOW);
    assert.ok(r.ok);
    return r.shippingCost;
  };
  assert.equal(run(cfg({ cartRule: "highest" })), 150);
  assert.equal(run(cfg({ cartRule: "sum" })), 250);
  assert.equal(run(cfg({ cartRule: "per_item" })), 350);
  assert.equal(run(cfg({ cartRule: "sum", freeShippingThreshold: 1500 })), 0);
});

// ─── Variants ─────────────────────────────────────────────────────────────────

const phone = product({
  id: "phone",
  attributes: [
    {
      name: "Colour",
      slug: "colour",
      options: [
        { value: "Black", label: "Black", images: ["/black.jpg"] },
        { value: "White", label: "White" },
      ],
    },
    {
      name: "Storage",
      slug: "storage",
      options: [
        { value: "128GB", label: "128GB" },
        { value: "256GB", label: "256GB" },
      ],
    },
    {
      name: "RAM",
      slug: "ram",
      options: [
        { value: "8GB", label: "8GB" },
        { value: "12GB", label: "12GB" },
      ],
    },
    { name: "Edition", slug: "edition", options: [{ value: "Std", label: "Std" }] },
  ],
  variants: [
    {
      id: "v1",
      attributes: { colour: "Black", storage: "128GB", ram: "8GB", edition: "Std" },
      price: 30000,
      compareAtPrice: 32000,
      stockQty: 5,
      sku: "B128",
      isActive: true,
      imageUrls: [],
    },
    {
      id: "v2",
      attributes: { colour: "Black", storage: "256GB", ram: "12GB", edition: "Std" },
      price: 34000,
      compareAtPrice: null,
      stockQty: 0,
      sku: "B256",
      isActive: true,
      imageUrls: [],
    },
    {
      id: "v3",
      attributes: { colour: "White", storage: "128GB", ram: "8GB", edition: "Std" },
      price: 30500,
      compareAtPrice: null,
      stockQty: 12,
      sku: "W128",
      isActive: true,
      imageUrls: ["/white-128.jpg"],
    },
  ],
});

test("11/12/17. More than 3 option types; exact combination lookup; missing combos unavailable", () => {
  assert.equal(phone.attributes.length, 4);
  const v = findVariant(phone, { colour: "White", storage: "128GB", ram: "8GB", edition: "Std" });
  assert.equal(v?.price, 30500); // 14. price per combination
  assert.equal(
    findVariant(phone, { colour: "White", storage: "256GB", ram: "12GB", edition: "Std" }),
    null,
  );
  assert.equal(optionState(phone, { colour: "White" }, "storage", "256GB"), "unavailable");
});

test("16. Variant stock: sold-out combination flagged without disabling the product", () => {
  assert.equal(
    optionState(phone, { colour: "Black", storage: "256GB" }, "ram", "12GB"),
    "out_of_stock",
  );
  assert.equal(optionState(phone, { colour: "Black" }, "storage", "128GB"), "available");
});

test("15. Images: colour photos, exact variant photos, storage change keeps colour photos", () => {
  assert.equal(selectionImages(phone, null, { colour: "Black" })?.[0]?.url, "/black.jpg");
  const w = findVariant(phone, { colour: "White", storage: "128GB", ram: "8GB", edition: "Std" });
  assert.equal(
    selectionImages(phone, w, {
      colour: "White",
      storage: "128GB",
      ram: "8GB",
      edition: "Std",
    })?.[0]?.url,
    "/white-128.jpg",
  );
  assert.equal(
    selectionImages(phone, null, { colour: "Black", storage: "256GB" })?.[0]?.url,
    "/black.jpg",
  );
});

test("Reconcile drops choices that no longer form a valid combination", () => {
  const next = reconcile(phone, { colour: "White", storage: "256GB" }, "colour");
  assert.equal(next["storage"], undefined);
});

// ─── Product form validation ──────────────────────────────────────────────────

const baseForm = {
  id: "phone",
  name: "Phone",
  categoryId: "c",
  price: 100,
  shippingChargeType: "standard",
  deliveryMode: "default",
  returnMode: "inherit",
  warrantyType: "none",
  guaranteeType: "none",
  expiryMode: "none",
} as const;

test("13. Combinations validate: duplicates and duplicate SKUs rejected; >3 options allowed", () => {
  const attrs = ["A", "B", "C", "D", "E"].map((n) => ({
    name: n,
    values: [{ label: "x", imageUrls: [] }],
  }));
  const row = (sku: string | null) => ({
    attributes: Object.fromEntries(attrs.map((a) => [a.name, "x"])),
    sku,
    price: 10,
    isActive: true,
    imageUrls: [],
  });
  assert.ok(
    productSchema.safeParse({ ...baseForm, attributes: attrs, variants: [row("S1")] }).success,
  );
  assert.equal(
    productSchema.safeParse({ ...baseForm, attributes: attrs, variants: [row("S1"), row("S2")] })
      .success,
    false,
  );
});

test("Validation: negative price/stock, bad delivery days, missing policy fields", () => {
  assert.equal(productSchema.safeParse({ ...baseForm, price: -5 }).success, false);
  assert.equal(productSchema.safeParse({ ...baseForm, stockQty: -1 }).success, false);
  assert.equal(
    productSchema.safeParse({
      ...baseForm,
      deliveryMode: "custom",
      zoneRules: [{ zoneId: "z", isAvailable: true, minDays: 5, maxDays: 2, charge: null }],
    }).success,
    false,
  );
  assert.equal(productSchema.safeParse({ ...baseForm, returnMode: "policy" }).success, false);
  assert.equal(productSchema.safeParse({ ...baseForm, warrantyType: "brand" }).success, false);
  assert.equal(productSchema.safeParse({ ...baseForm, expiryMode: "fixed" }).success, false);
  assert.equal(
    productSchema.safeParse({ ...baseForm, shippingChargeType: "custom", zoneRules: [] }).success,
    false,
  );
});

// ─── Returns / warranty / expiry ──────────────────────────────────────────────

const policy = {
  name: "7 Days Return",
  returnDays: 7,
  changeOfMind: true,
  damaged: true,
  defective: true,
  wrongItem: true,
  missingParts: false,
  requiresUnused: true,
  requiresOriginalPackaging: true,
  requiresTags: false,
  returnShippingPaidBy: "store" as const,
  description: null,
};

test("21–25. Return terms: no returns, 7 days, custom period, sources", () => {
  assert.equal(
    returnTermsFromPolicy({ ...policy, name: "No Returns", returnDays: 0 }, "store").returnable,
    false,
  );
  const seven = returnTermsFromPolicy(policy, "category");
  assert.equal(seven.short, "7 Days Return");
  assert.equal(seven.source, "category");
  assert.ok(seven.reasons.includes("Change of mind"));
  const custom = returnTermsFromPolicy(policy, "product", 15);
  assert.equal(custom.short, "15 Days Return");
  assert.equal(custom.source, "product");
});

test("26–29. Warranty / guarantee labels", () => {
  assert.equal(warrantyLabel("none", null, null), null);
  assert.equal(warrantyLabel("seller", 6, "months"), "6 Months Seller Warranty");
  assert.equal(warrantyLabel("brand", 1, "years"), "1 Year Brand Warranty");
  assert.equal(warrantyLabel("custom", 18, "months"), "18 Months Warranty");
  assert.equal(guaranteeLabel("available", 6, "months"), "6 Months Guarantee");
});

test("30–32. Expiry: none, fixed date, shelf life", () => {
  assert.equal(expiryLabel("none", null, null, null), null);
  assert.equal(expiryLabel("fixed", "2027-03-31", null, null), "Best before 31 Mar 2027");
  assert.equal(expiryLabel("shelf_life", null, 2, "years"), "Shelf life 2 years from manufacture");
});

// ─── Review photos ────────────────────────────────────────────────────────────

test("34/35. Review photos: JPG/PNG/WEBP accepted by content, others rejected", () => {
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
  const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]);
  const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
  assert.equal(sniffImage(jpg)?.ext, "jpg");
  assert.equal(sniffImage(png)?.ext, "png");
  assert.equal(sniffImage(webp)?.ext, "webp");
  assert.equal(sniffImage(svg), null);
  const ok = validatePhotos([jpg, png].map((b) => ({ base64: b.toString("base64") })));
  assert.ok(ok.ok && ok.photos.length === 2);
  // A text file renamed to .jpg / declared as image/jpeg is still rejected.
  assert.equal(validatePhotos([{ base64: svg.toString("base64") }]).ok, false);
  const big = Buffer.concat([jpg, Buffer.alloc(5 * 1024 * 1024)]);
  assert.equal(validatePhotos([{ base64: big.toString("base64") }]).ok, false);
});

// ─── Admin variant combinations ──────────────────────────────────────────────

import { fillCombinations } from "../src/lib/admin/variant-combos";

test("variants: adding a watt value fills it for every colour, copying colour price", () => {
  const val = (label: string) => ({ label, swatch: null, imageUrls: [] });
  const row = (colour: string, watt: string, price: number) => ({
    attributes: { Colour: colour, Watt: watt },
    sku: `${colour}-${watt}`,
    barcode: null,
    price,
    compareAtPrice: price * 2,
    stockQty: 5,
    lowStockThreshold: null,
    weightKg: null,
    isActive: true,
    imageUrls: [],
  });
  const attrs = [
    { name: "Colour", values: [val("Pink"), val("White")] },
    { name: "Watt", values: [val("12w"), val("14w")] },
  ];
  const out = fillCombinations(
    attrs,
    [row("Pink", "12w", 1233), row("White", "12w", 950)],
    (c) => c.Watt === "14w",
    100,
    null,
  );
  assert.deepEqual(
    out.map((v) => `${v.attributes.Colour}/${v.attributes.Watt}`),
    ["Pink/12w", "Pink/14w", "White/12w", "White/14w"],
  );
  const pink14 = out[1]!;
  assert.equal(pink14.price, 1233);
  assert.equal(pink14.sku, null);
  assert.equal(pink14.stockQty, null);
  assert.equal(out[3]!.price, 950);
});

test("variants: new option type assigns its first value to existing rows", () => {
  const val = (label: string) => ({ label, swatch: null, imageUrls: [] });
  const out = fillCombinations(
    [
      { name: "Colour", values: [val("Black")] },
      { name: "Size", values: [val("S"), val("M")] },
    ],
    [
      {
        attributes: { Colour: "Black" },
        sku: "B",
        barcode: null,
        price: 10,
        compareAtPrice: null,
        stockQty: 1,
        lowStockThreshold: null,
        weightKg: null,
        isActive: true,
        imageUrls: [],
      },
    ],
    () => true,
    0,
    null,
  );
  assert.deepEqual(
    out.map((v) => [v.attributes.Size, v.sku]),
    [
      ["S", "B"],
      ["M", null],
    ],
  );
});
