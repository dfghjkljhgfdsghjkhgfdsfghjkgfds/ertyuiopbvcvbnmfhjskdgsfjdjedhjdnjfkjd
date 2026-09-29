import { Link } from "@tanstack/react-router";
import { ChevronRight, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import { getCategoryBySlug } from "@/config/categories";
import type { Product } from "@/lib/products";

/**
 * PRODUCT BREADCRUMB — LightMart Product Detail Page
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders structured breadcrumb navigation:
 *   Home → Category → Subcategory (if set) → Product name
 *
 * All links resolve from product.categorySlug / product.subCategorySlug
 * via the categories config — no hard-coding.
 *
 * Hidden on mobile (takes up space better used by the header back arrow).
 */

type ProductBreadcrumbProps = {
  product: Product;
  className?: string;
};

export function ProductBreadcrumb({ product, className }: ProductBreadcrumbProps) {
  const category = getCategoryBySlug(product.categorySlug);
  const subCategory = category?.subcategories.find(
    (s) => s.slug === product.subCategorySlug,
  );

  type Crumb = {
    label: string;
    href?: string;
  };

  const crumbs: Crumb[] = [
    { label: "Home", href: "/" },
    ...(category
      ? [{ label: category.label, href: `/shop?cat=${category.slug}` }]
      : []),
    ...(subCategory
      ? [{ label: subCategory.label, href: `/shop?cat=${product.categorySlug}&sub=${subCategory.slug}` }]
      : []),
    { label: product.name }, // last crumb has no link
  ];

  return (
    <nav
      aria-label="Breadcrumb"
      className={cn("hidden md:flex items-center gap-1 text-xs text-muted-foreground", className)}
    >
      {crumbs.map((crumb, idx) => {
        const isLast = idx === crumbs.length - 1;
        return (
          <span key={idx} className="flex items-center gap-1">
            {idx > 0 && (
              <ChevronRight className="size-3 shrink-0 text-border" aria-hidden="true" />
            )}
            {idx === 0 && (
              <Home className="size-3 shrink-0" aria-hidden="true" />
            )}
            {isLast ? (
              <span
                aria-current="page"
                className="font-medium text-foreground line-clamp-1 max-w-[200px]"
              >
                {crumb.label}
              </span>
            ) : (
              <Link
                to={crumb.href!}
                className="hover:text-foreground hover:underline transition-colors truncate max-w-[120px]"
              >
                {crumb.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
