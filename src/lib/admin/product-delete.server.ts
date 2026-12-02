/**
 * PERMANENT PRODUCT DELETE (SERVER ONLY) — used by product-delete-fn.ts
 * Order lines are not touched (they keep their own name / SKU / price copy).
 */

const MAX_TRIES = 5;
const LOCK_MS = 10 * 60_000;
const failures = new Map<string, { count: number; until: number }>();

export function codeMatches(given: string): boolean {
  const expected = (process.env["ADMIN_DELETE_CODE"] || "9090").trim();
  const a = given.trim();
  // Constant-time compare
  let diff = a.length ^ expected.length;
  for (let i = 0; i < Math.max(a.length, expected.length); i++)
    diff |= (a.charCodeAt(i) || 0) ^ (expected.charCodeAt(i) || 0);
  return diff === 0;
}

/** Throws a friendly error for a wrong code; locks after repeated failures. */
export function checkDeleteCode(adminId: string, code: string): void {
  const f = failures.get(adminId);
  if (f && f.until > Date.now()) {
    const mins = Math.ceil((f.until - Date.now()) / 60_000);
    throw new Error(`Too many wrong codes. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`);
  }
  if (!codeMatches(code)) {
    const count = (f && f.until !== 0 && f.until <= Date.now() ? 0 : (f?.count ?? 0)) + 1;
    failures.set(adminId, { count, until: count >= MAX_TRIES ? Date.now() + LOCK_MS : 0 });
    const left = MAX_TRIES - count;
    throw new Error(
      left > 0
        ? `Wrong delete code. ${left} attempt${left === 1 ? "" : "s"} left.`
        : "Wrong delete code. Deleting is locked for 10 minutes.",
    );
  }
  failures.delete(adminId);
}

export async function permanentlyDeleteProducts(
  inputIds: string[],
  adminId: string | null,
): Promise<Array<{ id: string; name: string }>> {
  const { db } = await import("@/lib/db/client");
  const { products } = await import("@/lib/db/schema/catalog");
  const { featuredSections } = await import("@/lib/db/schema/homepage");
  const { inArray, isNull, eq } = await import("drizzle-orm");
  const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

  const ids = [...new Set(inputIds)];
  const rows = await db
    .select({ id: products.id, name: products.name, sku: products.sku })
    .from(products)
    .where(inArray(products.id, ids));
  if (rows.length === 0) throw new Error("Those products no longer exist.");
  const found = rows.map((r) => r.id);

  await db.transaction(async (tx) => {
    // Unpin from homepage sections (stored as a JSON id list)
    const secs = await tx
      .select({ id: featuredSections.id, productIds: featuredSections.productIds })
      .from(featuredSections)
      .where(isNull(featuredSections.deletedAt));
    for (const s of secs) {
      let list: string[] = [];
      try {
        list = JSON.parse(s.productIds ?? "[]") as string[];
      } catch {
        continue;
      }
      const kept = list.filter((x) => !found.includes(x));
      if (kept.length !== list.length)
        await tx
          .update(featuredSections)
          .set({ productIds: JSON.stringify(kept), updatedAt: new Date().toISOString() })
          .where(eq(featuredSections.id, s.id));
    }
    // Images, variants, attributes, specs, reviews, stock log, zone rules,
    // extra categories and voucher restrictions are removed by ON DELETE CASCADE.
    await tx.delete(products).where(inArray(products.id, found));
  });

  for (const r of rows) {
    await writeAuditLog({
      userId: adminId,
      action: "delete",
      resource: "products",
      resourceId: r.id,
      oldValue: { name: r.name, sku: r.sku, permanent: true },
    });
  }
  return rows.map((r) => ({ id: r.id, name: r.name }));
}
