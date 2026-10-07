import * as React from "react";
import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck, Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import { storeConfig } from "@/config/store";
import { placeOrder, validatePromoFn } from "@/lib/checkout";
import { useQuery } from "@tanstack/react-query";
import { getSession } from "@/lib/auth-server";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { CheckoutOrderSummary } from "@/components/checkout/CheckoutOrderSummary";
import { PaymentSelector } from "@/components/checkout/PaymentSelector";
import type { CheckoutFormValues } from "@/components/checkout/CheckoutForm";
import type { PaymentMethodId } from "@/lib/payments";
import { getAvailablePaymentMethods } from "@/lib/payments";
import { useStoreConfig } from "@/providers/StoreProvider";
import type { OrderValidationError } from "@/lib/orders";

const checkoutSearch = {
  promo: (v: unknown) => (typeof v === "string" ? v : undefined),
};

/**
 * CHECKOUT PAGE — LightMart (/checkout)
 * ─────────────────────────────────────────────────────────────────────────────
 * Full checkout flow assembled from reusable components.
 *
 * LAYOUT (desktop):
 *   [←] Checkout heading
 *   [CheckoutForm (2/3)]    | [CheckoutOrderSummary (1/3, sticky)]
 *   [PaymentSelector       ]|
 *   [Place Order button    ]|
 *
 * FLOW:
 *   1. User fills address + selects payment method
 *   2. Clicks "Place Order" → triggers form validation (react-hook-form)
 *   3. On valid form → calls placeOrder() server function with IDs only
 *   4. Server recalculates prices, validates stock, creates order
 *   5. On success → clearCart() + navigate to /order-confirmation/$id
 *   6. On error → show inline error messages
 */

export const Route = createFileRoute("/checkout")({
  validateSearch: (search: Record<string, unknown>) => ({
    promo: typeof search["promo"] === "string" ? search["promo"] : undefined,
    // Payment method picked on the cart page (validated against what's enabled)
    pay: typeof search["pay"] === "string" ? search["pay"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: `Checkout — ${storeConfig.name}` },
      { name: "description", content: "Complete your order securely." },
      { name: "robots", content: "noindex" }, // don't index checkout in search
    ],
  }),
  beforeLoad: async ({ location }) => {
    const session = await getSession();
    if (!session.user) {
      throw redirect({
        to: "/auth",
        search: { redirect: location.href, tab: "login" },
      });
    }
  },
  component: CheckoutPage,
});

function CheckoutPage() {
  const { items, totalQty, clearCart } = useCart();
  const navigate = useNavigate();
  const { promo: promoCode, pay } = Route.useSearch();

  // Form submit ref — lets "Place Order" button outside the form trigger submit
  const formRef = React.useRef<HTMLFormElement>(null);

  // Payment method state — default to first available method
  const config = useStoreConfig();
  const [paymentMethodId, setPaymentMethodId] = React.useState<PaymentMethodId>(
    () => {
      const available = getAvailablePaymentMethods(config);
      return (available.find((m) => m.id === pay) ?? available[0])?.id ?? "cash_on_delivery";
    },
  );

  // Server quote for the promo carried over from the cart (recomputed on cart change)
  const promoQuery = useQuery({
    queryKey: [
      "checkout-promo",
      promoCode,
      items.map((i) => `${i.product.id}:${i.variant?.id ?? ""}:${i.quantity}`).join("|"),
    ],
    queryFn: () =>
      validatePromoFn({
        data: {
          code: promoCode!,
          cartItems: items.map((i) => ({
            productId: i.product.id,
            variantId: i.variant?.id ?? null,
            quantity: i.quantity,
          })),
        },
      }),
    enabled: !!promoCode && items.length > 0,
  });
  const promo = promoCode ? (promoQuery.data ?? null) : null;

  // Loading / error state
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [serverErrors, setServerErrors] = React.useState<OrderValidationError[]>([]);

  // Redirect to cart if cart is empty (no SSR redirect needed — client guard)
  const isEmpty = items.length === 0;

  // ── Handle validated form submission ──────────────────────────────────────

  async function handleValidForm(formValues: CheckoutFormValues) {
    setServerErrors([]);
    setIsSubmitting(true);

    try {
      const result = await placeOrder({
        data: {
          cartItems: items.map((item) => ({
            productId: item.product.id,
            variantId: item.variant?.id ?? null,
            quantity: item.quantity,
          })),
          shippingAddress: {
            fullName: formValues.fullName,
            phone: formValues.phone,
            email: formValues.email,
            address: formValues.address,
            apartment: formValues.apartment ?? null,
            city: formValues.city,
            state: formValues.state,
            postalCode: formValues.postalCode,
            country: formValues.country,
          },
          paymentMethodId,
          shippingMethodId: "standard",
          // Drop a code the server already rejected so the order isn't blocked by it.
          promoCode: promo && !promo.isValid ? null : (promoCode ?? null),
          notes: formValues.notes ?? null,
        },
      });

      if (result.success) {
        // Clear the cart before navigating so back-button doesn't show stale cart
        clearCart();
        navigate({ to: "/order-confirmation/$orderId", params: { orderId: result.order.id } });
      } else {
        setServerErrors(result.errors);
        // Scroll to top so errors are visible
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err) {
      console.error("Checkout error:", err);
      setServerErrors([
        {
          code: "EMPTY_CART",
          message: "Something went wrong. Please try again.",
        },
      ]);
    } finally {
      setIsSubmitting(false);
    }
  }

  // ── Trigger form submit externally ───────────────────────────────────────

  function handlePlaceOrderClick() {
    formRef.current?.requestSubmit();
  }

  // ── Empty cart guard ──────────────────────────────────────────────────────

  if (isEmpty) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
        <div className="grid size-16 place-items-center rounded-2xl bg-muted text-muted-foreground">
          <ShieldCheck className="size-7" strokeWidth={1.5} />
        </div>
        <p className="text-lg font-bold text-foreground">Your cart is empty</p>
        <p className="text-sm text-muted-foreground">Add some products before checking out.</p>
        <Link
          to="/shop"
          className="mt-2 rounded-xl bg-primary px-8 py-3 text-base font-bold text-primary-foreground hover:bg-primary-hover transition-colors"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-4 md:px-6 md:pt-6">
      {/* ── Page heading ─────────────────────────────────────────────── */}
      <div className="mb-6 flex items-center gap-3">
        <Link
          to="/cart"
          aria-label="Back to cart"
          className={cn(
            "grid size-9 place-items-center rounded-lg border border-border",
            "text-muted-foreground hover:bg-accent hover:text-foreground transition-colors",
          )}
        >
          <ArrowLeft className="size-4.5" />
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">Checkout</h1>
          <p className="text-sm text-muted-foreground">
            {totalQty} {totalQty === 1 ? "item" : "items"}
          </p>
        </div>
      </div>

      {/* ── Server-side validation errors ────────────────────────────── */}
      {serverErrors.length > 0 && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="size-4.5 shrink-0 text-destructive mt-0.5" />
            <div>
              <p className="text-sm font-bold text-destructive mb-1">
                Please fix the following before placing your order:
              </p>
              <ul className="space-y-0.5">
                {serverErrors.map((e, i) => (
                  <li key={i} className="text-sm text-destructive">
                    {e.message}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ── Main layout ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        {/* Left column: form + payment */}
        <div className="flex flex-col gap-6">
          {/* Checkout form (address + contact) */}
          <CheckoutForm formRef={formRef} onValidSubmit={handleValidForm} disabled={isSubmitting} />

          {/* Payment method selector */}
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="mb-4 text-base font-bold text-foreground">Payment Method</h2>
            <PaymentSelector
              selected={paymentMethodId}
              onChange={setPaymentMethodId}
              disabled={isSubmitting}
            />
          </section>

          {/* Place Order button — mobile only (desktop uses sidebar) */}
          <div className="lg:hidden">
            <PlaceOrderButton isSubmitting={isSubmitting} onClick={handlePlaceOrderClick} />
          </div>
        </div>

        {/* Right column: sticky order summary + Place Order */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-[120px] lg:self-start">
          <CheckoutOrderSummary promo={promo} />

          {/* Place Order button — desktop only */}
          <div className="hidden lg:block">
            <PlaceOrderButton isSubmitting={isSubmitting} onClick={handlePlaceOrderClick} />
          </div>

          {/* Trust note */}
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0 text-success" />
            <span>Your order is protected by our secure checkout.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Place Order button ───────────────────────────────────────────────────────

function PlaceOrderButton({
  isSubmitting,
  onClick,
}: {
  isSubmitting: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isSubmitting}
      className={cn(
        "flex w-full items-center justify-center gap-2.5 rounded-xl py-4",
        "text-base font-extrabold text-primary-foreground",
        "bg-primary hover:bg-primary-hover active:scale-[0.98]",
        "transition-all duration-150 shadow-[var(--shadow-sm)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isSubmitting && "opacity-70 pointer-events-none",
      )}
    >
      {isSubmitting ? (
        <>
          <Loader2 className="size-5 animate-spin" />
          Placing order…
        </>
      ) : (
        <>
          <ShieldCheck className="size-5" />
          Place Order
        </>
      )}
    </button>
  );
}
