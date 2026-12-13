/**
 * ALL BRANDS — ADS Wholesaler storefront (/brands)
 * Every active brand (admin order); tapping one opens its products
 * (/shop?brand=…). Linked from "See all brands" on the homepage.
 */

import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Search } from "lucide-react";
import { storeConfig } from "@/config/store";
import { imgUrl } from "@/lib/image-url";
import { useCatalog } from "@/providers/StoreProvider";

export const Route = createFileRoute("/brands")({
  head: () => ({
    meta: [
      { title: `All Brands — ${storeConfig.name}` },
      {
        name: "description",
        content: `Shop lighting, battery and electrical products by brand at ${storeConfig.name}.`,
      },
    ],
  }),
  component: BrandsPage,
});

function BrandsPage() {
  const { brands } = useCatalog();
  const [q, setQ] = React.useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? brands.filter(
        (b) => b.name.toLowerCase().includes(needle) || b.tagline?.toLowerCase().includes(needle),
      )
    : brands;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 md:px-6">
      <nav
        aria-label="Breadcrumb"
        className="mb-3 flex items-center gap-1 text-xs text-muted-foreground"
      >
        <Link to="/" className="hover:text-foreground">
          Home
        </Link>
        <ChevronRight className="size-3" />
        <span className="text-foreground">Brands</span>
      </nav>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            All Brands
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {brands.length} {brands.length === 1 ? "brand" : "brands"} · tap a brand to see its
            products
          </p>
        </div>
        {brands.length > 8 && (
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search brands…"
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          {brands.length === 0 ? "No brands yet." : `No brand matches “${q}”.`}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {shown.map((b) => (
            <li key={b.id}>
              <Link
                to="/shop"
                search={{ brand: b.id }}
                aria-label={`Shop ${b.name}`}
                className="group flex h-full flex-col items-center gap-3 rounded-xl border border-border bg-card p-4 text-center shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[var(--shadow-md)]"
              >
                <div className="flex h-20 w-full items-center justify-center">
                  {b.logoUrl ? (
                    <img
                      src={imgUrl(b.logoUrl, 240)}
                      alt={`${b.name} logo`}
                      loading="lazy"
                      className="max-h-20 max-w-[85%] object-contain"
                    />
                  ) : (
                    // No logo yet: show the name as a clean wordmark (not a letter circle)
                    <span className="px-2 text-lg font-semibold leading-tight tracking-tight text-foreground group-hover:text-primary">
                      {b.name}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  {b.logoUrl && (
                    <p className="truncate text-sm font-bold text-foreground group-hover:text-primary">
                      {b.name}
                    </p>
                  )}
                  {b.tagline && (
                    <p className="line-clamp-1 text-xs text-muted-foreground">{b.tagline}</p>
                  )}
                  {b.productCount != null && (
                    <p className="mt-1 text-[11px] font-medium text-muted-foreground">
                      {b.productCount} {b.productCount === 1 ? "product" : "products"}
                    </p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
