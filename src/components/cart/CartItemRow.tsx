import { imgUrl } from "@/lib/image-url";
import { Link } from "@tanstack/react-router";
import { Trash2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import { useStoreConfig } from "@/providers/StoreProvider";
import { formatPrice } from "@/config/store";
import { getPrimaryImage, getDiscountPercent } from "@/lib/products";
import { QuantitySelector } from "@/components/shop/QuantitySelector";
import type { CartItem } from "@/lib/cart";

/**
 * CART ITEM ROW — ADS Wholesaler Cart
 * ─────────────────────────────────────────────────────────────────────────────
 * A single line item in the cart — used in both CartDrawer and CartPage.
 *
 * Shows:
 *  • Product thumbnail (links to product page)
 *  • Product name + selected variant attributes
 *  • Stock status warning when low/out
 *  • Price (effective price + compare-at strikethrough + discount %)
 *  • Quantity stepper (capped at available stock)
 *  • Line total
 *  • Remove button
 *
 * Props:
 *  compact — condensed layout for the drawer (smaller image, less whitespace)
 */

type CartItemRowProps = {
  item: CartItem;
  compact?: boolean;
  className?: string;
};

export function CartItemRow({ item, compact = false, className }: CartItemRowProps) {
  const { removeItem, updateQty, addItem } = useCart();
  const config = useStoreConfig();

  const { product, variant, quantity } = item;

  const image = getPrimaryImage(product);
  const effectivePrice = variant?.price ?? product.price;
  const compareAtPrice = variant?.compareAtPrice ?? product.compareAtPrice;
  const lineTotal = effectivePrice * quantity;
  const discountPct = variant
    ? compareAtPrice && compareAtPrice > effectivePrice
      ? Math.round(((compareAtPrice - effectivePrice) / compareAtPrice) * 100)
      : 0
    : getDiscountPercent(product);

  // Stock for this specific line
  const effectiveStock = product.trackInventory ? (variant?.stockQty ?? product.stockQty) : null;
  const isLowStock = effectiveStock !== null && effectiveStock > 0 && effectiveStock <= 5;
  const isOutOfStock = effectiveStock !== null && effectiveStock <= 0;

  // Variant attribute labels for display e.g. "Wattage: 9W · Colour: Red"
  const variantLabel = variant
    ? Object.entries(variant.attributes)
        .map(([slug, val]) => {
          const attr = product.attributes.find((a) => a.slug === slug);
          const opt = attr?.options.find((o) => o.value === val);
          return opt?.label ?? val;
        })
        .join(" · ")
    : null;

  // Single / Case switch: products with one option type (e.g. "Pack") can be
  // switched right in the cart, keeping the same quantity.
  const packAttr = variant && product.attributes.length === 1 ? product.attributes[0]! : null;
  const packChoices = packAttr
    ? product.variants.filter((v) => v.isActive !== false && v.attributes[packAttr.slug] != null)
    : [];
  const switchTo = (next: (typeof product.variants)[number]) => {
    if (!variant || next.id === variant.id) return;
    const res = addItem(product, next, quantity);
    if (res === "out_of_stock") return;
    removeItem(product.id, variant.id);
  };

  const imgSize = compact ? "size-16 sm:size-20" : "size-20 sm:size-24";

  return (
    <div
      className={cn(
        "flex gap-3 rounded-xl bg-card border border-border p-3",
        "shadow-[var(--shadow-card)]",
        isOutOfStock && "opacity-60",
        className,
      )}
    >
      {/* Thumbnail */}
      <Link
        to="/product/$id"
        params={{ id: product.id }}
        className={cn(
          imgSize,
          "shrink-0 overflow-hidden rounded-lg bg-accent/30",
          "border border-border",
        )}
        tabIndex={-1}
        aria-hidden="true"
      >
        <img
          src={imgUrl(image, 120)}
          alt={product.images.find((i) => i.isPrimary)?.alt ?? product.name}
          width={96}
          height={96}
          loading="lazy"
          className="size-full object-contain p-1.5"
        />
      </Link>

      {/* Info */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {/* Name */}
        <Link
          to="/product/$id"
          params={{ id: product.id }}
          className="line-clamp-2 text-sm font-semibold text-foreground leading-snug hover:text-primary transition-colors"
        >
          {product.name}
        </Link>

        {/* Variant / attribute tags */}
        {packAttr && packChoices.length > 1 ? (
          <div role="group" aria-label={packAttr.name} className="flex flex-wrap gap-1">
            {packChoices.map((v) => {
              const val = v.attributes[packAttr.slug]!;
              const label = packAttr.options.find((o) => o.value === val)?.label ?? val;
              const active = v.id === variant?.id;
              const out = product.trackInventory && v.stockQty !== null && v.stockQty <= 0;
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={out}
                  aria-pressed={active}
                  onClick={() => switchTo(v)}
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-colors",
                    active
                      ? "border-primary bg-primary text-white"
                      : "border-border text-foreground hover:border-primary hover:text-primary",
                    out && "cursor-not-allowed opacity-40",
                  )}
                >
                  {label} · {formatPrice(v.price, config)}
                </button>
              );
            })}
          </div>
        ) : (
          variantLabel && (
            <p className="text-[11px] font-medium text-muted-foreground">{variantLabel}</p>
          )
        )}

        {/* Stock warning */}
        {(isOutOfStock || isLowStock) && (
          <div className="flex items-center gap-1">
            <AlertCircle
              className={cn("size-3 shrink-0", isOutOfStock ? "text-destructive" : "text-warning")}
            />
            <span
              className={cn(
                "text-[11px] font-semibold",
                isOutOfStock ? "text-destructive" : "text-warning",
              )}
            >
              {isOutOfStock ? "Out of stock" : `Only ${effectiveStock} left`}
            </span>
          </div>
        )}

        {/* Price row */}
        <div className="flex flex-wrap items-baseline gap-1.5">
          <span className="text-sm font-bold text-price">
            {formatPrice(effectivePrice, config)}
          </span>
          {compareAtPrice && compareAtPrice > effectivePrice && (
            <span className="text-xs text-compare line-through">
              {formatPrice(compareAtPrice, config)}
            </span>
          )}
          {discountPct > 0 && (
            <span className="rounded-full bg-off px-1.5 py-0.5 text-[10px] font-bold text-off-foreground">
              -{discountPct}%
            </span>
          )}
        </div>

        {/* Qty + line total + remove */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <QuantitySelector
            value={quantity}
            min={1}
            max={effectiveStock}
            size="sm"
            disabled={isOutOfStock}
            onChange={(qty) => updateQty(product.id, variant?.id ?? null, qty)}
          />

          <div className="flex items-center gap-2 ml-auto">
            <span className="text-sm font-bold text-foreground tabular-nums">
              {formatPrice(lineTotal, config)}
            </span>
            <button
              type="button"
              onClick={() => removeItem(product.id, variant?.id ?? null)}
              aria-label={`Remove ${product.name} from cart`}
              className={cn(
                "grid size-7 place-items-center rounded-lg",
                "text-muted-foreground hover:text-destructive hover:bg-destructive/10",
                "transition-colors",
              )}
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
