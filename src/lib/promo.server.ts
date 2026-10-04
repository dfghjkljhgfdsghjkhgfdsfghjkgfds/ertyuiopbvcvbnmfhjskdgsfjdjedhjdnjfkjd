import { db } from "@/lib/db/client";
import { vouchers, voucherProductRestrictions, voucherUses } from "@/lib/db/schema/promotions";
import { eq, and, isNull } from "drizzle-orm";

export type PromoValidationResult = {
  isValid: boolean;
  error?: string;
  discountAmount: number;
  promoApplied?: string;
};

export async function validatePromoCode(
  code: string,
  userId: string | null,
  cartItems: { productId: string; lineTotal: number; quantity: number }[]
): Promise<PromoValidationResult> {
  const normalizedCode = code.trim().toUpperCase();

  const voucher = await db.select().from(vouchers).where(
    and(
      eq(vouchers.code, normalizedCode),
      isNull(vouchers.deletedAt)
    )
  ).get();

  if (!voucher) {
    return { isValid: false, error: "Invalid promo code.", discountAmount: 0 };
  }

  if (!voucher.isActive) {
    return { isValid: false, error: "Promo code is no longer available.", discountAmount: 0 };
  }

  const now = new Date().toISOString();
  if (voucher.validFrom && now < voucher.validFrom) {
    return { isValid: false, error: "Promo code is not active yet.", discountAmount: 0 };
  }
  if (voucher.validUntil && now > voucher.validUntil) {
    return { isValid: false, error: "Promo code has expired.", discountAmount: 0 };
  }

  if (voucher.maxUses && voucher.usesCount >= voucher.maxUses) {
    return { isValid: false, error: "This promo code has reached its usage limit.", discountAmount: 0 };
  }

  if (userId) {
    const usesRes = await db.select().from(voucherUses).where(
      and(
        eq(voucherUses.voucherId, voucher.id),
        eq(voucherUses.userId, userId)
      )
    );
    if (usesRes.length >= voucher.perUserLimit) {
      return { isValid: false, error: "You have already used this promo code.", discountAmount: 0 };
    }
  }

  let eligibleSubtotal = 0;

  if (voucher.appliesTo === "products") {
    const restrictions = await db.select().from(voucherProductRestrictions).where(
      eq(voucherProductRestrictions.voucherId, voucher.id)
    );
    const validProductIds = new Set(restrictions.map(r => r.productId));

    let hasEligibleProduct = false;
    for (const item of cartItems) {
      if (validProductIds.has(item.productId)) {
        hasEligibleProduct = true;
        eligibleSubtotal += item.lineTotal;
      }
    }
    if (!hasEligibleProduct) {
      return { isValid: false, error: "This promo code is valid only for the selected product.", discountAmount: 0 };
    }
  } else {
    for (const item of cartItems) {
      eligibleSubtotal += item.lineTotal;
    }
  }

  if (voucher.minOrderAmount && eligibleSubtotal < voucher.minOrderAmount) {
    return { isValid: false, error: `Minimum order amount is Rs. ${voucher.minOrderAmount}.`, discountAmount: 0 };
  }

  let discountAmount = 0;
  if (voucher.type === "percent") {
    discountAmount = Math.floor(eligibleSubtotal * (voucher.value / 100));
  } else if (voucher.type === "fixed") {
    discountAmount = voucher.value;
  } else if (voucher.type === "free_shipping") {
    // handled elsewhere, or we set discountAmount to 0
    discountAmount = 0;
  }

  // Cap discount if appliesTo="products" so it doesn't exceed the eligible subtotal
  if (discountAmount > eligibleSubtotal) {
    discountAmount = eligibleSubtotal;
  }

  return {
    isValid: true,
    discountAmount,
    promoApplied: normalizedCode,
  };
}

export async function recordPromoRedemption(
  code: string,
  orderId: string,
  userId: string | null,
  amount: number
) {
  const normalizedCode = code.trim().toUpperCase();

  const voucher = await db.select().from(vouchers).where(
    and(
      eq(vouchers.code, normalizedCode),
      isNull(vouchers.deletedAt)
    )
  ).get();

  if (!voucher) return;

  // Increment usage
  await db.update(vouchers)
    .set({ usesCount: voucher.usesCount + 1 })
    .where(eq(vouchers.id, voucher.id));

  // Record usage history
  await db.insert(voucherUses).values({
    id: `use_${Date.now().toString(36)}`,
    voucherId: voucher.id,
    userId: userId,
    orderId: orderId,
    amount: amount,
  });
}
