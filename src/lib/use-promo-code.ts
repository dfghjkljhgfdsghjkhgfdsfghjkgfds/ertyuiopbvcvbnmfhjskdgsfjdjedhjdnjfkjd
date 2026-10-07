/**
 * PROMO CODE HOOK — LightMart (client)
 * Applies a promo code to the current cart via validatePromoFn and re-checks it
 * whenever the cart changes (eligibility and amount depend on the contents).
 * Shared by the cart drawer summary and the cart page.
 */

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { validatePromoFn } from "@/lib/checkout";
import type { CartItem } from "@/lib/cart";
<<<<<<< HEAD
import type { Destination } from "@/lib/fulfilment";

type Quote = { shippingCost: number; taxAmount: number; orderTotal: number };

export function usePromoCode(items: CartItem[], destination: Destination | null = null) {
=======

type Quote = { shippingCost: number; taxAmount: number; orderTotal: number };

export function usePromoCode(items: CartItem[]) {
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  const [applied, setApplied] = React.useState<string | null>(null);
  const [error, setError] = React.useState("");
  const [discount, setDiscount] = React.useState(0);
  const [freeShipping, setFreeShipping] = React.useState(false);
  const [quote, setQuote] = React.useState<Quote | null>(null);

  const reset = () => {
    setApplied(null);
    setDiscount(0);
    setFreeShipping(false);
    setQuote(null);
  };

  const mutation = useMutation({
    mutationFn: (code: string) =>
      validatePromoFn({
        data: {
          code,
          cartItems: items.map((i) => ({
            productId: i.product.id,
            variantId: i.variant?.id ?? null,
            quantity: i.quantity,
          })),
<<<<<<< HEAD
          destination,
=======
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
        },
      }),
    onSuccess: (res) => {
      if (res.isValid) {
        setApplied(res.promoApplied);
        setDiscount(res.discountAmount);
        setFreeShipping(res.freeShipping);
        setQuote(res.quote);
        setError("");
      } else {
        reset();
        setError(res.error || "Invalid promo code.");
      }
    },
    onError: () => setError("Failed to validate promo. Please try again."),
  });

<<<<<<< HEAD
  const signature =
    items.map((i) => `${i.product.id}:${i.variant?.id ?? ""}:${i.quantity}`).join("|") +
    `@${destination?.districtId ?? ""}:${destination?.areaId ?? ""}`;
=======
  const signature = items
    .map((i) => `${i.product.id}:${i.variant?.id ?? ""}:${i.quantity}`)
    .join("|");
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  const lastChecked = React.useRef("");
  React.useEffect(() => {
    if (!applied || lastChecked.current === signature) return;
    lastChecked.current = signature;
    if (items.length === 0) {
      reset();
      return;
    }
    mutation.mutate(applied);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, applied]);

  function apply(input: string): boolean {
    const code = input.trim().toUpperCase();
    if (!code) {
      setError("Please enter a promo code.");
      return false;
    }
    lastChecked.current = signature;
    mutation.mutate(code);
    return true;
  }

  function remove() {
    reset();
    setError("");
  }

  return {
    applied,
    error,
    discount,
    freeShipping,
    /** Server totals with the promo applied (shipping/tax/total) */
    quote,
    isPending: mutation.isPending,
    apply,
    remove,
    clearError: () => setError(""),
  };
}
