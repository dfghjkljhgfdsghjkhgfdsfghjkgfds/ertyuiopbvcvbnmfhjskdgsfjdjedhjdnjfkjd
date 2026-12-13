import { imgUrl } from "@/lib/image-url";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useCatalog } from "@/providers/StoreProvider";
import type { StorefrontBrand as Brand } from "@/lib/storefront-data";
import { SectionTitle } from "@/components/home/HomeSections";

/**
 * BRANDS SECTION — ADS Wholesaler Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Static grid of up to 10 brands (logo, or name + tagline when no logo yet).
 */

type BrandsSectionProps = {
  brands?: Brand[] | undefined;
  className?: string;
};

export function BrandsSection({ brands: brandsProp, className }: BrandsSectionProps) {
  // Featured brands from admin → Brands ("Show on homepage"); if none are
  // featured yet, show every active brand so the strip is never empty.
  const catalog = useCatalog();
  const featured = catalog.brands.filter((b) => b.featured);
  const brands = brandsProp ?? (featured.length > 0 ? featured : catalog.brands);
  if (brands.length === 0) return null;

  return (
    <section aria-label="Popular brands" className={className}>
      <SectionTitle title="Brands we carry" href="/brands" linkLabel="All brands" />
      <div
        className="brands-marquee overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
      >
        {/* The list is rendered twice; the track slides by exactly half its width for a seamless loop */}
        <div className="brands-marquee-track flex w-max">
          {[0, 1].map((copy) => (
            <ul key={copy} className="flex shrink-0 items-center gap-10 pr-10 md:gap-16 md:pr-16" aria-hidden={copy === 1}>
              {brands.map((brand) => (
                <li key={brand.id} className="shrink-0">
                  <BrandCard brand={brand} tabIndex={copy === 1 ? -1 : 0} />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Brand Card ───────────────────────────────────────────────────────────────

function BrandCard({ brand, tabIndex }: { brand: Brand; tabIndex?: number }) {
  return (
    <Link
      to={brand.shopUrl as "/"}
      aria-label={`Shop ${brand.name}`}
      {...(tabIndex !== undefined ? { tabIndex } : {})}
      className={cn(
        "group flex h-16 min-w-[110px] flex-col items-center justify-center px-2 text-center",
        "transition-opacity duration-200 hover:opacity-80",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {brand.logoUrl ? (
        <img
          src={imgUrl(brand.logoUrl, 160)}
          alt={`${brand.name} logo`}
          width={100}
          height={44}
          loading="lazy"
          className="h-12 w-auto max-w-[150px] object-contain"
        />
      ) : (
        <>
          <span className="whitespace-nowrap text-lg font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
            {brand.name}
          </span>
          {brand.tagline && (
            <span className="mt-0.5 whitespace-nowrap text-xs text-muted-foreground">{brand.tagline}</span>
          )}
        </>
      )}
    </Link>
  );
}
