import * as React from "react";
import { createFileRoute, Link, useNavigate, useRouter, redirect } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck, Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import { storeConfig } from "@/config/store";
import { placeOrder } from "@/lib/checkout";
import { useQueryClient } from "@tanstack/react-query";
import { getSession } from "@/lib/auth-server";
import { useCartQuote } from "@/lib/use-cart-quote";
import { useAuth } from "@/providers/AuthProvider";
import type { Destination } from "@/lib/fulfilment";
import { CheckoutForm, type CheckoutSubmitMeta } from "@/components/checkout/CheckoutForm";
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
 * CHECKOUT PAGE — ADS Wholesaler (/checkout)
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
 *   5. On success → remove the purchased (selected) items + open the order's
 *      tracking page with the celebration (/orders/$id?placed=1)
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
  // Only the items selected on the cart page are checked out.
  const { selectedItems: items, selectedTotals, removeSelected, hydrated } = useCart();
  const totalQty = selectedTotals.totalQty;
  const navigate = useNavigate();
  const router = useRouter();
  const { promo: promoCode, pay } = Route.useSearch();

  // Form submit ref — lets "Place Order" button outside the form trigger submit
  const formRef = React.useRef<HTMLFormElement>(null);

  // Payment method state — default to first available method
  const config = useStoreConfig();
  const [paymentMethodId, setPaymentMethodId] = React.useState<PaymentMethodId>(() => {
    const available = getAvailablePaymentMethods(config);
    return (available.find((m) => m.id === pay) ?? available[0])?.id ?? "cash_on_delivery";
  });

  const { user } = useAuth();
  const qc = useQueryClient();

  // Destination from the address form → server re-quotes delivery + totals.
  const [destination, setDestination] = React.useState<Destination | null>(null);
  const onDestinationChange = React.useCallback((d: Destination | null) => {
    setDestination(d);
  }, []);
  // "I will pick up at the store" (Admin → Settings → Shipping can switch it off)
  const storeCfg = useStoreConfig();
  const pickupAvailable = storeCfg.shipping.pickupEnabled ?? true;
  const [pickup, setPickup] = React.useState(false);
  const usePickup = pickup && pickupAvailable;
  const { quote, isFetching: quoting } = useCartQuote(items, {
    promoCode,
    destination,
    pickup: usePickup,
  });
  const promo = quote?.promo ?? null;
  const blockingIssue = quote?.issues.find(
    (i) => i.code === "NOT_DELIVERABLE" || i.code === "ADDRESS_INVALID",
  );

  // Loading / error state
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [orderPlaced, setOrderPlaced] = React.useState(false);
  const [serverErrors, setServerErrors] = React.useState<OrderValidationError[]>([]);

  // Redirect to cart if cart is empty (no SSR redirect needed — client guard)
  const isEmpty = items.length === 0 && !orderPlaced;

  // ── Handle validated form submission ──────────────────────────────────────

  async function handleValidForm(formValues: CheckoutFormValues, meta: CheckoutSubmitMeta) {
    if (isSubmitting) return; // no double orders
    setServerErrors([]);
    setIsSubmitting(true);

    const address = {
      fullName: formValues.fullName,
      phone: formValues.phone,
      email: formValues.email,
      city: formValues.city,
      // Exact zone for the order's delivery charge and days
      provinceId: meta.location.provinceId || null,
      districtId: meta.location.districtId,
      areaId: meta.location.areaId,
      wardNumber: meta.location.wardNumber,
      localityId: meta.location.localityId,
      localityName: meta.location.localityName,
      address: formValues.address,
      apartment: formValues.apartment?.trim() || null,
      state: formValues.state || null,
      postalCode: formValues.postalCode?.trim() || null,
      ward: null,
      landmark: formValues.landmark?.trim() || null,
    };

    try {
      const result = await placeOrder({
        data: {
          cartItems: items.map((item) => ({
            productId: item.product.id,
            variantId: item.variant?.id ?? null,
            quantity: item.quantity,
          })),
          shippingAddress: address,
          saveAddress: meta.saveAddress
            ? { label: meta.saveAddress.label, makeDefault: false }
            : null,
          paymentMethodId,
          shippingMethodId: usePickup ? "pickup" : "standard",
          fulfilment: usePickup ? "pickup" : "delivery",
          promoCode: promo && !promo.isValid ? null : (promoCode ?? null),
          notes: formValues.notes ?? null,
        },
      });

      if (result.success) {
        setOrderPlaced(true);
        // Clear purchased items immediately (updates React state, refs, and localStorage synchronously)
        removeSelected();
        // Refresh cart, order history, and product stock/data automatically
        void Promise.all([
          qc.invalidateQueries({ queryKey: ["my-addresses"] }),
          qc.invalidateQueries({ queryKey: ["my-orders"] }),
          qc.invalidateQueries({ queryKey: ["storefront-section"] }),
          qc.invalidateQueries({ queryKey: ["flash-sale"] }),
          qc.invalidateQueries({ queryKey: ["specials-all"] }),
          qc.invalidateQueries({ queryKey: ["storefront-published-products"] }),
          qc.invalidateQueries({ queryKey: ["cart-quote"] }),
          router.invalidate(),
        ]);
        await navigate({
          to: "/orders/$orderId",
          params: { orderId: result.order.id },
          search: { placed: 1 },
          replace: true,
        });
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

  if (!hydrated) {
    return <div className="mx-auto h-96 max-w-7xl animate-pulse px-4 pt-6" />;
  }

  if (isEmpty) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
        <div className="grid size-16 place-items-center rounded-2xl bg-muted text-muted-foreground">
          <ShieldCheck className="size-7" strokeWidth={1.5} />
        </div>
        <p className="text-lg font-bold text-foreground">No items selected</p>
        <p className="text-sm text-muted-foreground">
          Select the items you want to buy in your cart, then proceed to checkout.
        </p>
        <Link
          to="/cart"
          className="mt-2 rounded-xl bg-primary px-8 py-3 text-base font-bold text-primary-foreground hover:bg-primary-hover transition-colors"
        >
          Go to cart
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
          aria-label="Back to basket"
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
          <CheckoutForm
            formRef={formRef}
            onValidSubmit={handleValidForm}
            onDestinationChange={onDestinationChange}
            disabled={isSubmitting}
            pickupAvailable={pickupAvailable}
            pickup={usePickup}
            onPickupChange={setPickup}
            storeAddress={storeCfg.contact.address}
            storeHours={storeCfg.contact.hours}
            defaultContact={{
              name: user?.name ?? "",
              email: user?.email ?? "",
              phone: user?.phone ?? null,
            }}
          />
          {blockingIssue && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive"
            >
              {blockingIssue.message}
            </div>
          )}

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
            <PlaceOrderButton
              isSubmitting={isSubmitting}
              disabled={!!blockingIssue}
              onClick={handlePlaceOrderClick}
            />
          </div>
        </div>

        {/* Right column: sticky order summary + Place Order */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-[120px] lg:self-start">
          <CheckoutOrderSummary quote={quote} updating={quoting} />

          {/* Place Order button — desktop only */}
          <div className="hidden lg:block">
            <PlaceOrderButton
              isSubmitting={isSubmitting}
              disabled={!!blockingIssue}
              onClick={handlePlaceOrderClick}
            />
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
  disabled,
  onClick,
}: {
  isSubmitting: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isSubmitting || disabled}
      className={cn(
        "flex w-full items-center justify-center gap-2.5 rounded-xl py-4",
        "text-base font-extrabold text-primary-foreground",
        "bg-primary hover:bg-primary-hover active:scale-[0.98]",
        "transition-all duration-150 shadow-[var(--shadow-sm)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        (isSubmitting || disabled) && "opacity-60 pointer-events-none",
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
