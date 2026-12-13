import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { getStorefrontOnSaleProducts } from "@/lib/storefront-data";
import type { Product } from "@/lib/products";
import { ProductCard } from "@/components/shop/ProductCard";
import { ScrollArrows, SectionTitle } from "@/components/home/HomeSections";

/**
 * THIS WEEK'S SPECIALS — on-sale products, biggest discounts first. Guests see the deals; prices
 * stay locked (server-side price gate).
 */

export function FlashSale({
  className,
  initialProducts,
}: {
  className?: string;
  initialProducts?: Product[] | null;
}) {
  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ["flash-sale"],
    queryFn: () => getStorefrontOnSaleProducts({ data: 12 }) as Promise<Product[]>,
    staleTime: 60_000,
    ...(initialProducts ? { initialData: initialProducts } : {}),
  });
  const scroller = React.useRef<HTMLDivElement>(null);

  if (products.length === 0) return null;

  return (
    <section id="flash-sale" aria-label="This week's specials" className={cn("scroll-mt-40", className)}>
      <SectionTitle
        title="This week's specials"
        href="/specials"
        linkLabel="All specials"
      >
        <ScrollArrows target={scroller} />
      </SectionTitle>
      <div
        ref={scroller}
        className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 md:gap-4"
      >
        {products.map((p) => (
          <ProductCard key={p.id} product={p} className="w-[170px] shrink-0 snap-start sm:w-[210px]" />
        ))}
      </div>
    </section>
  );
}

