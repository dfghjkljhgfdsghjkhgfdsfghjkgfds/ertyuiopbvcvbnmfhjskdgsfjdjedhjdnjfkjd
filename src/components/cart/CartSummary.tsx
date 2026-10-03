import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Truck, Tag, ShieldCheck, Ticket, X, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import { useStoreConfig } from "@/providers/StoreProvider";
import { formatPrice } from "@/config/store";
import { useMutation } from "@tanstack/react-query";
import { validatePromoFn } from "@/lib/checkout";

/**
 * CART SUMMARY — LightMart Cart
 * ─────────────────────────────────────────────────────────────────────────────
 * Order cost breakdown + checkout CTA.
 * All values come directly from CartContext (computed in cart.tsx) — no
 * duplication of calculation logic here.
 *
 * Shows:
 *  • Item count
 *  • Subtotal
 *  • Discount savings (green, only when > 0)
 *  • Shipping (free / amount / "calculated at checkout")
 *  • Tax (only when pricesIncludeTax === false and taxAmount > 0)
 *  • Order total (bold)
 *  • Checkout button
 *  • Continue shopping link
 *  • Trust badges
 */

type CartSummaryProps = {
  /** "drawer" — compact for the side panel | "page" — full-width for CartPage */
  variant?: "drawer" | "page";
  onCheckout?: () => void;
  className?: string;
};

export function CartSummary({ variant = "drawer", onCheckout, className }: CartSummaryProps) {
  const cart = useCart();
  const config = useStoreConfig();

  const { items, subtotal, discountTotal, shippingCost, taxAmount, orderTotal, totalQty } = cart;

  const isPage = variant === "page";
  const itemLabel = totalQty === 1 ? "1 item" : `${totalQty} items`;

  const [promoOpen, setPromoOpen] = React.useState(false);
  const [promoInput, setPromoInput] = React.useState("");
  const [promoApplied, setPromoApplied] = React.useState<string | null>(null);
  const [promoError, setPromoError] = React.useState("");
  const [promoDiscountAmount, setPromoDiscountAmount] = React.useState(0);

  const applyPromoMutation = useMutation({
    mutationFn: (code: string) =>
      validatePromoFn({
        data: {
          code,
          cartItems: items.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
            lineTotal: (i.variant?.price ?? i.product.price) * i.quantity,
          })),
        },
      }),
    onSuccess: (res) => {
      if (res.isValid) {
        setPromoApplied(res.promoApplied!);
        setPromoDiscountAmount(res.discountAmount);
        setPromoError("");
      } else {
        setPromoError(res.error || "Invalid promo code.");
        setPromoApplied(null);
        setPromoDiscountAmount(0);
      }
    },
    onError: () => {
      setPromoError("Failed to validate promo. Please try again.");
    },
  });

  function handleApplyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoError("Please enter a promo code.");
      return;
    }
    applyPromoMutation.mutate(code);
  }

  function handleRemovePromo() {
    setPromoApplied(null);
    setPromoDiscountAmount(0);
    setPromoInput("");
    setPromoError("");
    setPromoOpen(false);
  }

  const finalOrderTotal = Math.max(0, orderTotal - promoDiscountAmount);

  // Shipping line copy
  const shippingLine = (() => {
    if (
      config.shipping.freeShippingThreshold !== null &&
      subtotal >= config.shipping.freeShippingThreshold
    ) {
      return { label: "FREE", isValue: true, isFree: true };
    }
    if (shippingCost > 0) {
      return { label: formatPrice(shippingCost, config), isValue: true, isFree: false };
    }
    if (config.shipping.freeShippingThreshold !== null) {
      const remaining = config.shipping.freeShippingThreshold - subtotal;
      return {
        label: `Add ${formatPrice(remaining, config)} more for free shipping`,
        isValue: false,
        isFree: false,
      };
    }
    return { label: "Calculated at checkout", isValue: false, isFree: false };
  })();

  if (items.length === 0) return null;

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card",
        "shadow-[var(--shadow-card)]",
        className,
      )}
    >
      {/* Header */}
      <div className="border-b border-border px-4 py-3">
        <h2 className={cn("font-bold text-foreground", isPage ? "text-lg" : "text-base")}>
          Order Summary
          <span className="ml-2 text-sm font-normal text-muted-foreground">({itemLabel})</span>
        </h2>
      </div>

      {/* Cost breakdown */}
      <div className="flex flex-col divide-y divide-border">
        {/* Subtotal */}
        <SummaryRow label="Subtotal" value={formatPrice(subtotal, config)} />

        {/* Discount savings */}
        {discountTotal > 0 && (
          <SummaryRow
            label="Discount"
            value={`-${formatPrice(discountTotal, config)}`}
            valueClass="text-success font-semibold"
            icon={<Tag className="size-3.5 text-success" />}
          />
        )}

        {/* Shipping */}
        <SummaryRow
          label="Delivery"
          value={shippingLine.label}
          valueClass={cn(
            shippingLine.isFree && "text-success font-semibold",
            !shippingLine.isValue && "text-muted-foreground text-xs",
          )}
          icon={<Truck className="size-3.5 text-muted-foreground" />}
        />

        {/* Promo code */}
        {promoApplied ? (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="flex items-center gap-1.5">
              <Ticket className="size-3.5 text-destructive" />
              <span className="text-sm text-muted-foreground">Promo</span>
              <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-bold text-destructive">
                {promoApplied} (-{formatPrice(promoDiscountAmount, config)})
              </span>
            </div>
            <button
              type="button"
              onClick={handleRemovePromo}
              className="flex items-center gap-1 text-xs text-destructive hover:underline"
            >
              <X className="size-3" /> Remove
            </button>
          </div>
        ) : (
          <div className="px-4 py-2.5">
            {!promoOpen ? (
              <button
                type="button"
                onClick={() => setPromoOpen(true)}
                className={cn(
                  "flex w-full items-center justify-center gap-1.5 rounded-lg py-2",
                  "border border-destructive text-destructive text-xs font-bold",
                  "hover:bg-destructive hover:text-white transition-colors duration-150",
                )}
              >
                <Ticket className="size-3.5" />
                Use Promo Code
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value);
                      setPromoError("");
                    }}
                    onKeyDown={(e) => e.key === "Enter" && handleApplyPromo()}
                    placeholder="Enter promo code"
                    autoFocus
                    className={cn(
                      "flex-1 rounded-lg border bg-background px-3 py-2 text-xs text-foreground",
                      "placeholder:text-muted-foreground outline-none",
                      "focus:ring-2 focus:ring-destructive/40 focus:border-destructive",
                      promoError ? "border-destructive" : "border-border",
                      "transition-colors",
                    )}
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    disabled={applyPromoMutation.isPending}
                    className={cn(
                      "rounded-lg bg-destructive px-3 py-2 text-xs font-bold text-white",
                      "hover:bg-destructive/90 active:scale-95 transition-all disabled:opacity-50",
                    )}
                  >
                    {applyPromoMutation.isPending ? "..." : "Apply"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPromoOpen(false);
                      setPromoError("");
                      setPromoInput("");
                    }}
                    className="grid place-items-center rounded-lg border border-border p-2 text-muted-foreground hover:bg-accent transition-colors"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                {promoError && <p className="text-[11px] text-destructive">{promoError}</p>}
              </div>
            )}
          </div>
        )}

        {/* Tax */}
        {taxAmount > 0 && (
          <SummaryRow
            label={`Tax (${Math.round((config.tax.defaultRate ?? 0) * 100)}%)`}
            value={formatPrice(taxAmount, config)}
          />
        )}

        {/* Included tax notice */}
        {config.tax.pricesIncludeTax && (
          <div className="px-4 py-2">
            <p className="text-[11px] text-muted-foreground">
              All prices inclusive of applicable taxes
            </p>
          </div>
        )}

        <div className="flex items-center justify-between px-4 py-3.5">
          <span className="text-base font-extrabold text-foreground">Total</span>
          <span className="text-lg font-extrabold text-price tabular-nums">
            {formatPrice(finalOrderTotal, config)}
          </span>
        </div>
      </div>

      {/* Savings callout */}
      {discountTotal > 0 && (
        <div className="mx-4 mb-3 rounded-lg bg-success/8 px-3 py-2">
          <p className="text-xs font-semibold text-success">
            🎉 You're saving {formatPrice(discountTotal, config)} on this order!
          </p>
        </div>
      )}

      <div className="px-4 pb-4">
        <Link
          to="/checkout"
          search={{ promo: promoApplied ?? undefined }}
          onClick={onCheckout}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-xl py-3.5",
            "bg-primary text-primary-foreground font-bold",
            "hover:bg-primary-hover active:scale-[0.98] transition-all shadow-[var(--shadow-sm)]",
            isPage ? "text-base" : "text-sm",
          )}
        >
          Proceed to Checkout
          <ChevronRight className="size-4" />
        </Link>

        {/* Continue shopping */}
        <Link
          to="/shop"
          className="mt-2.5 block text-center text-sm text-primary hover:underline underline-offset-2 transition-colors"
        >
          Continue Shopping
        </Link>
      </div>

      {/* Trust badges */}
      <div className="border-t border-border px-4 py-3">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-success" />
          <span>Safe & secure checkout</span>
        </div>
      </div>
    </div>
  );
}

// ─── Row helper ───────────────────────────────────────────────────────────────

type SummaryRowProps = {
  label: string;
  value: string;
  valueClass?: string;
  icon?: React.ReactNode;
};

function SummaryRow({ label, value, valueClass, icon }: SummaryRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <div className="flex items-center gap-1.5">
        {icon}
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <span className={cn("text-sm font-medium text-foreground tabular-nums", valueClass)}>
        {value}
      </span>
    </div>
  );
}
