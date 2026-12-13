/**
 * CART QUOTE HOOK — ADS Wholesaler (client)
 * Server-authoritative cart totals: delivery charge + estimate for the chosen
 * destination, promo, tax and grand total. Re-fetched whenever the cart,
 * promo code or destination changes — never shows a previous destination's
 * charge (the query key includes the destination).
 */

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { quoteCart, type CartQuote } from "@/lib/checkout";
import type { CartItem } from "@/lib/cart";
import { destinationKey, type Destination } from "@/lib/fulfilment";

export function cartSignature(items: CartItem[]): string {
  return items.map((i) => `${i.product.id}:${i.variant?.id ?? ""}:${i.quantity}`).join("|");
}

export function useCartQuote(
  items: CartItem[],
  opts: {
    promoCode?: string | null | undefined;
    destination?: Destination | null | undefined;
    /** "I will pick up at the store" — no delivery charge */
    pickup?: boolean | undefined;
  } = {},
) {
  const dest = opts.destination ?? null;
  const destKey = opts.pickup ? "pickup" : destinationKey(dest);
  const query = useQuery({
    queryKey: ["cart-quote", cartSignature(items), opts.promoCode ?? null, destKey],
    queryFn: (): Promise<CartQuote> =>
      quoteCart({
        data: {
          cartItems: items.map((i) => ({
            productId: i.product.id,
            variantId: i.variant?.id ?? null,
            quantity: i.quantity,
          })),
          code: opts.promoCode ?? null,
          destination: opts.pickup ? null : dest,
          pickup: !!opts.pickup,
        },
      }),
    enabled: items.length > 0,
    // Keep showing the old totals while quantities change, but never across
    // destinations (a different key for the destination forces a fresh state).
    placeholderData: (prev, prevQuery) =>
      prevQuery && prevQuery.queryKey[3] === destKey ? keepPreviousData(prev) : undefined,
    staleTime: 15_000,
  });
  return {
    quote: query.data ?? null,
    isLoading: query.isFetching && !query.data,
    isFetching: query.isFetching,
  };
}
