/**
 * 404 — page not found. Plain and on-brand: say what happened, offer search
 * and the main departments so the visitor can carry on shopping.
 */

import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Home, ShoppingBag } from "lucide-react";
import { HeaderSearchBar } from "@/components/header/HeaderSearchBar";
import { useCatalog } from "@/providers/StoreProvider";

export function NotFoundPage() {
  const router = useRouter();
  const { categories } = useCatalog();

  return (
    <div className="mx-auto flex min-h-[calc(100vh-14rem)] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-pop">Error 404</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-3 max-w-md text-muted-foreground">
        The link may be out of date, or the page has moved. Try a search or pick a department below.
      </p>

      <div className="mt-8 w-full max-w-lg text-left">
        <HeaderSearchBar variant="default" className="w-full" />
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-[var(--primary-hover)]"
        >
          <Home className="size-4" /> Go to homepage
        </Link>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-secondary"
        >
          <ShoppingBag className="size-4" /> Browse all products
        </Link>
        <button
          type="button"
          onClick={() => router.history.back()}
          className="inline-flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Go back
        </button>
      </div>

      {categories.length > 0 && (
        <div className="mt-10 w-full border-t border-border pt-6">
          <p className="text-sm font-medium text-muted-foreground">Popular departments</p>
          <ul className="mt-3 flex flex-wrap justify-center gap-2">
            {categories.slice(0, 8).map((c) => (
              <li key={c.slug}>
                <Link
                  to="/shop"
                  search={{ cat: c.slug }}
                  className="inline-block rounded-full border border-border bg-card px-3.5 py-1.5 text-sm text-foreground hover:border-primary hover:text-primary"
                >
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
