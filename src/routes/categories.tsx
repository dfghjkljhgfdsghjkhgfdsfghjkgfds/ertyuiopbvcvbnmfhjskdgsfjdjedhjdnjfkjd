/**
 * ALL CATEGORIES — ADS Wholesaler (/categories)
 * Department directory (also the "Category" tab of the mobile bottom nav).
 * Desktop: department cards listing their aisles. Phones: a compact list.
 */

import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronRight, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { imgUrl } from "@/lib/image-url";
import { storeConfig } from "@/config/store";
import { useCatalog } from "@/providers/StoreProvider";
import { CategoryIcon, resolveCategoryIcon } from "@/components/category/CategoryIcon";
import type { StorefrontCategory } from "@/lib/storefront-data";

export const Route = createFileRoute("/categories")({
  head: () => ({
    meta: [
      { title: `Departments — ${storeConfig.name}` },
      { name: "description", content: `Browse every category at ${storeConfig.name}.` },
    ],
  }),
  component: CategoriesPage,
});

function CategoriesPage() {
  const { categories } = useCatalog();
  const [q, setQ] = React.useState("");

  const needle = q.trim().toLowerCase();
  const shown = needle
    ? categories.filter(
        (c) =>
          c.label.toLowerCase().includes(needle) ||
          c.subcategories.some((s) => s.label.toLowerCase().includes(needle)),
      )
    : categories;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-5 md:px-6 md:pb-16 md:pt-8">
      {/* Header */}
      <nav aria-label="Breadcrumb" className="hidden text-xs text-muted-foreground md:block">
        <Link to="/" className="hover:text-foreground">
          Home
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-foreground">Departments</span>
      </nav>
      <div className="flex flex-col gap-4 border-b border-border pb-5 md:mt-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">Departments</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {categories.length} departments · Shop by aisle, priced by the case
          </p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a department or aisle"
            aria-label="Find a department or aisle"
            className="w-full rounded-md border border-border bg-card py-2.5 pl-9 pr-9 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          {categories.length === 0 ? "No departments yet." : `No department or aisle matches “${q}”.`}
        </p>
      ) : (
        <>
          {/* Phones: compact list */}
          <ul className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card md:hidden">
            {shown.map((c) => (
              <li key={c.id}>
                <Link to="/shop" search={{ cat: c.slug }} className="flex items-center gap-3 px-3 py-3 active:bg-muted">
                  <Thumb c={c} className="size-14 rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-foreground">{c.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {c.subcategories.map((s) => s.label).join(" · ") || "All products"}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>

          {/* Tablet & desktop: department cards with their aisles */}
          <ul className="mt-6 hidden gap-5 md:grid md:grid-cols-2 lg:grid-cols-3">
            {shown.map((c) => {
              const subs = c.subcategories;
              const visible = subs.slice(0, MAX_AISLES);
              return (
                <li
                  key={c.id}
                  className="flex flex-col rounded-xl border border-border bg-card p-5 transition-shadow hover:shadow-[0_12px_30px_-18px_rgba(16,24,40,0.35)]"
                >
                  <Link to="/shop" search={{ cat: c.slug }} className="group flex items-center gap-4">
                    <Thumb c={c} className="size-16 rounded-lg" />
                    <span className="min-w-0">
                      <span className="block text-lg font-semibold leading-tight text-foreground group-hover:text-primary">
                        {c.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {subs.length > 0 ? `${subs.length} aisle${subs.length === 1 ? "" : "s"}` : "All products"}
                      </span>
                    </span>
                  </Link>

                  {visible.length > 0 && (
                    <ul className="mt-4 grid gap-y-1.5 border-t border-border pt-4 text-sm">
                      {visible.map((s) => (
                        <li key={s.slug}>
                          <Link
                            to="/shop"
                            search={{ cat: c.slug, sub: s.slug }}
                            className={cn(
                              "text-foreground/80 hover:text-primary hover:underline",
                              needle && s.label.toLowerCase().includes(needle) && "font-semibold text-primary",
                            )}
                          >
                            {s.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}

                  <Link
                    to="/shop"
                    search={{ cat: c.slug }}
                    className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-primary transition-all hover:gap-2"
                  >
                    {subs.length > MAX_AISLES ? `See all ${subs.length} aisles` : `Shop ${c.label}`}
                    <ArrowRight className="size-4" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

const MAX_AISLES = 5;

/** Department photo, or its icon on a soft tile when no photo is set. */
function Thumb({ c, className }: { c: StorefrontCategory; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden bg-secondary", className)}>
      {c.image ? (
        <img src={imgUrl(c.image, 160)} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <CategoryIcon icon={resolveCategoryIcon(c)} className="size-1/2 text-primary" />
      )}
    </span>
  );
}
