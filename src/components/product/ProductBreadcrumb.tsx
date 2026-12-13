import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useCatalog } from "@/providers/StoreProvider";
import type { Product } from "@/lib/products";

/**
 * PRODUCT BREADCRUMB — ADS Wholesaler Product Detail Page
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
  const category = useCatalog().getCategory(product.categorySlug);
  const subCategory = category?.subcategories.find((s) => s.slug === product.subCategorySlug);

  type Crumb = {
    label: string;
    href?: string;
  };

  const crumbs: Crumb[] = [
    { label: "Home", href: "/" },
    ...(category ? [{ label: category.label, href: `/shop?cat=${category.slug}` }] : []),
    ...(subCategory
      ? [
          {
            label: subCategory.label,
            href: `/shop?cat=${product.categorySlug}&sub=${subCategory.slug}`,
          },
        ]
      : []),
    { label: product.name }, // last crumb has no link
  ];

  return (
    <nav
      aria-label="Breadcrumb"
      className={cn("hidden md:flex items-center gap-1.5 text-sm text-muted-foreground", className)}
    >
      {crumbs.map((crumb, idx) => {
        const isLast = idx === crumbs.length - 1;
        return (
          <span key={idx} className="flex items-center gap-1">
            {idx > 0 && (
              <span className="text-muted-foreground/60" aria-hidden="true">
                /
              </span>
            )}
            {isLast ? (
              <span
                aria-current="page"
                className="font-medium text-foreground line-clamp-1 max-w-[420px]"
              >
                {crumb.label}
              </span>
            ) : (
              <Link
                to={crumb.href!}
                className="hover:text-[#2A55E5] transition-colors truncate max-w-[220px]"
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
