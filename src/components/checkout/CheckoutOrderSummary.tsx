import { Link } from "@tanstack/react-router";
import { ShoppingBag, Tag, Truck, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
<<<<<<< HEAD
import type { CartQuote } from "@/lib/checkout";
=======
import type { validatePromoFn } from "@/lib/checkout";
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
import { useCart } from "@/lib/cart";
import { useStoreConfig } from "@/providers/StoreProvider";
import { formatPrice } from "@/config/store";
import { getPrimaryImage, getDiscountPercent } from "@/lib/products";

/**
 * CHECKOUT ORDER SUMMARY — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Read-only sidebar shown on the checkout page.
 * Reads from CartContext — same source of truth as the cart page.
 * Prices are display-only here; authoritative totals are recalculated
 * server-side when the order is placed.
 */

type CheckoutOrderSummaryProps = {
  className?: string;
<<<<<<< HEAD
  /** Server quote for the selected address (shipping, estimate, promo, total) */
  quote?: CartQuote | null | undefined;
  /** True while the quote is being recalculated for a new address */
  updating?: boolean;
};

export function CheckoutOrderSummary({ className, quote, updating }: CheckoutOrderSummaryProps) {
  const cart = useCart();
  const config = useStoreConfig();
  const { items, subtotal, totalQty } = cart;
  const promo = quote?.promo ?? null;
  const shippingCost = quote?.shippingCost ?? 0;
  const taxAmount = quote?.taxAmount ?? cart.taxAmount;
  const orderTotal = quote?.orderTotal ?? cart.orderTotal;
  const promoSavings = promo?.isValid ? promo.discountAmount : 0;
  const discountTotal =
    cart.discountTotal + (promo?.isValid && !promo.freeShipping ? promoSavings : 0);
=======
  /** Result of validatePromoFn for the code carried into checkout (if any) */
  promo?: Awaited<ReturnType<typeof validatePromoFn>> | null | undefined;
};

export function CheckoutOrderSummary({ className, promo }: CheckoutOrderSummaryProps) {
  const cart = useCart();
  const config = useStoreConfig();
  const { items, subtotal, totalQty } = cart;
  // With a valid promo, show the server's quote so the total matches what's charged.
  const quote = promo?.isValid ? promo.quote : null;
  const shippingCost = quote?.shippingCost ?? cart.shippingCost;
  const taxAmount = quote?.taxAmount ?? cart.taxAmount;
  const orderTotal = quote?.orderTotal ?? cart.orderTotal;
  const promoSavings = promo?.isValid ? promo.discountAmount : 0;
  const discountTotal = cart.discountTotal + (promo?.isValid && !promo.freeShipping ? promoSavings : 0);
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b

  const itemLabel = totalQty === 1 ? "1 item" : `${totalQty} items`;

  // Delivery line — only from the server quote for the chosen address.
  const shippingText = (() => {
<<<<<<< HEAD
    if (!quote || quote.shippingPending) return { text: "Choose an address", green: false };
    if (!quote.delivery) return { text: "Not deliverable", green: false };
    if (promo?.isValid && promo.freeShipping) return { text: "FREE (promo)", green: true };
    if (shippingCost === 0) return { text: "FREE", green: true };
    return { text: formatPrice(shippingCost, config), green: false };
=======
    if (promo?.isValid && promo.freeShipping) return { text: "FREE (promo)", green: true };
    if (
      config.shipping.freeShippingThreshold !== null &&
      subtotal - cart.discountTotal >= config.shipping.freeShippingThreshold
    ) {
      return { text: "FREE", green: true };
    }
    if (shippingCost > 0) return { text: formatPrice(shippingCost, config), green: false };
    if (config.shipping.freeShippingThreshold !== null) {
      const rem = config.shipping.freeShippingThreshold - subtotal;
      return { text: `Add ${formatPrice(rem, config)} for free shipping`, green: false };
    }
    return { text: "Calculated at checkout", green: false };
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  })();

  return (
    <aside
      aria-label="Order summary"
      className={cn(
        "rounded-xl border border-border bg-card overflow-hidden shadow-[var(--shadow-card)]",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-border px-4 py-3.5">
        <ShoppingBag className="size-4 text-primary" />
        <h2 className="text-sm font-bold text-foreground">
          Order Summary
          <span className="ml-1.5 font-normal text-muted-foreground">({itemLabel})</span>
        </h2>
      </div>

      {/* Line items */}
      <div className="max-h-72 overflow-y-auto divide-y divide-border">
        {items.map((item) => {
          const image = getPrimaryImage(item.product);
          const price = item.variant?.price ?? item.product.price;
          const compareAt = item.variant?.compareAtPrice ?? item.product.compareAtPrice;
          const discountPct = getDiscountPercent(item.product);

          const variantLabel = item.variant
            ? Object.entries(item.variant.attributes)
                .map(([slug, val]) => {
                  const attr = item.product.attributes.find((a) => a.slug === slug);
                  return attr?.options.find((o) => o.value === val)?.label ?? val;
                })
                .join(" · ")
            : null;

          return (
            <div
              key={`${item.product.id}::${item.variant?.id ?? "simple"}`}
              className="flex gap-3 px-4 py-3"
            >
              {/* Thumbnail + qty badge */}
              <div className="relative shrink-0">
                <div className="size-12 overflow-hidden rounded-lg border border-border bg-accent/30">
                  <img
                    src={image}
                    alt={item.product.name}
                    width={48}
                    height={48}
                    loading="lazy"
                    className="size-full object-contain p-1"
                  />
                </div>
                <span className="absolute -right-1.5 -top-1.5 flex size-4.5 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                  {item.quantity}
                </span>
              </div>

              {/* Info */}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground line-clamp-2 leading-snug">
                  {item.product.name}
                </p>
                {variantLabel && (
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{variantLabel}</p>
                )}
              </div>

              {/* Price */}
              <div className="shrink-0 text-right">
                <p className="text-xs font-bold text-price tabular-nums">
                  {formatPrice(price * item.quantity, config)}
                </p>
                {(compareAt && compareAt > price) || discountPct > 0 ? (
                  <p className="text-[10px] text-compare line-through tabular-nums">
                    {formatPrice((compareAt ?? price) * item.quantity, config)}
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Totals */}
      <div className="border-t border-border divide-y divide-border">
        <TotalRow label="Subtotal" value={formatPrice(subtotal, config)} />

        {promo?.isValid && promoSavings > 0 && !promo.freeShipping && (
          <TotalRow
            label={`Promo (${promo.promoApplied})`}
            value={`-${formatPrice(promoSavings, config)}`}
            valueClass="text-success font-semibold"
            icon={<Tag className="size-3 text-success" />}
          />
        )}
        {promo && !promo.isValid && (
          <div className="px-4 py-2">
            <p className="text-xs text-destructive">{promo.error}</p>
          </div>
        )}

        {cart.discountTotal > 0 && (
          <TotalRow
            label="Discount"
            value={`-${formatPrice(cart.discountTotal, config)}`}
            valueClass="text-success font-semibold"
            icon={<Tag className="size-3 text-success" />}
          />
        )}

        <TotalRow
          label="Delivery"
          value={shippingText.text}
          valueClass={cn(
            shippingText.green && "text-success font-semibold",
            !shippingCost && !shippingText.green && "text-xs text-muted-foreground",
          )}
          icon={<Truck className="size-3 text-muted-foreground" />}
        />
        {quote?.delivery && (
          <div className="px-4 py-2">
            <p className="text-xs font-semibold text-foreground">{quote.delivery.estimate.label}</p>
            <p className="text-[10px] text-muted-foreground">
              {quote.delivery.zoneName} · {quote.delivery.destinationLabel}
            </p>
          </div>
        )}

        {taxAmount > 0 && (
          <TotalRow
            label={`${config.tax.label} (${Math.round((config.tax.defaultRate ?? 0) * 100)}%)`}
            value={formatPrice(taxAmount, config)}
          />
        )}

        {config.tax.pricesIncludeTax && (
          <div className="px-4 py-2">
            <p className="text-[10px] text-muted-foreground">Prices inclusive of all taxes</p>
          </div>
        )}

        {/* Grand total */}
        <div
          className={cn("flex items-center justify-between px-4 py-3.5", updating && "opacity-60")}
        >
          <span className="text-sm font-extrabold text-foreground">Total</span>
          <span className="text-base font-extrabold text-price tabular-nums">
            {formatPrice(orderTotal, config)}
          </span>
        </div>
      </div>

      {/* Savings callout */}
      {discountTotal > 0 && (
        <div className="mx-4 mb-3 rounded-lg bg-success/8 px-3 py-2">
          <p className="text-xs font-semibold text-success">
            🎉 You're saving {formatPrice(discountTotal, config)}!
          </p>
        </div>
      )}

      {/* Edit cart link */}
      <div className="border-t border-border px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0 text-success" />
            <span>Secure checkout</span>
          </div>
          <Link to="/cart" className="text-xs text-primary hover:underline underline-offset-2">
            Edit cart
          </Link>
        </div>
      </div>
    </aside>
  );
}

// ─── Row helper ───────────────────────────────────────────────────────────────

type TotalRowProps = {
  label: string;
  value: string;
  valueClass?: string;
  icon?: React.ReactNode;
};

function TotalRow({ label, value, valueClass, icon }: TotalRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <div className="flex items-center gap-1.5">
        {icon}
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <span className={cn("text-xs font-medium text-foreground tabular-nums", valueClass)}>
        {value}
      </span>
    </div>
  );
}
