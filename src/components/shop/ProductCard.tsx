import { imgUrl } from "@/lib/image-url";
import { cardSearch } from "@/lib/variants";
import * as React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Heart, Plus, ShoppingBag } from "lucide-react";
import type { Product } from "@/lib/products";
import { getPrimaryImage, getDiscountPercent } from "@/lib/products";
import { cn } from "@/lib/utils";
import { isProductOutOfStock } from "@/lib/variants";
import { useCart } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { PriceDisplay } from "@/components/shop/PriceDisplay";
import { RatingStars } from "@/components/shop/RatingStars";
import { ProductBadge } from "@/components/shop/ProductBadge";
import { FestiveOfferBadge } from "@/components/shop/FestiveOfferBadge";

/**
 * PRODUCT CARD — Battery Mandu Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Reusable card for product grids. All sub-components (price, rating, badge)
 * are independent design-system pieces — swappable without changing this card.
 *
 * Variants:
 *   default   — standard 2–4 column grid card (most listings)
 *   compact   — denser card for sidebars / "also bought" rows
 *   horizontal — image-left layout for cart rows / search results
 *
 * @example
 *   <ProductCard product={p} />
 *   <ProductCard product={p} variant="compact" />
 *   <ProductCard product={p} variant="horizontal" />
 */

type CardVariant = "default" | "compact" | "horizontal";

type ProductCardProps = {
  product: Product;
  variant?: CardVariant;
  /** Prevent navigation — useful for cart/preview drawers */
  disableLink?: boolean;
  className?: string | undefined;
};

export function ProductCard({
  product,
  variant = "default",
  disableLink = false,
  className,
}: ProductCardProps) {
  const { addItem, items } = useCart();
  const { toggleItem, isWishlisted } = useWishlist();
  const navigate = useNavigate();
  // Count shown on the "+" button = units of this product already in the cart
  const quantity = items
    .filter((i) => i.product.id === product.id)
    .reduce((n, i) => n + i.quantity, 0);
  const hasOptions = product.variants.length > 0;
  const soldOut = isProductOutOfStock(product);

  const image = getPrimaryImage(product);
  const discountPct = getDiscountPercent(product);
  const wishlisted = isWishlisted(product.id);

  function handleAddToCart(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (soldOut) {
      toast.error("This item is out of stock.");
      return;
    }
    // Products with options (colour, size…) need a choice first
    if (hasOptions) {
      toast.info("Please choose an option first");
      void navigate({
        to: "/product/$id",
        params: { id: product.id },
        search: cardSearch(product),
      });
      return;
    }
    const result = addItem(product, null, 1);
    if (result === "out_of_stock") toast.error("This item is out of stock.");
    else if (result === "max_reached")
      toast.info("You already have all available stock in your cart.");
    else if (quantity === 0) toast.success("Added to cart");
  }

  function handleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    toggleItem(product);
  }

  const cardContent =
    variant === "horizontal" ? (
      <HorizontalLayout
        product={product}
        image={image}
        discountPct={discountPct}
        wishlisted={wishlisted}
        onAddToCart={handleAddToCart}
        onWishlist={handleWishlist}
        quantity={quantity}
        soldOut={soldOut}
      />
    ) : variant === "compact" ? (
      <CompactLayout
        product={product}
        image={image}
        discountPct={discountPct}
        wishlisted={wishlisted}
        onAddToCart={handleAddToCart}
        onWishlist={handleWishlist}
        quantity={quantity}
        soldOut={soldOut}
      />
    ) : (
      <DefaultLayout
        product={product}
        image={image}
        discountPct={discountPct}
        wishlisted={wishlisted}
        onAddToCart={handleAddToCart}
        onWishlist={handleWishlist}
        quantity={quantity}
        soldOut={soldOut}
      />
    );

  const wrapperClass = cn(
    // Base card shell — same for all variants
    "group relative bg-card border border-border",
    "transition-all duration-200 ease-out",
    "hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 hover:border-border/60",
    "shadow-[var(--shadow-card)]",
    variant === "horizontal" ? "rounded-xl flex" : "rounded-xl flex flex-col",
    className,
  );

  if (disableLink) {
    return <div className={wrapperClass}>{cardContent}</div>;
  }

  return (
    <Link
      to="/product/$id"
      params={{ id: product.id }}
      search={cardSearch(product)}
      className={wrapperClass}
      aria-label={`View ${product.name}`}
    >
      {cardContent}
    </Link>
  );
}

// ─── Layout: Default ─────────────────────────────────────────────────────────

type LayoutProps = {
  product: Product;
  image: string;
  discountPct: number;
  wishlisted: boolean;
  onAddToCart: (e: React.MouseEvent) => void;
  onWishlist: (e: React.MouseEvent) => void;
  quantity?: number;
  soldOut?: boolean;
};

function DefaultLayout({
  product,
  image,
  discountPct,
  wishlisted,
  onAddToCart,
  onWishlist,
  quantity = 0,
  soldOut = false,
}: LayoutProps) {
  return (
    <div className="flex flex-col h-full p-3">
      {/* Top row: badge (left) + wishlist pinned to right */}
      <div className="flex items-start justify-between gap-1 min-h-[24px]">
        <div>
          <ProductBadge badge={product.badge} discountPercent={discountPct} size="sm" />
        </div>
        <WishlistButton wishlisted={wishlisted} onClick={onWishlist} size="sm" />
      </div>

      {/* Product image */}
      <div className="relative mx-auto my-2 aspect-square w-full overflow-hidden rounded-lg bg-accent/30">
        {image ? (
          <img
            src={imgUrl(image, 320)}
            alt={product.images.find((i) => i.isPrimary)?.alt ?? product.name}
            loading="lazy"
            width={400}
            height={400}
            className={cn(
              "size-full object-contain p-2 transition-transform duration-300 group-hover:scale-105",
              soldOut && "opacity-50 grayscale",
            )}
          />
        ) : (
          <ShoppingBag
            className="absolute inset-0 m-auto size-10 text-muted-foreground/40"
            aria-hidden
          />
        )}
        <FestiveOfferBadge size="sm" className="absolute bottom-1 right-1" />
        {soldOut && <OutOfStockOverlay />}
      </div>

      {/* Info */}
      <div className="mt-auto flex flex-col gap-1">
        {/* Brand */}
        {product.brand && (
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground line-clamp-1">
            {product.brand}
          </p>
        )}

        {/* Name */}
        <h3 className="text-sm font-semibold text-foreground leading-snug line-clamp-2">
          {product.name}
        </h3>

        {/* Rating */}
        {product.ratingsCount > 0 && (
          <RatingStars rating={product.rating} count={product.ratingsCount} size="xs" />
        )}

        {/* Price + Add to Cart */}
        <div className="mt-1 flex items-end justify-between gap-2">
          <PriceDisplay
            price={product.price}
            compareAtPrice={product.compareAtPrice}
            size="sm"
            showDiscount={true}
          />
          <AddToCartButton
            onClick={onAddToCart}
            label={product.name}
            quantity={quantity}
            disabled={soldOut}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Layout: Compact ─────────────────────────────────────────────────────────

function CompactLayout({
  product,
  image,
  discountPct,
  wishlisted,
  onAddToCart,
  onWishlist,
  quantity = 0,
  soldOut = false,
}: LayoutProps) {
  return (
    <div className="flex flex-col h-full p-2">
      {/* Badge */}
      <div className="flex items-start justify-between min-h-[20px]">
        <div>
          <ProductBadge badge={product.badge} discountPercent={discountPct} size="sm" />
        </div>
        <WishlistButton wishlisted={wishlisted} onClick={onWishlist} size="xs" />
      </div>

      {/* Image */}
      <div className="relative my-1.5 aspect-square w-full overflow-hidden rounded-md bg-accent/30">
        {image ? (
          <img
            src={imgUrl(image, 320)}
            alt={product.name}
            loading="lazy"
            width={200}
            height={200}
            className={cn(
              "size-full object-contain p-1 transition-transform duration-300 group-hover:scale-105",
              soldOut && "opacity-50 grayscale",
            )}
          />
        ) : (
          <ShoppingBag
            className="absolute inset-0 m-auto size-10 text-muted-foreground/40"
            aria-hidden
          />
        )}
        <FestiveOfferBadge size="xs" className="absolute bottom-0.5 right-0.5" />
        {soldOut && <OutOfStockOverlay />}
      </div>

      {/* Name */}
      <h3 className="text-xs font-semibold text-foreground leading-snug line-clamp-2">
        {product.name}
      </h3>

      {/* Price */}
      <div className="mt-1 flex items-center justify-between">
        <PriceDisplay price={product.price} size="sm" />
        <AddToCartButton
          onClick={onAddToCart}
          label={product.name}
          compact
          quantity={quantity}
          disabled={soldOut}
        />
      </div>
    </div>
  );
}

// ─── Layout: Horizontal ──────────────────────────────────────────────────────

function HorizontalLayout({
  product,
  image,
  discountPct,
  wishlisted,
  onAddToCart,
  onWishlist,
  quantity = 0,
  soldOut = false,
}: LayoutProps) {
  return (
    <>
      {/* Image */}
      <div className="relative w-28 shrink-0 overflow-hidden rounded-l-xl bg-accent/30 sm:w-36">
        {image ? (
          <img
            src={imgUrl(image, 320)}
            alt={product.name}
            loading="lazy"
            width={160}
            height={160}
            className={cn(
              "size-full object-contain p-3 transition-transform duration-300 group-hover:scale-105",
              soldOut && "opacity-50 grayscale",
            )}
          />
        ) : (
          <ShoppingBag
            className="absolute inset-0 m-auto size-10 text-muted-foreground/40"
            aria-hidden
          />
        )}
        <FestiveOfferBadge size="xs" className="absolute bottom-1 right-1" />
        {soldOut && <OutOfStockOverlay />}
        {(product.badge || discountPct > 0) && (
          <div className="absolute left-2 top-2">
            <ProductBadge badge={product.badge} discountPercent={discountPct} size="sm" />
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col justify-between gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {product.brand && (
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {product.brand}
              </p>
            )}
            <h3 className="text-sm font-semibold text-foreground leading-snug line-clamp-2">
              {product.name}
            </h3>
          </div>
          <WishlistButton wishlisted={wishlisted} onClick={onWishlist} size="sm" />
        </div>

        {product.ratingsCount > 0 && (
          <RatingStars rating={product.rating} count={product.ratingsCount} size="xs" />
        )}

        <div className="flex items-center justify-between gap-3">
          <PriceDisplay price={product.price} compareAtPrice={product.compareAtPrice} size="sm" />
          <AddToCartButton
            onClick={onAddToCart}
            label={product.name}
            quantity={quantity}
            disabled={soldOut}
          />
        </div>
      </div>
    </>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function WishlistButton({
  wishlisted,
  onClick,
  size,
}: {
  wishlisted: boolean;
  onClick: (e: React.MouseEvent) => void;
  size: "xs" | "sm";
}) {
  const sizeClass = size === "xs" ? "size-5" : "size-6";
  const iconClass = size === "xs" ? "size-3" : "size-3.5";

  return (
    <button
      aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
      onClick={onClick}
      className={cn(
        "grid shrink-0 place-items-center rounded-full transition-all duration-150",
        "hover:scale-110 active:scale-95",
        wishlisted ? "text-heart" : "text-muted-foreground hover:text-heart",
        sizeClass,
      )}
    >
      <Heart
        className={cn(iconClass, "transition-all", wishlisted && "fill-heart")}
        strokeWidth={wishlisted ? 0 : 2}
      />
    </button>
  );
}

function AddToCartButton({
  onClick,
  label,
  compact = false,
  quantity = 0,
  disabled = false,
}: {
  onClick: (e: React.MouseEvent) => void;
  label: string;
  compact?: boolean;
  quantity?: number;
  disabled?: boolean;
}) {
  if (disabled) {
    return (
      <button
        aria-label={`${label} is out of stock`}
        title="Out of stock"
        onClick={onClick}
        className={cn(
          "grid shrink-0 cursor-not-allowed place-items-center rounded-full bg-muted text-muted-foreground",
          compact ? "size-7" : "size-8",
        )}
      >
        <Plus className={compact ? "size-3.5" : "size-4"} strokeWidth={2.5} />
      </button>
    );
  }
  return (
    <button
      aria-label={
        quantity > 0 ? `Add one more ${label} (${quantity} in cart)` : `Add ${label} to cart`
      }
      onClick={onClick}
      className={cn(
        "grid shrink-0 place-items-center rounded-full",
        "bg-primary text-primary-foreground",
        "hover:bg-primary-hover active:scale-95",
        "transition-all duration-150 shadow-sm",
        "relative",
        compact ? "size-7" : "size-8",
      )}
    >
      {quantity > 0 ? (
        <>
          <span className="text-xs font-bold tabular-nums">{quantity > 99 ? "99+" : quantity}</span>
          <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-card text-primary shadow ring-1 ring-primary/30">
            <Plus className="size-2.5" strokeWidth={3} />
          </span>
        </>
      ) : (
        <Plus className={compact ? "size-3.5" : "size-4"} strokeWidth={2.5} />
      )}
    </button>
  );
}

function OutOfStockOverlay() {
  return (
    <span className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-full bg-foreground/80 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-background">
      Out of stock
    </span>
  );
}
