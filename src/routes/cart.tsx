import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Heart, Minus, Plus, ShoppingBag, Store, Trash2, Ticket, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useCart, type CartItem } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { useStoreConfig } from "@/providers/StoreProvider";
import { formatPrice, storeConfig } from "@/config/store";
import { getPrimaryImage } from "@/lib/products";
import { usePromoCode } from "@/lib/use-promo-code";
import { useCartQuote } from "@/lib/use-cart-quote";
import { toDestination, useDeliveryLocation } from "@/lib/delivery-location";

/**
 * CART PAGE — ADS Wholesaler (/cart), Daraz-style
 * ─────────────────────────────────────────────────────────────────────────────
 *   [☐ SELECT ALL (n ITEMS)]                          [🗑 DELETE]
 *   [☐ Store name]
 *     [☐ img · name · option · stock left · price/was · ♡ 🗑 · − qty +]
 *   Order Summary: subtotal (selected items), shipping, voucher, total,
 *   [PROCEED TO CHECKOUT (n)] — only selected items go to checkout.
 */

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: `Basket — ${storeConfig.name}` },
      { name: "description", content: "Review your selected items and proceed to checkout." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

const lineKey = (i: CartItem) => `${i.product.id}::${i.variant?.id ?? ""}`;

function variantText(item: CartItem): string | null {
  if (!item.variant) return null;
  const parts = Object.entries(item.variant.attributes).map(
    ([k, v]) => `${k.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}: ${v}`,
  );
  return parts.length > 0 ? parts.join(", ") : null;
}

function stockLeft(item: CartItem): number | null {
  if (item.product.trackInventory === false || item.product.fulfilment?.allowBackorder) return null;
  return item.variant ? item.variant.stockQty : item.product.stockQty;
}

function CartPage() {
  const cart = useCart();
  const config = useStoreConfig();
  const navigate = useNavigate();
  const { toggleItem, isWishlisted } = useWishlist();
  const location = useDeliveryLocation();
  const destination = toDestination(location);

  const { items, selectedItems, selectedTotals } = cart;
  const promo = usePromoCode(selectedItems, destination);
  const { quote, isFetching } = useCartQuote(selectedItems, {
    promoCode: promo.applied,
    destination,
  });
  const [code, setCode] = React.useState("");
  const [confirmDelete, setConfirmDelete] = React.useState<CartItem[] | null>(null);

  const allSelected = items.length > 0 && selectedItems.length === items.length;
  const selectedQty = selectedTotals.totalQty;
  const goodsTotal = selectedTotals.orderTotal; // after product discounts
  const freeAbove = config.shipping.freeShippingThreshold;
  const freeDelivery = freeAbove !== null && goodsTotal >= freeAbove;
  const promoDiscount = promo.applied ? promo.discount : 0;
  const shipping =
    selectedItems.length > 0 && quote && !isFetching && !quote.shippingPending
      ? quote.shippingCost
      : null;
  // While the server re-quotes a changed selection, show the local total
  // instead of the previous selection's figure.
  const total =
    selectedItems.length === 0
      ? 0
      : quote && !isFetching
        ? quote.orderTotal
        : goodsTotal - promoDiscount + (shipping ?? 0);

  function removeLines(lines: CartItem[]) {
    for (const l of lines) cart.removeItem(l.product.id, l.variant?.id);
    toast.success(lines.length === 1 ? "Item removed from basket" : `${lines.length} items removed`);
    setConfirmDelete(null);
  }

  function toggleWishlist(item: CartItem) {
    const adding = !isWishlisted(item.product.id);
    toggleItem(item.product);
    toast.success(adding ? "Added to wishlist" : "Removed from wishlist");
  }

  function checkout() {
    if (selectedItems.length === 0) {
      toast.error("Please select at least one item to checkout.");
      return;
    }
    navigate({
      to: "/checkout",
      search: { promo: promo.applied ?? undefined, pay: undefined },
    });
  }

  if (!cart.hydrated) {
    return (
      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 lg:grid-cols-[1fr_360px]">
        <div className="h-72 animate-pulse rounded-lg bg-muted" />
        <div className="h-72 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
        <div className="grid size-20 place-items-center rounded-full bg-muted text-muted-foreground">
          <ShoppingBag className="size-9" strokeWidth={1.5} />
        </div>
        <p className="text-lg font-bold">There are no items in this basket</p>
        <Link
          to="/shop"
          search={{}}
          className="rounded-md bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-[var(--primary-hover)]"
        >
          Continue shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/40 pb-32 lg:pb-12">
      <div className="mx-auto grid max-w-6xl items-start gap-4 px-3 py-4 md:px-6 lg:grid-cols-[1fr_360px]">
        {/* ── Items ──────────────────────────────────────────────────────── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-md bg-card px-4 py-3 shadow-sm">
            <label className="flex cursor-pointer items-center gap-3 text-sm uppercase text-muted-foreground">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => cart.setAllSelected(e.target.checked)}
                className="size-4 accent-primary"
              />
              Select all ({items.length} item{items.length === 1 ? "" : "(s)"})
            </label>
            <button
              type="button"
              disabled={selectedItems.length === 0}
              onClick={() => setConfirmDelete(selectedItems)}
              className="flex items-center gap-1.5 text-sm uppercase text-muted-foreground hover:text-destructive disabled:opacity-40"
            >
              <Trash2 className="size-4" /> Delete
            </button>
          </div>

          <section className="rounded-md bg-card shadow-sm">
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => cart.setAllSelected(e.target.checked)}
                className="size-4 accent-primary"
                aria-label={`Select all items from ${config.name}`}
              />
              <Store className="size-4 text-muted-foreground" />
              <span className="text-sm font-semibold">{config.name}</span>
            </div>
            <ul>
              {items.map((item) => (
                <CartLine
                  key={lineKey(item)}
                  item={item}
                  selected={cart.isSelected(item.product.id, item.variant?.id)}
                  onToggle={() => cart.toggleSelected(item.product.id, item.variant?.id)}
                  onQty={(q) => cart.updateQty(item.product.id, item.variant?.id, q)}
                  onDelete={() => setConfirmDelete([item])}
                  onWishlist={() => toggleWishlist(item)}
                  wished={isWishlisted(item.product.id)}
                />
              ))}
            </ul>
          </section>
        </div>

        {/* ── Order summary ──────────────────────────────────────────────── */}
        <aside className="rounded-md bg-card p-4 shadow-sm lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold">Order Summary</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">
                Subtotal ({selectedQty} item{selectedQty === 1 ? "" : "s"})
              </dt>
              <dd>{formatPrice(goodsTotal, config)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Shipping Fee</dt>
              <dd>
                {selectedItems.length === 0
                  ? formatPrice(0, config)
                  : shipping === null
                    ? freeDelivery
                      ? <span className="text-success">Free</span>
                      : <span className="text-xs text-muted-foreground">Calculated at checkout</span>
                    : shipping === 0
                      ? <span className="text-success">Free</span>
                      : formatPrice(shipping, config)}
              </dd>
            </div>
            {freeAbove !== null && selectedItems.length > 0 && (
              <p
                className={cn(
                  "rounded-md px-3 py-2 text-xs",
                  freeDelivery ? "bg-success/10 text-success" : "bg-muted text-muted-foreground",
                )}
              >
                {freeDelivery
                  ? "🎉 You've unlocked free delivery!"
                  : `Add ${formatPrice(freeAbove - goodsTotal, config)} more for free delivery (orders above ${formatPrice(freeAbove, config)})`}
              </p>
            )}
            {promo.applied && (
              <div className="flex items-center justify-between text-success">
                <dt className="flex items-center gap-1.5">
                  <Ticket className="size-3.5" /> {promo.applied}
                  <button
                    type="button"
                    onClick={promo.remove}
                    aria-label="Remove voucher"
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X className="size-3.5" />
                  </button>
                </dt>
                <dd>-{formatPrice(promoDiscount, config)}</dd>
              </div>
            )}
          </dl>

          {!promo.applied && (
            <form
              className="mt-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (selectedItems.length === 0) {
                  toast.error("Select items before applying a voucher.");
                  return;
                }
                if (promo.apply(code)) setCode("");
              }}
            >
              <input
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  promo.clearError();
                }}
                placeholder="Enter Voucher Code"
                className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm uppercase placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="submit"
                disabled={promo.isPending}
                className="flex h-10 items-center rounded-md bg-sky-500 px-5 text-sm font-semibold uppercase text-white hover:bg-sky-600 disabled:opacity-60"
              >
                {promo.isPending ? <Loader2 className="size-4 animate-spin" /> : "Apply"}
              </button>
            </form>
          )}
          {promo.error && <p className="mt-1.5 text-xs text-destructive">{promo.error}</p>}

          <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
            <span className="font-medium">Total</span>
            <span className={cn("text-lg font-bold text-primary", isFetching && "opacity-60")}>
              {formatPrice(total, config)}
            </span>
          </div>
          {selectedTotals.discountTotal + promoDiscount > 0 && selectedItems.length > 0 && (
            <p className="mt-1 text-right text-xs text-success">
              You save {formatPrice(selectedTotals.discountTotal + promoDiscount, config)}
            </p>
          )}

          <button
            type="button"
            onClick={checkout}
            disabled={selectedItems.length === 0}
            className="mt-4 hidden w-full rounded-md bg-primary py-3 text-sm font-bold uppercase text-primary-foreground hover:bg-primary-hover disabled:opacity-50 lg:block"
          >
            Proceed to checkout ({selectedQty})
          </button>
        </aside>
      </div>

      {/* Mobile checkout bar */}
      <div className="fixed inset-x-0 bottom-14 z-30 flex items-center gap-3 border-t border-border bg-card px-4 py-3 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] md:bottom-0 lg:hidden">
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={(e) => cart.setAllSelected(e.target.checked)}
            className="size-4 accent-primary"
          />
          All
        </label>
        <div className="ml-auto text-right">
          <p className="text-[11px] text-muted-foreground">Total</p>
          <p className="font-bold text-primary">{formatPrice(total, config)}</p>
        </div>
        <button
          type="button"
          onClick={checkout}
          disabled={selectedItems.length === 0}
          className="rounded-md bg-primary px-5 py-3 text-sm font-bold uppercase text-primary-foreground disabled:opacity-50"
        >
          Checkout ({selectedQty})
        </button>
      </div>

      {/* Delete confirmation */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4"
          onMouseDown={() => setConfirmDelete(null)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-lg bg-card p-5 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold">Remove from basket</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {confirmDelete.length === 1
                ? "Item(s) will be removed from your cart."
                : `${confirmDelete.length} items will be removed from your cart.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-md border border-border px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => removeLines(confirmDelete)}
                className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CartLine({
  item,
  selected,
  wished,
  onToggle,
  onQty,
  onDelete,
  onWishlist,
}: {
  item: CartItem;
  selected: boolean;
  wished: boolean;
  onToggle: () => void;
  onQty: (q: number) => void;
  onDelete: () => void;
  onWishlist: () => void;
}) {
  const config = useStoreConfig();
  const price = item.variant?.price ?? item.product.price;
  const compare = item.variant?.compareAtPrice ?? item.product.compareAtPrice;
  const left = stockLeft(item);
  const option = variantText(item);
  const image = (item.variant?.imageUrls?.[0] ?? getPrimaryImage(item.product)) || null;

  return (
    <li className="flex gap-3 border-b border-border px-4 py-4 last:border-0">
      <input
        type="checkbox"
        checked={selected}
        onChange={onToggle}
        className="mt-8 size-4 shrink-0 accent-primary"
        aria-label={`Select ${item.product.name}`}
      />
      <Link
        to="/product/$id"
        params={{ id: item.product.id }}
        className="size-20 shrink-0 overflow-hidden rounded border border-border bg-muted"
      >
        {image ? (
          <img src={imgUrl(image, 100)} alt="" loading="lazy" className="size-full object-contain" />
        ) : (
          <ShoppingBag className="m-auto mt-6 size-7 text-muted-foreground" />
        )}
      </Link>
      <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="min-w-0">
          <Link
            to="/product/$id"
            params={{ id: item.product.id }}
            className="line-clamp-2 text-sm hover:text-primary"
          >
            {item.product.name}
          </Link>
          <p className="mt-1 text-xs text-muted-foreground">
            {[item.product.brand ? item.product.brand.toUpperCase() : "No Brand", option]
              .filter(Boolean)
              .join(", ")}
          </p>
          {left !== null && left <= 10 && (
            <p className="mt-1 text-xs text-primary">{left} item(s) left</p>
          )}
        </div>
        <div className="flex items-center gap-4 sm:flex-col sm:items-end sm:gap-1">
          <span className="text-base font-semibold text-primary">{formatPrice(price, config)}</span>
          {compare !== null && compare > price && (
            <span className="text-xs text-muted-foreground line-through">
              {formatPrice(compare, config)}
            </span>
          )}
          <span className="flex gap-3 sm:mt-1">
            <button
              type="button"
              onClick={onWishlist}
              aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
              aria-pressed={wished}
              className={cn("text-muted-foreground hover:text-primary", wished && "text-primary")}
            >
              <Heart className={cn("size-4", wished && "fill-current")} />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label="Remove"
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </button>
          </span>
        </div>
        <div className="flex items-start">
          {left === 1 && item.quantity === 1 ? (
            <span className="text-sm text-muted-foreground">Qty: 1</span>
          ) : (
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => onQty(item.quantity - 1)}
                disabled={item.quantity <= 1}
                aria-label="Decrease quantity"
                className="grid size-8 place-items-center bg-muted text-muted-foreground hover:bg-accent disabled:opacity-40"
              >
                <Minus className="size-3.5" />
              </button>
              <span className="w-10 text-center text-sm">{item.quantity}</span>
              <button
                type="button"
                onClick={() => onQty(item.quantity + 1)}
                disabled={left !== null && item.quantity >= left}
                aria-label="Increase quantity"
                className="grid size-8 place-items-center bg-muted text-muted-foreground hover:bg-accent disabled:opacity-40"
              >
                <Plus className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
