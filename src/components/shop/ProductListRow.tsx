import { Link } from "@tanstack/react-router";
import { ShoppingBasket } from "lucide-react";
import type { Product } from "@/lib/products";
import { getPrimaryImage, getDiscountPercent } from "@/lib/products";
import { imgUrl } from "@/lib/image-url";
import { cardSearch, isProductOutOfStock } from "@/lib/variants";
import { cn } from "@/lib/utils";
import { PriceDisplay } from "@/components/shop/PriceDisplay";
import { CardCartControl } from "@/components/shop/CardCartControl";
import { useCatalog } from "@/providers/StoreProvider";
import { useAuth } from "@/providers/AuthProvider";

/**
 * PRODUCT LIST ROW — dense "order sheet" view of the shop listing.
 * One product per row: photo · brand/SKU/name/pack · price · quantity control.
 * Buyers who know what they want scan and add many lines quickly.
 */
export function ProductListRow({ product, note }: { product: Product; note?: string }) {
  const { getBrand } = useCatalog();
  const { user } = useAuth();
  const image = getPrimaryImage(product);
  const soldOut = isProductOutOfStock(product);
  const locked = !user || !!product.priceHidden;
  const discountPct = locked ? 0 : getDiscountPercent(product);
  const brandName = getBrand(product.brand)?.name ?? product.brand;
  const link = { to: "/product/$id", params: { id: product.id }, search: cardSearch(product) } as const;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-3 py-3 sm:flex-nowrap sm:px-4">
      <Link {...link} className="relative block size-16 shrink-0 overflow-hidden rounded-lg bg-secondary" tabIndex={-1}>
        {image ? (
          <img
            src={imgUrl(image, 160)}
            alt=""
            loading="lazy"
            className={cn("size-full object-cover", soldOut && "opacity-50 grayscale")}
          />
        ) : (
          <ShoppingBasket className="absolute inset-0 m-auto size-6 text-muted-foreground/40" aria-hidden />
        )}
      </Link>

      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-[11px] text-muted-foreground">
          {product.brand && <span className="font-medium">{brandName}</span>}
          {product.brand && product.sku && <span aria-hidden> · </span>}
          {product.sku && <span>SKU {product.sku}</span>}
        </p>
        <Link {...link} className="line-clamp-1 text-sm font-semibold text-foreground hover:text-primary">
          {product.name}
        </Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {product.shortDescription && <span className="text-foreground/75">{product.shortDescription}</span>}
          {soldOut && <span className="font-semibold text-destructive">Out of stock</span>}
          {discountPct > 0 && (
            <span className="rounded bg-pop px-1.5 py-px text-[10px] font-semibold text-pop-foreground">
              {discountPct}% off
            </span>
          )}
        </p>
        {note && <p className="mt-0.5 text-xs font-medium text-primary">{note}</p>}
      </div>

      {/* Price + control: own line on phones, right-aligned columns from sm up */}
      <div className="flex w-full items-center justify-between gap-4 pl-20 sm:w-auto sm:justify-end sm:pl-0">
        {!locked && (
          <PriceDisplay
            price={product.price}
            compareAtPrice={product.compareAtPrice}
            size="sm"
            showDiscount={false}
            className="sm:w-28 sm:justify-end sm:text-right"
          />
        )}
        <CardCartControl product={product} layout="inline" />
      </div>
    </li>
  );
}
