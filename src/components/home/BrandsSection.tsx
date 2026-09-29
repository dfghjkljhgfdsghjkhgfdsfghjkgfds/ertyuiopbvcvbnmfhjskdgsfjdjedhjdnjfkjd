import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { getFeaturedBrands } from "@/lib/brands";
import type { Brand } from "@/lib/brands";

/**
 * BRANDS SECTION — LightMart Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Infinite auto-scrolling marquee of brand logos, right → left.
 * Logos are duplicated so the loop is seamless.
 * CSS animation only — no JS scroll logic, no dependencies.
 */

type BrandsSectionProps = {
  brands?: Brand[];
  className?: string;
};

export function BrandsSection({
  brands = getFeaturedBrands(),
  className,
}: BrandsSectionProps) {
  if (brands.length === 0) return null;

  // Duplicate the list to create a seamless loop
  const doubled = [...brands, ...brands];

  return (
    <section aria-label="Popular brands" className={className}>
      {/* Heading */}
      <div className="mb-4">
        <h2 className="text-lg font-bold tracking-tight text-foreground md:text-xl">
          Popular Brands
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Shop by your favourite brands
        </p>
      </div>

      {/* Marquee wrapper — clips overflow, fades edges */}
      <div
        className="relative overflow-hidden"
        style={{
          maskImage:
            "linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)",
        }}
      >
        {/* Scrolling track */}
        <div
          className="flex gap-4 w-max"
          style={{
            animation: "marquee-rtl 28s linear infinite",
          }}
        >
          {doubled.map((brand, idx) => (
            <BrandCard key={`${brand.id}-${idx}`} brand={brand} />
          ))}
        </div>
      </div>

      {/* Keyframe injected as a style tag — avoids needing a tailwind plugin */}
      <style>{`
        @keyframes marquee-rtl {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </section>
  );
}

// ─── Brand Card ───────────────────────────────────────────────────────────────

function BrandCard({ brand }: { brand: Brand }) {
  return (
    <Link
      to={brand.shopUrl as "/"}
      aria-label={`Shop ${brand.name}`}
      className={cn(
        "group flex flex-col items-center justify-center gap-2 shrink-0",
        "rounded-xl border border-border bg-card",
        "px-5 py-3.5 min-w-[130px] min-h-[80px]",
        "shadow-[var(--shadow-card)]",
        "transition-all duration-200 hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 hover:border-primary/30",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {/* Logo */}
      <img
        src={brand.logoUrl ?? ""}
        alt={`${brand.name} logo`}
        width={90}
        height={40}
        loading="lazy"
        className="h-9 w-auto max-w-[90px] object-contain grayscale group-hover:grayscale-0 transition-all duration-300"
      />

      {/* Name */}
      <span className="text-[11px] font-semibold text-muted-foreground group-hover:text-foreground transition-colors text-center leading-tight">
        {brand.name}
      </span>
    </Link>
  );
}
