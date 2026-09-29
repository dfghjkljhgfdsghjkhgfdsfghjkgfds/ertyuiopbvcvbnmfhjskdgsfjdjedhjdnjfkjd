import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ShoppingBag, Zap, Heart, Shield, Truck, RefreshCw,
  CheckCircle, AlertCircle, Package,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { useStoreConfig } from "@/providers/StoreProvider";
import { formatPrice } from "@/config/store";
import { RatingStars } from "@/components/shop/RatingStars";
import { PriceDisplay } from "@/components/shop/PriceDisplay";
import { QuantitySelector } from "@/components/shop/QuantitySelector";
import { ProductVariantSelector } from "@/components/product/ProductVariantSelector";
import { getDiscountPercent } from "@/lib/products";
import { getBrandById } from "@/lib/brands";
import type { Product, ProductVariant } from "@/lib/products";

/**
 * PRODUCT INFO PANEL — LightMart Product Detail Page
 * ─────────────────────────────────────────────────────────────────────────────
 * Right-hand panel on desktop, stacked below the image on mobile.
 * Contains all purchasable information:
 *
 *   1. Brand + title + wishlist
 *   2. Rating summary
 *   3. Price + discount
 *   4. Offers strip
 *   5. Attribute / variant pickers
 *   6. Quantity selector
 *   7. Add to Cart + Buy Now
 *   8. Delivery + returns info
 *   9. SKU + availability
 */

type ProductInfoPanelProps = {
  product: Product;
};

export function ProductInfoPanel({ product }: ProductInfoPanelProps) {
  const config   = useStoreConfig();
  const { addItem, openCart } = useCart();
  const { toggleItem, isWishlisted } = useWishlist();
  const navigate = useNavigate();

  // ── Variant / attribute state ──────────────────────────────────────────────
  const [selections, setSelections] = React.useState<Record<string, string>>({});
  const [touched,    setTouched]    = React.useState<Set<string>>(new Set());
  const [qty, setQty] = React.useState(1);

  const wishlisted     = isWishlisted(product.id);
  const discountPct    = getDiscountPercent(product);
  const brandData      = product.brand ? getBrandById(product.brand) : null;
  const hasVariants    = product.attributes.length > 0;

  // Determine effective price (use matching variant price if available)
  const matchedVariant: ProductVariant | null = React.useMemo(() => {
    if (!hasVariants || product.variants.length === 0) return null;
    return (
      product.variants.find((v) =>
        Object.entries(selections).every(
          ([slug, val]) => v.attributes[slug] === val,
        ),
      ) ?? null
    );
  }, [selections, product.variants, hasVariants]);

  const effectivePrice       = matchedVariant?.price       ?? product.price;
  const effectiveCompareAt   = matchedVariant?.compareAtPrice ?? product.compareAtPrice;
  const effectiveStock       = matchedVariant?.stockQty    ?? product.stockQty;

  // Stock status
  const isOutOfStock =
    product.trackInventory &&
    effectiveStock !== null &&
    effectiveStock <= 0;

  const isLowStock =
    !isOutOfStock &&
    product.trackInventory &&
    effectiveStock !== null &&
    config.display.lowStockThreshold !== null &&
    effectiveStock <= config.display.lowStockThreshold;

  // Max qty user can add
  const maxQty = effectiveStock ?? 99;

  // ── Validation ─────────────────────────────────────────────────────────────

  function validateAndGetVariant(): { valid: boolean; variant: ProductVariant | null } {
    if (!hasVariants) return { valid: true, variant: null };

    // Touch all required attributes
    const newTouched = new Set(product.attributes.map((a) => a.slug));
    setTouched(newTouched);

    // Check all selected
    const allSelected = product.attributes.every((a) => !!selections[a.slug]);
    if (!allSelected) return { valid: false, variant: null };

    return { valid: true, variant: matchedVariant };
  }

  // ── Cart actions ───────────────────────────────────────────────────────────

  function handleAddToCart() {
    const { valid, variant } = validateAndGetVariant();
    if (!valid) return;
    addItem(product, variant, qty);
    openCart();
  }

  function handleBuyNow() {
    const { valid, variant } = validateAndGetVariant();
    if (!valid) return;
    addItem(product, variant, qty);
    navigate({ to: "/settings" }); // TODO: replace with /checkout when built
  }

  function handleSelect(slug: string, value: string) {
    setSelections((s) => ({ ...s, [slug]: value }));
    setTouched((t) => new Set([...t, slug]));
  }

  return (
    <div className="flex flex-col gap-5">

      {/* ── 1. Brand + Title + Wishlist ──────────────────────────────── */}
      <div>
        {brandData && (
          <a
            href={brandData.shopUrl}
            className="mb-1 block text-xs font-semibold uppercase tracking-widest text-primary hover:underline"
          >
            {brandData.name}
          </a>
        )}
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-xl font-extrabold tracking-tight text-foreground md:text-2xl">
            {product.name}
          </h1>
          <button
            type="button"
            onClick={() => toggleItem(product)}
            aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-full border transition-all",
              wishlisted
                ? "border-heart bg-heart/10 text-heart"
                : "border-border text-muted-foreground hover:border-heart hover:text-heart hover:bg-heart/5",
            )}
          >
            <Heart
              className={cn("size-5 transition-all", wishlisted && "fill-heart")}
              strokeWidth={wishlisted ? 0 : 2}
            />
          </button>
        </div>
      </div>

      {/* ── 2. Rating summary ────────────────────────────────────────── */}
      {product.ratingsCount > 0 && (
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 rounded-lg bg-success/10 px-2.5 py-1 text-sm font-bold text-success">
            {product.rating.toFixed(1)}
            <RatingStars rating={product.rating} showCount={false} size="xs" />
          </span>
          <span className="text-sm text-muted-foreground">
            {product.ratingsCount.toLocaleString()} ratings
          </span>
          {product.soldCount > 0 && (
            <span className="text-sm text-muted-foreground">
              · {product.soldCount.toLocaleString()} sold
            </span>
          )}
        </div>
      )}

      {/* ── 3. Price + discount ──────────────────────────────────────── */}
      <div className="rounded-xl bg-secondary/60 px-4 py-3">
        <PriceDisplay
          price={effectivePrice}
          compareAtPrice={effectiveCompareAt}
          size="lg"
          showDiscount
        />
        {discountPct > 0 && (
          <p className="mt-0.5 text-xs text-success font-medium">
            You save {formatPrice(
              (effectiveCompareAt ?? effectivePrice) - effectivePrice,
              config,
            )}
          </p>
        )}
        {config.tax.pricesIncludeTax && (
          <p className="mt-0.5 text-[11px] text-muted-foreground">Inclusive of all taxes</p>
        )}
      </div>

      {/* ── 4. Offers ────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="mb-2 text-sm font-bold text-foreground">Available Offers</p>
        <ul className="flex flex-col gap-2">
          <li className="flex items-start gap-2 text-sm">
            <Shield className="size-4 shrink-0 text-primary mt-0.5" />
            <span><span className="font-semibold">Bank Offer</span> — Get 5% cashback on selected cards</span>
          </li>
          <li className="flex items-start gap-2 text-sm">
            <Package className="size-4 shrink-0 text-primary mt-0.5" />
            <span><span className="font-semibold">Partner Offer</span> — Buy 2 or more, get 10% off</span>
          </li>
        </ul>
      </div>

      {/* ── 5. Variant pickers ───────────────────────────────────────── */}
      {hasVariants && (
        <ProductVariantSelector
          attributes={product.attributes}
          selections={selections}
          touched={touched}
          onSelect={handleSelect}
        />
      )}

      {/* ── 6. Quantity + stock status ───────────────────────────────── */}
      <div className="flex items-center gap-4">
        <div>
          <p className="mb-1.5 text-sm font-semibold text-foreground">Quantity</p>
          <QuantitySelector
            value={qty}
            onChange={setQty}
            min={1}
            max={isOutOfStock ? 0 : maxQty}
            disabled={isOutOfStock}
            size="lg"
          />
        </div>

        {/* Stock status */}
        <div className="flex items-center gap-1.5 self-end pb-1">
          {isOutOfStock ? (
            <>
              <AlertCircle className="size-4 text-destructive" />
              <span className="text-sm font-semibold text-destructive">Out of Stock</span>
            </>
          ) : isLowStock ? (
            <>
              <AlertCircle className="size-4 text-warning" />
              <span className="text-sm font-semibold text-warning">
                Only {effectiveStock} left!
              </span>
            </>
          ) : (
            <>
              <CheckCircle className="size-4 text-success" />
              <span className="text-sm font-semibold text-success">In Stock</span>
            </>
          )}
        </div>
      </div>

      {/* ── 7. Add to Cart + Buy Now ─────────────────────────────────── */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-xl py-3.5 text-base font-bold transition-all",
            "border border-primary text-primary bg-primary/8 hover:bg-primary hover:text-primary-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            "active:scale-[0.98]",
            isOutOfStock && "opacity-50 pointer-events-none",
          )}
        >
          <ShoppingBag className="size-5" />
          Add to Cart
        </button>
        <button
          type="button"
          onClick={handleBuyNow}
          disabled={isOutOfStock}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-xl py-3.5 text-base font-bold transition-all",
            "bg-primary text-primary-foreground hover:bg-primary-hover shadow-[var(--shadow-sm)]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            "active:scale-[0.98]",
            isOutOfStock && "opacity-50 pointer-events-none",
          )}
        >
          <Zap className="size-5" />
          Buy Now
        </button>
      </div>

      {/* ── 8. Delivery + returns ────────────────────────────────────── */}
      <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
        {/* Delivery row */}
        <div className="flex items-start gap-3 px-4 py-3">
          <Truck className="size-5 shrink-0 text-primary mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-foreground">Delivery</p>
            {config.shipping.freeShippingThreshold !== null ? (
              <p className="text-xs text-muted-foreground">
                Free delivery on orders over{" "}
                {formatPrice(config.shipping.freeShippingThreshold, config)}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {product.shipping.freeShipping
                  ? "Free delivery on this product"
                  : "Delivery charges apply — calculated at checkout"}
              </p>
            )}
          </div>
        </div>

        {/* Returns row */}
        <div className="flex items-start gap-3 px-4 py-3">
          <RefreshCw className="size-5 shrink-0 text-primary mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-foreground">7-Day Return Policy</p>
            <p className="text-xs text-muted-foreground">
              Easy returns within 7 days of delivery
            </p>
          </div>
        </div>

        {/* Warranty row (if product has a warranty tag) */}
        {product.tags.includes("warranty") && (
          <div className="flex items-start gap-3 px-4 py-3">
            <Shield className="size-5 shrink-0 text-primary mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-foreground">Manufacturer Warranty</p>
              <p className="text-xs text-muted-foreground">
                Covered under manufacturer warranty
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ── 9. Product meta ──────────────────────────────────────────── */}
      <div className="rounded-xl border border-border bg-card px-4 py-3">
        <dl className="flex flex-col gap-2 text-sm">
          {product.sku && (
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 font-medium text-muted-foreground">SKU</dt>
              <dd className="font-mono text-foreground">{product.sku}</dd>
            </div>
          )}
          {brandData && (
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 font-medium text-muted-foreground">Brand</dt>
              <dd className="text-foreground">{brandData.name}</dd>
            </div>
          )}
          <div className="flex gap-3">
            <dt className="w-24 shrink-0 font-medium text-muted-foreground">Availability</dt>
            <dd className={isOutOfStock ? "text-destructive" : "text-success"}>
              {isOutOfStock ? "Out of Stock" : "In Stock"}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
