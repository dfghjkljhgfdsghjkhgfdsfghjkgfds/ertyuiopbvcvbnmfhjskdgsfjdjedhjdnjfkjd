/**
 * SERVER CACHE — ADS Wholesaler (SERVER ONLY)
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
 * for changes made elsewhere (direct SQL).
 *
 * Serverless hosting runs several instances, each with its own memory, so an
 * admin save on one instance used to leave the others serving old data for
 * minutes. Every invalidation therefore also bumps a version number in the
 * database (store_settings "_cache.version"); each instance checks it at most
 * every few seconds and drops its cache when it changed.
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

// ─── Cross-instance invalidation ─────────────────────────────────────────────

const VERSION_KEY = "_cache.version";
const VERSION_CHECK_MS = 4_000;
const sync = globalThis as unknown as {
  __lmVersion?: string | null;
  __lmVersionAt?: number;
  __lmVersionCheck?: Promise<void> | null;
};

async function readVersion(): Promise<string | null> {
  const [{ db }, { storeSettings }, { eq }] = await Promise.all([
    import("@/lib/db/client"),
    import("@/lib/db/schema/store"),
    import("drizzle-orm"),
  ]);
  const rows = await db
    .select({ value: storeSettings.value })
    .from(storeSettings)
    .where(eq(storeSettings.key, VERSION_KEY))
    .limit(1);
  return rows[0]?.value ?? null;
}

/** Drop this instance's cache if another instance saved something since we last looked. */
function syncVersion(): Promise<void> {
  if (Date.now() - (sync.__lmVersionAt ?? 0) < VERSION_CHECK_MS) return Promise.resolve();
  sync.__lmVersionCheck ??= readVersion()
    .then((v) => {
      if (sync.__lmVersion !== undefined && v !== sync.__lmVersion) clearLocal();
      sync.__lmVersion = v;
    })
    .catch(() => {
      // database unreachable — keep serving what we have
    })
    .finally(() => {
      sync.__lmVersionAt = Date.now();
      sync.__lmVersionCheck = null;
    });
  // Never hold a request up for long on the check
  return Promise.race([
    sync.__lmVersionCheck,
    new Promise<void>((r) => setTimeout(r, 1_500)),
  ]);
}

/** Tell every other instance to drop its cache (fire and forget). */
function bumpVersion(): void {
  const version = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  sync.__lmVersion = JSON.stringify(version); // we already cleared our own cache
  sync.__lmVersionAt = Date.now();
  const write = (async () => {
    const [{ db }, { storeSettings }] = await Promise.all([
      import("@/lib/db/client"),
      import("@/lib/db/schema/store"),
    ]);
    const now = new Date().toISOString();
    await db
      .insert(storeSettings)
      .values({ key: VERSION_KEY, value: JSON.stringify(version), updatedAt: now })
      .onConflictDoUpdate({
        target: storeSettings.key,
        set: { value: JSON.stringify(version), updatedAt: now },
      });
  })().catch((err) => console.error("[cache] version bump failed", err));
  vercelWaitUntil()?.(write);
}

export async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  if (typeof window === "undefined" && process.env["USE_DB"] !== "false") await syncVersion();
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

function clearLocal(): void {
  store.__lmEpoch = store.__lmEpoch! + 1;
  entries.clear();
  inflight.clear();
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    clearLocal();
    bumpVersion();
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
