import { imgUrl } from "@/lib/image-url";
import { cardSearch, isProductOutOfStock } from "@/lib/variants";
import * as React from "react";
import { Link } from "@tanstack/react-router";
import { Heart, ShoppingBasket } from "lucide-react";
import type { Product } from "@/lib/products";
import { getPrimaryImage, getDiscountPercent } from "@/lib/products";
import { cn } from "@/lib/utils";
import { useWishlist } from "@/lib/wishlist";
import { PriceDisplay } from "@/components/shop/PriceDisplay";
import { CardCartControl } from "@/components/shop/CardCartControl";
import { useCatalog } from "@/providers/StoreProvider";
import { useAuth } from "@/providers/AuthProvider";

/**
 * PRODUCT CARD — supermarket style
 * ─────────────────────────────────────────────────────────────────────────────
 *   default    — grid card (listings, homepage rows)
 *   compact    — denser grid card
 *   horizontal — image-left row
 *
 * Photo, one badge (discount or label), brand, name, pack size, price and the
 * shared add / quantity control (CardCartControl). Guests never receive prices
 * from the server (product.priceHidden); the card shows "Sign in for price".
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
  const { toggleItem, isWishlisted } = useWishlist();
  const { getBrand } = useCatalog();
  const { user } = useAuth();
  const soldOut = isProductOutOfStock(product);
  const locked = !user || !!product.priceHidden;

  const image = getPrimaryImage(product);
  const discountPct = locked ? 0 : getDiscountPercent(product);
  const wishlisted = isWishlisted(product.id);
  const horizontal = variant === "horizontal";
  const compact = variant === "compact";

  function handleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    toggleItem(product);
  }

  // Badges only when they carry information: a real discount, or a new line.
  const badge =
    discountPct > 0
      ? { text: `${discountPct}% off`, cls: "bg-pop text-pop-foreground" }
      : product.badge && /^new$/i.test(product.badge.label)
        ? { text: "New", cls: "bg-card text-foreground border border-border" }
        : null;

  const imageBlock = (
    <div
      className={cn(
        "relative overflow-hidden bg-secondary",
        horizontal ? "size-24 shrink-0 rounded-lg sm:size-28" : "aspect-[4/3] w-full",
      )}
    >
      {image ? (
        <img
          src={imgUrl(image, 400)}
          alt={product.images.find((i) => i.isPrimary)?.alt ?? product.name}
          loading="lazy"
          width={400}
          height={400}
          className={cn(
            "size-full object-cover transition-transform duration-500 group-hover:scale-105",
            soldOut && "opacity-50 grayscale",
          )}
        />
      ) : (
        <ShoppingBasket className="absolute inset-0 m-auto size-10 text-muted-foreground/40" aria-hidden />
      )}
      {!horizontal && badge && (
        <span
          className={cn(
            "absolute left-2 top-2 rounded px-1.5 py-0.5 text-[11px] font-semibold",
            badge.cls,
          )}
        >
          {badge.text}
        </span>
      )}
      {!horizontal && (
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={wishlisted}
          className={cn(
            "absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-white/95 shadow-sm transition-colors",
            wishlisted ? "text-heart" : "text-muted-foreground hover:text-heart",
          )}
        >
          <Heart className={cn("size-4", wishlisted && "fill-current")} />
        </button>
      )}
      {soldOut && (
        <span className="absolute inset-x-0 bottom-0 bg-foreground/75 py-1 text-center text-[11px] font-bold uppercase tracking-wide text-background">
          Out of stock
        </span>
      )}
    </div>
  );

  const brandName = getBrand(product.brand)?.name ?? product.brand;
  const info = (
    <div className={cn("flex min-w-0 flex-1 flex-col", horizontal ? "py-0.5" : "p-3")}>
      {(product.brand || product.sku) && (
        <p className="line-clamp-1 text-[11px] text-muted-foreground">
          {product.brand && <span className="font-medium">{brandName}</span>}
          {product.brand && product.sku && <span aria-hidden> · </span>}
          {product.sku && <span>SKU {product.sku}</span>}
        </p>
      )}
      <h3
        className={cn(
          "mt-0.5 line-clamp-2 font-semibold leading-snug text-foreground group-hover:text-primary",
          compact ? "min-h-[2.4rem] text-[13px]" : "min-h-[2.6rem] text-sm",
        )}
      >
        {product.name}
      </h3>
      {product.shortDescription && (
        <p className="mt-1 line-clamp-1 text-xs font-medium text-foreground/75">{product.shortDescription}</p>
      )}
      <div className="mt-auto pt-2">
        {!locked && (
          <PriceDisplay
            price={product.price}
            compareAtPrice={product.compareAtPrice}
            size="sm"
            showDiscount={false}
            className="mb-2"
          />
        )}
        <CardCartControl product={product} />
      </div>
    </div>
  );

  const wrapperClass = cn(
    "group relative overflow-hidden rounded-xl border border-border bg-card",
    "lift",
    horizontal ? "flex gap-3 p-2.5" : "flex flex-col",
    className,
  );

  const content = (
    <>
      {imageBlock}
      {info}
    </>
  );

  if (disableLink) return <div className={wrapperClass}>{content}</div>;

  return (
    <Link
      to="/product/$id"
      params={{ id: product.id }}
      search={cardSearch(product)}
      className={wrapperClass}
      aria-label={`View ${product.name}`}
    >
      {content}
    </Link>
  );
}
