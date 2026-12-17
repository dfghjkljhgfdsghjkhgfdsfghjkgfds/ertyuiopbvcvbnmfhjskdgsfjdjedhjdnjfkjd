/**
 * Split a saved order's `discountTotal` into its two parts so the totals add up.
 *
 * On a saved order `subtotal` is already at sale prices, while `discountTotal`
 * = sale-price savings + promo code. Only the promo part is taken off the subtotal:
 *   subtotal − promoDiscount + shipping + tax = orderTotal
 * `saleSavings` is informational ("Customer saved $X on sale prices").
 */
export function splitOrderDiscounts(o: {
  subtotal: number;
  discountTotal: number;
  shippingCost: number;
  taxAmount: number;
  orderTotal: number;
}): { promoDiscount: number; saleSavings: number } {
  const cents = (n: number) => Math.round(n * 100) / 100;
  const promo = cents(o.subtotal + o.shippingCost + o.taxAmount - o.orderTotal);
  const promoDiscount = promo > 0.004 ? promo : 0;
  const sale = cents(o.discountTotal - promoDiscount);
  return { promoDiscount, saleSavings: sale > 0.004 ? sale : 0 };
}
