/**
 * SERVER CACHE — LightMart (SERVER ONLY)
 * ─────────────────────────────────────────────────────────────────────────────
 * The database is far away (every query is a few hundred ms round trip), so
 * read-mostly storefront data is kept in process memory for a short time.
 *
 *   cached(key, ttlMs, loader)  — returns the cached value, or runs `loader`
 *                                 once even if many requests ask at the same time.
 *   invalidateCache(prefix?)    — drop entries (all of them when no prefix).
 *
 * Every admin write clears the cache (see requireAdmin / writeAuditLog), so
 * changes in the admin panel show up immediately. The TTL is only a backstop
 * for changes made elsewhere (other server instances, direct SQL).
 */

type Entry = { value: unknown; expires: number; epoch: number };

const store = globalThis as unknown as {
  __lmCache?: Map<string, Entry>;
  __lmInflight?: Map<string, Promise<unknown>>;
  __lmEpoch?: number;
};
const entries = (store.__lmCache ??= new Map());
const inflight = (store.__lmInflight ??= new Map());
store.__lmEpoch ??= 0;

const MAX_ENTRIES = 2000;

export async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = entries.get(key);
  const fresh = hit && hit.epoch === store.__lmEpoch;
  if (fresh && hit.expires > now) return hit.value as T;

  const running = inflight.get(key);
  // Expired but not invalidated: answer instantly with the old value and
  // refresh in the background, so visitors never wait on the database for it.
  // Signed-in user lookups are always re-checked.
  if (fresh && !key.startsWith("user:")) {
    if (running) return hit.value as T;
    const refresh = load().catch(() => hit.value as T);
    // Serverless instances freeze once the response is sent, which would leave
    // the refresh (and its DB connection) stuck — keep the function alive for it.
    if (!process.env["VERCEL"]) return hit.value as T;
    const waitUntil = vercelWaitUntil();
    if (!waitUntil) return refresh;
    waitUntil(refresh);
    return hit.value as T;
  }
  if (running) return running as Promise<T>;
  return load();

  function load(): Promise<T> {
    const epoch = store.__lmEpoch!;
    const p = loader()
      .then((value) => {
        // Don't store a result that was loaded before an invalidation finished.
        if (epoch === store.__lmEpoch) {
          if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value!);
          entries.set(key, { value, expires: Date.now() + ttlMs, epoch });
        }
        return value;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  }
}

/** Vercel's per-request waitUntil (what @vercel/functions' waitUntil uses). */
function vercelWaitUntil(): ((p: Promise<unknown>) => void) | undefined {
  const ctx = (
    globalThis as {
      [k: symbol]: { get?: () => { waitUntil?: (p: Promise<unknown>) => void } } | undefined;
    }
  )[Symbol.for("@vercel/request-context")];
  return ctx?.get?.()?.waitUntil;
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    store.__lmEpoch = store.__lmEpoch! + 1;
    entries.clear();
    inflight.clear();
    return;
  }
  for (const key of [...entries.keys()]) if (key.startsWith(prefix)) entries.delete(key);
  for (const key of [...inflight.keys()]) if (key.startsWith(prefix)) inflight.delete(key);
}

/** Common TTLs */
export const TTL = {
  /** Store settings, categories, brands, homepage layout */
  config: 5 * 60_000,
  /** Product lists / details (stock changes with every order) */
  products: 60_000,
  /** Signed-in user lookups for session checks */
  session: 30_000,
} as const;

/** Cache a storefront read keyed by function name + arguments. */
export function cachedRead<T>(
  name: string,
  args: unknown[],
  load: () => Promise<T>,
  ttlMs: number = TTL.products,
): Promise<T> {
  return cached(`sf:${name}:${JSON.stringify(args)}`, ttlMs, () =>
    load().then((value) => {
      primeProductDetails(value);
      return value;
    }),
  );
}

/**
 * Product lists (shop, homepage sections, category pages) contain fully
 * assembled products — store each one as its product-detail entry too, so
 * opening a product from a list doesn't hit the database again.
 */
function primeProductDetails(value: unknown): void {
  if (!Array.isArray(value)) return;
  const epoch = store.__lmEpoch!;
  const expires = Date.now() + TTL.products;
  for (const item of value) {
    const p = item as { id?: unknown; variants?: unknown; images?: unknown; isPublished?: unknown };
    if (typeof p?.id !== "string" || !Array.isArray(p.variants) || !Array.isArray(p.images))
      continue;
    if (p.isPublished === false) continue;
    const key = `sf:dbGetProduct:${JSON.stringify([p.id])}`;
    if (!entries.has(key)) entries.set(key, { value: item, expires, epoch });
  }
}
