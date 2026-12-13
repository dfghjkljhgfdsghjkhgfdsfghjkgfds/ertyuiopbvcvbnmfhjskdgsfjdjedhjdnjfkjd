/**
 * PROMO CODE ENGINE — ADS Wholesaler (SERVER ONLY)
 * ─────────────────────────────────────────────────────────────────────────────
 * validatePromoCode() decides whether a code can be used on a cart and how
 * much it takes off. It is called twice: when the shopper taps "Apply" (for
 * display) and again inside order placement with server-computed line totals,
 * so the client can never inflate a discount.
 *
 * Rules, in order:
 *   1. Code exists, is not archived, and is switched on.
 *   2. Current time is inside validFrom / validUntil.
 *   3. Total uses < maxUses.
 *   4. Audience: "users" codes only work for the customer accounts listed.
 *   5. Per-customer limit (counted by account, or by email for guests).
 *   6. Scope: whole cart, or only lines for chosen products / categories.
 *   7. Minimum order amount, checked against the eligible subtotal.
 *   8. Discount: percent of eligible subtotal, fixed amount (capped at the
 *      eligible subtotal), or free shipping.
 */

import { db } from "@/lib/db/client";
import {
  vouchers,
  voucherProductRestrictions,
  voucherCategoryRestrictions,
  voucherUserRestrictions,
  voucherUses,
} from "@/lib/db/schema/promotions";
import { orders } from "@/lib/db/schema/commerce";
import { products } from "@/lib/db/schema/catalog";
import { eq, and, isNull, inArray, sql } from "drizzle-orm";

export type PromoValidationResult = {
  isValid: boolean;
  error?: string;
  /** Amount taken off the merchandise subtotal (0 for free-shipping codes) */
  discountAmount: number;
  /** true = shipping should be charged at 0 */
  freeShipping: boolean;
  promoApplied?: string;
  voucherId?: string;
  description?: string | null;
};

export type PromoCartLine = { productId: string; lineTotal: number; quantity: number };

function fail(error: string): PromoValidationResult {
  return { isValid: false, error, discountAmount: 0, freeShipping: false };
}

/** Parse stored dates. Old rows hold "YYYY-MM-DDTHH:mm" without a zone — treat those as UTC. */
function parseDate(value: string | null): number | null {
  if (!value) return null;
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  const t = Date.parse(hasZone ? value : `${value}Z`);
  return Number.isNaN(t) ? null : t;
}

function money(n: number): string {
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export async function validatePromoCode(
  code: string,
  customer: { userId: string | null; email?: string | null },
  cartItems: PromoCartLine[],
): Promise<PromoValidationResult> {
  const normalizedCode = code.trim().toUpperCase();
  if (!normalizedCode) return fail("Please enter a promo code.");

  const voucher = await db
    .select()
    .from(vouchers)
    .where(and(eq(vouchers.code, normalizedCode), isNull(vouchers.deletedAt)))
    .then((rows) => rows[0]);

  if (!voucher) return fail("Invalid promo code.");
  if (!voucher.isActive) return fail("This promo code is no longer available.");

  const now = Date.now();
  const from = parseDate(voucher.validFrom);
  const until = parseDate(voucher.validUntil);
  if (from !== null && now < from) return fail("This promo code is not active yet.");
  if (until !== null && now > until) return fail("This promo code has expired.");

  if (voucher.maxUses !== null && voucher.usesCount >= voucher.maxUses) {
    return fail("This promo code has reached its usage limit.");
  }

  // ── Audience ────────────────────────────────────────────────────────────────
  if (voucher.audience === "users") {
    if (!customer.userId) return fail("Please log in to use this promo code.");
    const allowed = await db
      .select({ id: voucherUserRestrictions.id })
      .from(voucherUserRestrictions)
      .where(
        and(
          eq(voucherUserRestrictions.voucherId, voucher.id),
          eq(voucherUserRestrictions.userId, customer.userId),
        ),
      )
      .then((rows) => rows[0]);
    if (!allowed) return fail("This promo code is not valid for your account.");
  }

  // ── Per-customer limit ─────────────────────────────────────────────────────
  if (voucher.perUserLimit > 0 && (customer.userId || customer.email)) {
    const who = customer.userId
      ? eq(voucherUses.userId, customer.userId)
      : sql`lower(${orders.email}) = ${customer.email!.toLowerCase()}`;
    const used = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(voucherUses)
      .leftJoin(orders, eq(voucherUses.orderId, orders.id))
      .where(and(eq(voucherUses.voucherId, voucher.id), who))
      .then((rows) => rows[0]?.n ?? 0);
    if (used >= voucher.perUserLimit) {
      return fail(
        voucher.perUserLimit === 1
          ? "You have already used this promo code."
          : `You can use this promo code only ${voucher.perUserLimit} times.`,
      );
    }
  }

  // ── Scope → eligible subtotal ──────────────────────────────────────────────
  let eligibleSubtotal = 0;
  if (voucher.appliesTo === "products") {
    const rows = await db
      .select({ productId: voucherProductRestrictions.productId })
      .from(voucherProductRestrictions)
      .where(eq(voucherProductRestrictions.voucherId, voucher.id));
    const allowed = new Set(rows.map((r) => r.productId));
    for (const item of cartItems)
      if (allowed.has(item.productId)) eligibleSubtotal += item.lineTotal;
    if (eligibleSubtotal === 0) {
      return fail("This promo code doesn't apply to the products in your cart.");
    }
  } else if (voucher.appliesTo === "categories") {
    const rows = await db
      .select({ categoryId: voucherCategoryRestrictions.categoryId })
      .from(voucherCategoryRestrictions)
      .where(eq(voucherCategoryRestrictions.voucherId, voucher.id));
    const allowedCats = new Set(rows.map((r) => r.categoryId));
    const ids = [...new Set(cartItems.map((i) => i.productId))];
    const productCats =
      ids.length > 0
        ? await db
            .select({ id: products.id, categoryId: products.categoryId })
            .from(products)
            .where(inArray(products.id, ids))
        : [];
    const catOf = new Map(productCats.map((p) => [p.id, p.categoryId]));
    for (const item of cartItems) {
      if (allowedCats.has(catOf.get(item.productId) ?? "")) eligibleSubtotal += item.lineTotal;
    }
    if (eligibleSubtotal === 0) {
      return fail("This promo code doesn't apply to the categories in your cart.");
    }
  } else {
    for (const item of cartItems) eligibleSubtotal += item.lineTotal;
  }

  if (voucher.minOrderAmount && eligibleSubtotal < voucher.minOrderAmount) {
    return fail(
      `Add ${money(voucher.minOrderAmount - eligibleSubtotal)} more to use this code (minimum ${money(voucher.minOrderAmount)}).`,
    );
  }

  // ── Discount ───────────────────────────────────────────────────────────────
  let discountAmount = 0;
  let freeShipping = false;
  if (voucher.type === "percent") {
    const pct = Math.min(Math.max(voucher.value, 0), 100);
    discountAmount = Math.round((eligibleSubtotal * pct) / 100);
  } else if (voucher.type === "fixed") {
    discountAmount = Math.max(voucher.value, 0);
  } else if (voucher.type === "free_shipping") {
    freeShipping = true;
  }
  discountAmount = Math.min(discountAmount, eligibleSubtotal);

  return {
    isValid: true,
    discountAmount,
    freeShipping,
    promoApplied: normalizedCode,
    voucherId: voucher.id,
    description: voucher.description,
  };
}

/**
 * Atomically claim one use of a voucher. Returns false if the global limit was
 * hit between validation and order placement (two shoppers racing for the
 * last use) — the caller must then reject the order.
 */
export async function claimPromoUse(voucherId: string): Promise<boolean> {
  const rows = await db
    .update(vouchers)
    .set({ usesCount: sql`${vouchers.usesCount} + 1`, updatedAt: new Date().toISOString() })
    .where(
      and(
        eq(vouchers.id, voucherId),
        sql`(${vouchers.maxUses} IS NULL OR ${vouchers.usesCount} < ${vouchers.maxUses})`,
      ),
    )
    .returning({ id: vouchers.id });
  return rows.length > 0;
}

/** Undo claimPromoUse when the order could not be created. */
export async function releasePromoUse(voucherId: string): Promise<void> {
  await db
    .update(vouchers)
    .set({ usesCount: sql`GREATEST(${vouchers.usesCount} - 1, 0)` })
    .where(eq(vouchers.id, voucherId));
}

/** Record which order used the voucher and how much it saved. */
export async function recordPromoRedemption(
  voucherId: string,
  orderId: string,
  userId: string | null,
  amount: number,
): Promise<void> {
  await db.insert(voucherUses).values({
    id: `use_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    voucherId,
    userId,
    orderId,
    amount,
    usedAt: new Date().toISOString(),
  });
}
