/**
 * PRICE GATE — B2B wholesale rule
 * ─────────────────────────────────────────────────────────────────────────────
 * Prices are only for registered, signed-in customers (or admins). For guests
 * every price field is zeroed on the SERVER before data leaves it, so prices
 * can't be read from page HTML or network responses either.
 *
 * Products sent to guests carry `priceHidden: true`; the UI shows a
 * "Sign in to see price" call-to-action instead of a price.
 */

import { readSession } from "@/lib/session.server";

// userId → { active, checkedAt } so every product read doesn't hit the users table
const activeCache = new Map<string, { active: boolean; at: number }>();
const ACTIVE_TTL_MS = 60_000;

/** Forget cached approval (call after approving / rejecting / deactivating a customer). */
export function clearPriceGateCache(userId?: string): void {
  if (userId) activeCache.delete(userId);
  else activeCache.clear();
}

/** The account behind a valid token must exist, be active and be an approved business. */
export async function isActiveCustomer(userId: string): Promise<boolean> {
  const hit = activeCache.get(userId);
  if (hit && Date.now() - hit.at < ACTIVE_TTL_MS) return hit.active;
  const { dbGetUserById } = await import("@/lib/db/repositories/users.repo");
  const user = await dbGetUserById(userId);
  const active =
    !!user && user.isActive !== false && (user as { businessStatus?: string }).businessStatus !== "pending" && (user as { businessStatus?: string }).businessStatus !== "rejected";
  activeCache.set(userId, { active, at: Date.now() });
  return active;
}

/** True when the current request belongs to a signed-in, active customer or admin. */
export async function viewerCanSeePrices(): Promise<boolean> {
  try {
    const customer = await readSession("customer");
    if (customer && (await isActiveCustomer(customer.sub))) return true;
    if (await readSession("admin")) return true;
  } catch {
    /* no request context / bad cookie → treat as guest */
  }
  return false;
}

type Priced = {
  price?: unknown;
  compareAtPrice?: unknown;
  discountPercent?: unknown;
  variants?: unknown;
  priceHidden?: boolean;
};

function looksLikeProduct(v: unknown): v is Priced & Record<string, unknown> {
  return (
    !!v &&
    typeof v === "object" &&
    "price" in (v as object) &&
    "id" in (v as object) &&
    "name" in (v as object)
  );
}

function redactOne<T>(p: T): T {
  if (!looksLikeProduct(p)) return p;
  const variants = Array.isArray(p.variants)
    ? (p.variants as Record<string, unknown>[]).map((v) => ({
        ...v,
        price: 0,
        compareAtPrice: null,
      }))
    : p.variants;
  return {
    ...p,
    price: 0,
    compareAtPrice: null,
    discountPercent: null,
    variants,
    priceHidden: true,
  } as T;
}

/** Strip prices from a product, a product list, or `{ products: [...] }`-shaped results. */
export function redactPrices<T>(data: T): T {
  if (Array.isArray(data)) return data.map((x) => redactPrices(x)) as T;
  if (looksLikeProduct(data)) return redactOne(data);
  if (data && typeof data === "object") {
    const out: Record<string, unknown> = { ...(data as Record<string, unknown>) };
    let touched = false;
    for (const [k, v] of Object.entries(out)) {
      if (Array.isArray(v) && v.some(looksLikeProduct)) {
        out[k] = v.map((x) => redactOne(x));
        touched = true;
      } else if (looksLikeProduct(v)) {
        out[k] = redactOne(v);
        touched = true;
      }
    }
    return (touched ? out : data) as T;
  }
  return data;
}

/** Apply the gate: return data untouched for signed-in viewers, redacted for guests. */
export async function gatePrices<T>(data: T): Promise<T> {
  return (await viewerCanSeePrices()) ? data : redactPrices(data);
}

/** cachedRead() + price gate — for storefront product reads. */
export async function gatedCachedRead<T>(
  name: string,
  args: unknown[],
  load: () => Promise<T>,
): Promise<T> {
  const { cachedRead } = await import("@/lib/server-cache");
  return gatePrices(await cachedRead(name, args, load));
}
