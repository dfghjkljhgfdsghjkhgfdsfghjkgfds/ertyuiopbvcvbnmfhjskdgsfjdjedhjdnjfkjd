/**
 * STOREFRONT DELIVERY / ADDRESS SERVER FUNCTIONS — LightMart
 * Safe to import from components; server code is lazy-loaded in handlers.
 *
 *   getLocationTree        province → district → area dropdown data
 *   getProductDeliveryQuote "Likely delivered in 2–3 days · Rs. 100" for a destination
 *   checkCartLine          server stock/variant check before "Add to cart"
 *   listMyAddresses / saveMyAddress / deleteMyAddress / setDefaultAddress
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { ProductDeliveryQuote } from "@/lib/fulfilment";
import type { LocationTree } from "@/lib/db/repositories/shipping.repo";
import type { SavedAddress } from "@/lib/addresses.server";

import { NEPAL_LOCATIONS } from "@shared/constants/nepal-locations";

export type { LocationTree, SavedAddress };

const fallbackLocationTree: LocationTree = {
  provinces: [...NEPAL_LOCATIONS.provinces].sort((a, b) => a.sortOrder - b.sortOrder),
  districts: [...NEPAL_LOCATIONS.districts].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  ),
  areas: NEPAL_LOCATIONS.areas,
};

export const getLocationTree = createServerFn({ method: "GET" }).handler(
  async (): Promise<LocationTree> => {
    if (process.env["USE_DB"] === "false") return fallbackLocationTree;
    const { dbGetLocationTree } = await import("@/lib/db/repositories/shipping.repo");
    return dbGetLocationTree();
  },
);

// Matches the Destination type (see fulfilment.ts): label + dropdown ids.
const destinationSchema = z.object({
  city: z.string().trim().min(2).max(100),
  provinceId: z.string().max(80).nullable().optional(),
  districtId: z.string().max(80).nullable().optional(),
  areaId: z.string().max(160).nullable().optional(),
  wardNumber: z.number().int().min(1).max(99).nullable().optional(),
  localityId: z.string().max(160).nullable().optional(),
  localityName: z.string().trim().max(120).nullable().optional(),
});

export const getProductDeliveryQuote = createServerFn({ method: "POST" })
  .validator(
    z.object({
      productId: z.string().min(1).max(160),
      variantId: z.string().max(160).nullable().optional(),
      destination: destinationSchema,
    }),
  )
  .handler(async ({ data }): Promise<ProductDeliveryQuote | null> => {
    const [{ dbGetProductsByIds }, { getServerStoreConfig }, delivery] = await Promise.all([
      import("@/lib/db/repositories/products.repo"),
      import("@/lib/orders"),
      import("@/lib/delivery.server"),
    ]);
    const [products, config, ctx] = await Promise.all([
      dbGetProductsByIds([data.productId]),
      getServerStoreConfig(),
      delivery.loadDeliveryContext(data.destination, [data.productId]),
    ]);
    const product = products[0];
    if (!product) return null;
    if (!ctx.resolved.ok)
      return { available: false, reason: ctx.resolved.error, destinationLabel: "" };
    const variant = data.variantId
      ? (product.variants.find((v) => v.id === data.variantId) ?? null)
      : null;
    return delivery.quoteProduct(
      config,
      product,
      variant,
      ctx.resolved.location,
      ctx.zones,
      ctx.rules,
    );
  });

/**
 * Server-side check before adding to the cart: product published, variant
 * exists & active, enough stock for the requested total quantity.
 *
 * Uses fallback to static data when USE_DB is not enabled.
 */
export const checkCartLine = createServerFn({ method: "POST" })
  .validator(
    z.object({
      productId: z.string().min(1).max(160),
      variantId: z.string().max(160).nullable(),
      quantity: z.number().int().min(1).max(999),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<
      { ok: true; maxQty: number | null } | { ok: false; error: string; maxQty?: number }
    > => {
      try {
        const USE_DB = process.env["USE_DB"] !== "false";
        let product;
        
        if (USE_DB) {
          const { dbGetProductsByIds } = await import("@/lib/db/repositories/products.repo");
          product = (await dbGetProductsByIds([data.productId]))[0];
        } else {
          // Fallback to static data
          const { getProduct } = await import("@/lib/products");
          product = getProduct(data.productId);
        }
        
        if (!product || !product.isPublished)
          return { ok: false, error: "This product is no longer available." };
        
        // Safely handle variants array
        const variants = product.variants ?? [];
        const hasVariants = variants.some((v) => v.isActive !== false);
        const variant = data.variantId ? variants.find((v) => v.id === data.variantId) : null;
        
        if (hasVariants && !variant)
          return { ok: false, error: "Please select the product options." };
        
        if (variant && variant.isActive === false) {
          return { ok: false, error: "This option is currently unavailable." };
        }
        
        // Check inventory tracking and backorder settings
        const trackInventory = product.trackInventory ?? true;
        const allowBackorder = product.fulfilment?.allowBackorder ?? false;
        
        if (!trackInventory || allowBackorder)
          return { ok: true, maxQty: null };
        
        // Product-level 0 = admin marked the whole product out of stock
        const stock =
          product.stockQty !== null && product.stockQty <= 0
            ? 0
            : variant
              ? variant.stockQty
              : product.stockQty;
        
        if (stock === null) return { ok: true, maxQty: null };
        if (stock <= 0) return { ok: false, error: "This item is out of stock.", maxQty: 0 };
        if (data.quantity > stock) {
          return { ok: false, error: `Only ${stock} left in stock.`, maxQty: stock };
        }
        
        return { ok: true, maxQty: stock };
      } catch (err) {
        // Log the error for debugging but return user-friendly message
        console.error("[checkCartLine] Error:", err);
        return {
          ok: false,
          error: "Unable to verify this item. Please try again.",
        };
      }
    },
  );

// ─── Address book (signed-in customers) ──────────────────────────────────────

async function requireCustomerId(): Promise<string> {
  const { readSession } = await import("@/lib/session.server");
  const session = await readSession("customer");
  if (!session) throw new Error("Please sign in to manage your addresses.");
  return session.sub;
}

export const listMyAddresses = createServerFn({ method: "GET" }).handler(
  async (): Promise<SavedAddress[]> => {
    const { readSession } = await import("@/lib/session.server");
    const session = await readSession("customer");
    if (!session) return [];
    const { listCustomerAddresses } = await import("@/lib/addresses.server");
    return listCustomerAddresses(session.sub);
  },
);

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .refine(
    (v) => /^(\+?977[\s-]?)?(9[6-8]\d{8}|0?\d{1,2}[\s-]?\d{6,7})$/.test(v),
    "Enter a valid Nepal phone number",
  );

export const addressInputSchema = z.object({
  label: z.string().trim().max(30).nullable().optional(),
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  phone,
  email: z.string().trim().email("Enter a valid email").max(160).nullable().optional(),
  provinceId: z.string().min(1, "Province is required").max(80),
  districtId: z.string().min(1, "District is required").max(80),
  areaId: z.string().max(160).nullable(),
  areaName: z.string().trim().max(120).nullable(),
  ward: z.string().trim().max(10).nullable(),
  wardNumber: z.number().int().min(1).max(99).nullable().optional(),
  localityId: z.string().max(160).nullable().optional(),
  localityName: z.string().trim().max(120).nullable().optional(),
  address: z.string().trim().min(3, "Full address is required").max(300),
  landmark: z.string().trim().max(160).nullable(),
  isDefault: z.boolean().optional(),
});

export const saveMyAddress = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(80).nullable(), address: addressInputSchema }))
  .handler(async ({ data }) => {
    const userId = await requireCustomerId();
    const { saveCustomerAddress } = await import("@/lib/addresses.server");
    return saveCustomerAddress(userId, data.id, data.address);
  });

export const deleteMyAddress = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const userId = await requireCustomerId();
    const { deleteCustomerAddress } = await import("@/lib/addresses.server");
    await deleteCustomerAddress(userId, data.id);
    return { success: true };
  });

export const setDefaultAddress = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const userId = await requireCustomerId();
    const { setDefaultCustomerAddress } = await import("@/lib/addresses.server");
    return { success: await setDefaultCustomerAddress(userId, data.id) };
  });

// ─── Reverse geocoding ("Use my current location") ───────────────────────────

export type GeocodedLocation = {
  /** Short label for the header + delivery quote, e.g. "Baneshwor, Kathmandu" */
  city: string;
  /** Full street-level address */
  fullAddress: string;
  area: string | null;
  municipality: string | null;
  district: string | null;
  province: string | null;
};

/**
 * Coordinates → street-level address via OpenStreetMap Nominatim. Runs on the
 * server so the request carries a proper User-Agent (Nominatim usage policy).
 */
export const reverseGeocode = createServerFn({ method: "GET" })
  .validator(
    z.object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    }),
  )
  .handler(async ({ data }): Promise<GeocodedLocation | null> => {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", data.lat.toFixed(6));
    url.searchParams.set("lon", data.lng.toFixed(6));
    url.searchParams.set("zoom", "18");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("accept-language", "en");
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "BatteryMandu/1.0 (delivery location lookup)" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        display_name?: string;
        address?: Record<string, string | undefined>;
      };
      const a = json.address ?? {};
      const area =
        a["neighbourhood"] ?? a["suburb"] ?? a["quarter"] ?? a["hamlet"] ?? a["residential"] ?? null;
      const municipality =
        a["city"] ?? a["town"] ?? a["village"] ?? a["municipality"] ?? a["city_district"] ?? null;
      const district = (a["county"] ?? a["state_district"] ?? null)?.replace(/ District$/i, "") ?? null;
      const province = a["state"] ?? null;
      const city = [area, municipality ?? district]
        .filter((v, i, arr): v is string => !!v && arr.indexOf(v) === i)
        .join(", ");
      if (!city) return null;
      const street = [a["house_number"], a["road"]].filter(Boolean).join(" ");
      return {
        city: city.slice(0, 100),
        fullAddress: [street, area, municipality, district, province].filter(Boolean).join(", "),
        area,
        municipality,
        district,
        province,
      };
    } catch (err) {
      console.error("[reverseGeocode]", err instanceof Error ? err.message : err);
      return null;
    }
  });
