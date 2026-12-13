/**
 * SPECIALS — ADS Wholesaler (/specials)
 * Every product currently on offer (compare-at price above the case price),
 * filterable by department. Guests see the products; prices unlock on sign-in
 * (server-side price gate).
 */

import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Lock, Tag } from "lucide-react";
import { z } from "zod";
import { storeConfig } from "@/config/store";
import { cn } from "@/lib/utils";
import { getStorefrontOnSaleProducts } from "@/lib/storefront-data";
import { getDiscountPercent, type Product } from "@/lib/products";
import { cardKey } from "@/lib/variants";
import { ProductCard } from "@/components/shop/ProductCard";
import { ProductCardSkeleton } from "@/components/shop/states/LoadingSkeleton";
import { useCatalog } from "@/providers/StoreProvider";
import { useAuth } from "@/providers/AuthProvider";

const searchSchema = z.object({
  cat: z.string().optional(),
  sort: z.enum(["saving", "newest"]).optional(),
});

export const Route = createFileRoute("/specials")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: `Specials — ${storeConfig.name}` },
      {
        name: "description",
        content: `This week's wholesale specials at ${storeConfig.name} — reduced case prices for Texas businesses.`,
      },
    ],
  }),
  component: SpecialsPage,
});

const NAVY = "#153153";

function SpecialsPage() {
  const { cat, sort = "saving" } = Route.useSearch();
  const navigate = useNavigate({ from: "/specials" });
  const { categories } = useCatalog();
  const { user } = useAuth();

  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ["specials-all"],
    queryFn: () => getStorefrontOnSaleProducts({ data: undefined }) as Promise<Product[]>,
    staleTime: 60_000,
  });

  // Departments that actually have specials, in nav order.
  const depts = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) counts.set(p.categorySlug, (counts.get(p.categorySlug) ?? 0) + 1);
    return categories.filter((c) => counts.has(c.slug)).map((c) => ({ ...c, count: counts.get(c.slug)! }));
  }, [products, categories]);

  const shown = React.useMemo(() => {
    const list = cat ? products.filter((p) => p.categorySlug === cat || p.categorySlugs?.includes(cat)) : products;
    return [...list].sort((a, b) =>
      sort === "newest"
        ? String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))
        : getDiscountPercent(b) - getDiscountPercent(a),
    );
  }, [products, cat, sort]);

  const pill = (active: boolean) =>
    cn(
      "shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition-colors",
      active
        ? "border-primary bg-primary font-semibold text-primary-foreground"
        : "border-border bg-white text-foreground hover:border-primary hover:text-primary",
    );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-3 md:px-6 md:pb-16 md:pt-8">
      {user && <h1 className="sr-only">Specials</h1>}
      {/* Header — hidden once signed in */}
      {!user && (
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-white px-6 py-7 md:flex-row md:items-center md:justify-between md:px-8">
        <div className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Tag className="size-6" />
          </span>
          <div>
            <h1 className="text-3xl font-bold tracking-tight" style={{ color: NAVY }}>
              Specials
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Reduced case prices this week
              {products.length > 0 && <> · {products.length} products</>}
            </p>
          </div>
        </div>
        {!user && (
          <Link
            to="/auth"
            search={{ tab: "register" }}
            className="inline-flex h-11 items-center gap-2 self-start rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-[var(--primary-hover)] md:self-auto"
          >
            <Lock className="size-4" /> Register to see special prices
          </Link>
        )}
      </div>
      )}

      {/* Department filter + sort */}
      {depts.length > 0 && (
        <div className={cn("flex flex-col gap-3 md:flex-row md:items-center", user ? "mt-0" : "mt-5")}>
          <nav
            aria-label="Filter specials by department"
            className="-mx-4 min-w-0 overflow-x-auto scroll-smooth md:flex-1 px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
          >
            <ul className="flex gap-2">
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ search: (s) => ({ ...s, cat: undefined }), resetScroll: false })}
                  className={pill(!cat)}
                >
                  All specials
                </button>
              </li>
              {depts.map((d) => (
                <li key={d.slug}>
                  <button
                    type="button"
                    onClick={() => navigate({ search: (s) => ({ ...s, cat: d.slug }), resetScroll: false })}
                    className={pill(cat === d.slug)}
                  >
                    {d.label} <span className="opacity-70">({d.count})</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}

      {/* Products */}
      <div className="mt-6">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="rounded-xl border border-border bg-white px-6 py-16 text-center">
            <p className="font-semibold" style={{ color: NAVY }}>
              No specials right now
            </p>
            <p className="mt-1 text-sm text-muted-foreground">New offers are added every week.</p>
            <Link to="/shop" className="mt-4 inline-block text-sm font-semibold text-primary hover:underline">
              Browse all products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {shown.map((p) => (
              <ProductCard key={cardKey(p)} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
