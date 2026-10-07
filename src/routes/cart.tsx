import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Banknote,
  Check,
  Landmark,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Ticket,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useCart, type CartItem } from "@/lib/cart";
import { useCatalog, useStoreConfig } from "@/providers/StoreProvider";
import { formatPrice, storeConfig } from "@/config/store";
import { getPrimaryImage } from "@/lib/products";
import { getAvailablePaymentMethods, type PaymentMethodId } from "@/lib/payments";
import { usePromoCode } from "@/lib/use-promo-code";
import { useSavedForLater, type SavedItem } from "@/lib/saved-for-later";
<<<<<<< HEAD
import { useCartQuote } from "@/lib/use-cart-quote";
import {
  locationLabel,
  openLocationPicker,
  toDestination,
  useDeliveryLocation,
} from "@/lib/delivery-location";
=======
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b

/**
 * CART PAGE — LightMart (/cart), Flipkart-style
 * ─────────────────────────────────────────────────────────────────────────────
 *   Shopping Cart
 *   [item card: image · name · option · rating · price · − 1 + · SAVE LATER / DELETE]
 *   Saved for later (n)
 *   Price Details  (price, discount, coupon, delivery, total) + payment chips
 *   [ Pay Rs. X ]   ← fixed at the bottom on mobile
 */

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: `Cart — ${storeConfig.name}` },
      { name: "description", content: "Review your selected items and proceed to checkout." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const cart = useCart();
  const config = useStoreConfig();
  const saved = useSavedForLater();
<<<<<<< HEAD
  const location = useDeliveryLocation();
  const destination = toDestination(location);
  const promo = usePromoCode(cart.items, destination);
  const { quote } = useCartQuote(cart.items, { promoCode: promo.applied, destination });
=======
  const promo = usePromoCode(cart.items);
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  const methods = getAvailablePaymentMethods(config);
  const [pay, setPay] = React.useState<PaymentMethodId | undefined>(methods[0]?.id);

  const { items } = cart;
<<<<<<< HEAD
  const total = quote?.orderTotal ?? cart.orderTotal;
  const deliveryIssue = quote?.issues.find(
    (i) => i.code === "NOT_DELIVERABLE" || i.code === "ADDRESS_INVALID",
  );
=======
  const total = promo.quote?.orderTotal ?? cart.orderTotal;
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  const savings = cart.discountTotal + (promo.applied ? promo.discount : 0);

  function saveForLater(item: CartItem) {
    saved.save({ product: item.product, variant: item.variant });
    cart.removeItem(item.product.id, item.variant?.id);
    toast.success("Saved for later");
  }

  function moveToCart(item: SavedItem) {
    const res = cart.addItem(item.product, item.variant, 1);
    if (res === "out_of_stock") {
      toast.error("This item is out of stock.");
      return;
    }
    saved.remove(item.product.id, item.variant?.id);
    toast.success("Moved to cart");
  }

  return (
    <div className="mx-auto max-w-6xl px-3 pb-28 pt-4 md:px-6 md:pb-16 md:pt-6">
      <div className="mb-4 flex items-center gap-3">
        <Link
          to="/"
          aria-label="Continue shopping"
          className="grid size-9 place-items-center rounded-full hover:bg-accent md:hidden"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-[28px]">
          Shopping Cart
        </h1>
        {cart.totalQty > 0 && (
          <span className="text-sm text-muted-foreground">
            ({cart.totalQty} item{cart.totalQty > 1 ? "s" : ""})
          </span>
        )}
      </div>

<<<<<<< HEAD
      {!cart.hydrated && items.length === 0 ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
=======
      {items.length === 0 ? (
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
        <EmptyCart />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_380px] lg:items-start">
          {/* ── Items ─────────────────────────────────────────────────── */}
          <div className="flex flex-col gap-3">
            {items.map((item) => (
              <CartCard
                key={`${item.product.id}::${item.variant?.id ?? "simple"}`}
                item={item}
                onSaveLater={() => saveForLater(item)}
              />
            ))}
          </div>

          {/* ── Price details ─────────────────────────────────────────── */}
          <div className="lg:sticky lg:top-24">
            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="mb-3 text-base font-bold text-foreground">Price Details</h2>
              <dl className="space-y-2.5 text-sm">
                <Row
                  label={`Price (${cart.totalQty} item${cart.totalQty > 1 ? "s" : ""})`}
                  value={formatPrice(cart.subtotal, config)}
                />
                {cart.discountTotal > 0 && (
                  <Row
                    label="Discount"
                    value={`− ${formatPrice(cart.discountTotal, config)}`}
                    valueClass="text-[#1C8D3F]"
                  />
                )}
                <PromoRow promo={promo} />
                <Row
                  label="Delivery"
                  value={
<<<<<<< HEAD
                    !destination ? (
                      <button
                        type="button"
                        onClick={openLocationPicker}
                        className="font-semibold text-[#2A55E5]"
                      >
                        Select location
                      </button>
                    ) : !quote ? (
                      <span className="text-muted-foreground">Calculating…</span>
                    ) : !quote.delivery ? (
                      <span className="text-destructive">Not deliverable</span>
                    ) : quote.shippingCost === 0 ? (
                      <span className="text-[#1C8D3F]">Free</span>
                    ) : (
                      formatPrice(quote.shippingCost, config)
                    )
                  }
                />
                {(quote?.taxAmount ?? cart.taxAmount) > 0 && (
                  <Row
                    label={`${config.tax.label} (${Math.round((config.tax.defaultRate ?? 0) * 100)}%)`}
                    value={formatPrice(quote?.taxAmount ?? cart.taxAmount, config)}
                  />
                )}
              </dl>
              {location && (
                <div className="mt-3 rounded-lg bg-[#F5F6F8] px-3 py-2 text-xs">
                  {deliveryIssue ? (
                    <p className="font-medium text-destructive">{deliveryIssue.message}</p>
                  ) : quote?.delivery ? (
                    <p>
                      <span className="font-semibold">{quote.delivery.estimate.label}</span> to{" "}
                      {locationLabel(location)}
                      {quote.shippingCost > 0 && quote.delivery.freeShippingAbove !== null && (
                        <span className="block text-muted-foreground">
                          Free delivery above{" "}
                          {formatPrice(quote.delivery.freeShippingAbove, config)}
                        </span>
                      )}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={openLocationPicker}
                    className="mt-1 font-semibold text-[#2A55E5]"
                  >
                    Change location
                  </button>
                </div>
              )}
=======
                    (promo.quote?.shippingCost ?? cart.shippingCost) === 0 ? (
                      <span className="text-[#1C8D3F]">Free</span>
                    ) : (
                      formatPrice(promo.quote?.shippingCost ?? cart.shippingCost, config)
                    )
                  }
                />
                {(promo.quote?.taxAmount ?? cart.taxAmount) > 0 && (
                  <Row
                    label={`${config.tax.label} (${Math.round((config.tax.defaultRate ?? 0) * 100)}%)`}
                    value={formatPrice(promo.quote?.taxAmount ?? cart.taxAmount, config)}
                  />
                )}
              </dl>
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
              <div className="mt-3 flex items-center justify-between border-t border-dashed border-border pt-3">
                <span className="text-base font-bold">Total Amount</span>
                <span className="text-lg font-bold tabular-nums">{formatPrice(total, config)}</span>
              </div>
              {savings > 0 && (
                <p className="mt-2 rounded-lg bg-[#E9F7EE] px-3 py-2 text-sm font-semibold text-[#1C8D3F]">
                  You will save {formatPrice(savings, config)} on this order
                </p>
              )}

              {/* Payment chips */}
              {methods.length > 0 && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Pay with
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {methods.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPay(m.id)}
                        aria-pressed={pay === m.id}
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors",
                          pay === m.id
                            ? "border-[#2A55E5] bg-[#EAF1FF] text-[#2A55E5]"
                            : "border-border hover:bg-accent",
                        )}
                      >
                        {m.id === "cash_on_delivery" ? (
                          <Banknote className="size-4" />
                        ) : (
                          <Landmark className="size-4" />
                        )}
                        {m.id === "cash_on_delivery" ? "COD" : m.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Desktop pay button */}
              <PayButton
                className="mt-4 hidden lg:flex"
                amount={formatPrice(total, config)}
                promo={promo.applied}
                pay={pay}
              />
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5 text-[#1C8D3F]" />
                Safe and secure payments. 100% authentic products.
              </p>
            </section>
          </div>
        </div>
      )}

      {/* ── Saved for later ─────────────────────────────────────────── */}
      {saved.items.length > 0 && (
        <section className="mt-6 lg:max-w-[calc(100%-396px)]">
          <h2 className="mb-3 text-lg font-bold">Saved for later ({saved.items.length})</h2>
          <div className="flex flex-col gap-3">
            {saved.items.map((s) => (
              <SavedCard
                key={`${s.product.id}::${s.variant?.id ?? ""}`}
                item={s}
                onMove={() => moveToCart(s)}
                onRemove={() => saved.remove(s.product.id, s.variant?.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Mobile fixed pay bar */}
      {items.length > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-card px-3 py-2.5 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] lg:hidden">
          <PayButton amount={formatPrice(total, config)} promo={promo.applied} pay={pay} />
        </div>
      )}
    </div>
  );
}

// ─── Item card ────────────────────────────────────────────────────────────────

function useLineInfo(product: CartItem["product"], variant: CartItem["variant"]) {
  const { getBrand } = useCatalog();
  const price = variant?.price ?? product.price;
  const mrp = variant ? variant.compareAtPrice : product.compareAtPrice;
  const pct = mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const option = variant
    ? Object.entries(variant.attributes)
        .map(([slug, val]) => {
          const attr = product.attributes.find((a) => a.slug === slug);
          return attr?.options.find((o) => o.value === val)?.label ?? val;
        })
        .join(", ")
    : (getBrand(product.brand)?.name ?? null);
  return { price, mrp, pct, option };
}

function CartCard({ item, onSaveLater }: { item: CartItem; onSaveLater: () => void }) {
  const { updateQty, removeItem } = useCart();
  const config = useStoreConfig();
  const { product, variant, quantity } = item;
  const { price, mrp, pct, option } = useLineInfo(product, variant);
  const stock = product.trackInventory ? (variant?.stockQty ?? product.stockQty) : null;
  const atMax = stock !== null && quantity >= stock;

  return (
    <article className="rounded-2xl border border-border bg-card p-3 md:p-4">
      <div className="flex gap-3 md:gap-4">
        <Link
          to="/product/$id"
          params={{ id: product.id }}
          className="size-24 shrink-0 overflow-hidden rounded-xl border border-border bg-[#F1F2F4] md:size-28"
        >
          <img
            src={getPrimaryImage(product)}
            alt={product.name}
            loading="lazy"
            className="size-full object-contain p-2 mix-blend-multiply"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            to="/product/$id"
            params={{ id: product.id }}
            className="line-clamp-2 text-base font-semibold leading-snug text-foreground hover:text-[#2A55E5]"
          >
            {product.name}
          </Link>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            {option && <span>{option}</span>}
            {product.ratingsCount > 0 && (
              <span className="flex items-center gap-0.5">
                <Star className="size-3.5 fill-[#FFB400] text-[#FFB400]" />
                <span className="text-xs">{product.rating.toFixed(1)}</span>
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
            <span className="text-lg font-bold text-foreground">{formatPrice(price, config)}</span>
            {pct > 0 && (
              <>
                <span className="text-sm text-muted-foreground line-through">
                  {formatPrice(mrp!, config)}
                </span>
                <span className="text-sm font-semibold text-[#1C8D3F]">{pct}% off</span>
              </>
            )}
          </div>
          {stock !== null && stock <= 5 && (
            <p className="mt-0.5 text-xs font-medium text-[#E8590C]">
              {stock <= 0 ? "Out of stock" : `Only ${stock} left`}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center rounded-lg border border-border">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={quantity <= 1}
            onClick={() => updateQty(product.id, variant?.id, quantity - 1)}
            className="grid size-8 place-items-center disabled:opacity-30"
          >
            <Minus className="size-3.5" />
          </button>
          <span className="w-8 text-center text-sm font-semibold tabular-nums">{quantity}</span>
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={atMax}
            onClick={() => updateQty(product.id, variant?.id, quantity + 1)}
            className="grid size-8 place-items-center disabled:opacity-30"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
        <div className="flex flex-col gap-1.5 sm:flex-row">
          <OutlineBtn onClick={onSaveLater}>Save later</OutlineBtn>
          <OutlineBtn onClick={() => removeItem(product.id, variant?.id)}>Delete</OutlineBtn>
        </div>
      </div>
    </article>
  );
}

function SavedCard({
  item,
  onMove,
  onRemove,
}: {
  item: SavedItem;
  onMove: () => void;
  onRemove: () => void;
}) {
  const config = useStoreConfig();
  const { price, mrp, pct, option } = useLineInfo(item.product, item.variant);
  return (
    <article className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
      <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-[#F1F2F4]">
        <img
          src={getPrimaryImage(item.product)}
          alt=""
          className="size-full object-contain p-1.5 mix-blend-multiply"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{item.product.name}</p>
        {option && <p className="text-xs text-muted-foreground">{option}</p>}
        <p className="text-sm">
          <span className="font-bold">{formatPrice(price, config)}</span>
          {pct > 0 && (
            <span className="ml-1.5 text-xs text-muted-foreground line-through">
              {formatPrice(mrp!, config)}
            </span>
          )}
        </p>
      </div>
      <div className="flex flex-col gap-1.5 sm:flex-row">
        <OutlineBtn onClick={onMove}>Move to cart</OutlineBtn>
        <OutlineBtn onClick={onRemove}>Remove</OutlineBtn>
      </div>
    </article>
  );
}

// ─── Bits ─────────────────────────────────────────────────────────────────────

function OutlineBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-foreground transition-colors hover:bg-accent"
    >
      {children}
    </button>
  );
}

function Row({
  label,
  value,
  valueClass,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("tabular-nums text-foreground", valueClass)}>{value}</dd>
    </div>
  );
}

function PromoRow({ promo }: { promo: ReturnType<typeof usePromoCode> }) {
  const config = useStoreConfig();
  const [open, setOpen] = React.useState(false);
  const [code, setCode] = React.useState("");

  if (promo.applied) {
    return (
      <div className="flex items-center justify-between gap-3">
        <dt className="flex items-center gap-1.5 text-muted-foreground">
          <Ticket className="size-3.5 text-[#1C8D3F]" />
          Coupon <span className="font-mono font-semibold text-foreground">{promo.applied}</span>
          <button
            type="button"
            onClick={() => {
              promo.remove();
              setCode("");
            }}
            aria-label="Remove coupon"
            className="rounded p-0.5 hover:bg-accent"
          >
            <X className="size-3" />
          </button>
        </dt>
        <dd className="tabular-nums text-[#1C8D3F]">
          {promo.freeShipping ? "Free delivery" : `− ${formatPrice(promo.discount, config)}`}
        </dd>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-sm font-semibold text-[#2A55E5]"
      >
        <Ticket className="size-3.5" /> Apply coupon
      </button>
    );
  }

  return (
    <div className="space-y-1.5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          promo.apply(code);
        }}
        className="flex gap-2"
      >
        <input
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            promo.clearError();
          }}
          placeholder="Enter coupon code"
          autoFocus
          className={cn(
            "min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-sm uppercase outline-none focus:ring-2 focus:ring-[#2A55E5]/30",
            promo.error ? "border-destructive" : "border-border",
          )}
        />
        <button
          type="submit"
          disabled={promo.isPending}
          className="flex items-center gap-1 rounded-lg bg-[#2A55E5] px-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {promo.isPending ? "…" : <Check className="size-4" />}
          Apply
        </button>
      </form>
      {promo.error && <p className="text-xs text-destructive">{promo.error}</p>}
    </div>
  );
}

function PayButton({
  amount,
  promo,
  pay,
  className,
}: {
  amount: string;
  promo: string | null;
  pay: PaymentMethodId | undefined;
  className?: string;
}) {
  return (
    <Link
      to="/checkout"
      search={{ promo: promo ?? undefined, pay }}
      className={cn(
        "flex w-full items-center justify-center rounded-xl bg-[#FFD43B] py-3.5 text-lg font-bold text-foreground transition-colors hover:bg-[#FFC800] active:scale-[0.99]",
        className,
      )}
    >
      Pay {amount}
    </Link>
  );
}

function EmptyCart() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-card py-20 text-center">
      <div className="grid size-20 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <ShoppingBag className="size-9" strokeWidth={1.5} />
      </div>
      <div className="max-w-xs">
        <p className="text-xl font-bold text-foreground">Your cart is empty</p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Add items to it now.</p>
      </div>
      <Link
        to="/shop"
        className="rounded-xl bg-[#2A55E5] px-10 py-3 text-base font-bold text-white hover:bg-[#2248c9]"
      >
        Shop now
      </Link>
    </div>
  );
}
