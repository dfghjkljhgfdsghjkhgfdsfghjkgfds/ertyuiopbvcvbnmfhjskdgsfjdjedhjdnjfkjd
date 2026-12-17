import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * "Bulk Deals of the Week" — a short navy banner with an orange wave and a loaded
 * pallet that pops out above and below the card. Links to the offers page.
 * Phones: text on the left, pallet on the right, in one compact card.
 */

const NAVY = "#1a3f73";

/** Orange "sale seal" with a % sign (12-point scalloped badge). */
function SaleSeal({ className }: { className?: string }) {
  const pts = Array.from({ length: 24 }, (_, i) => {
    const r = i % 2 === 0 ? 50 : 43;
    const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
    return `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <polygon points={pts} fill="#f56808" stroke="#f56808" strokeWidth="6" strokeLinejoin="round" />
      <text
        x="50"
        y="51"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#fff"
        fontSize="46"
        fontWeight="800"
        fontFamily="inherit"
      >
        %
      </text>
    </svg>
  );
}

export function BulkDealsBanner({ className }: { className?: string }) {
  return (
    <section aria-labelledby="bulk-deals-title" className={cn("relative pt-8 sm:pt-12 md:pb-10 md:pt-16", className)}>
      <div
        className="relative min-h-[112px] rounded-2xl sm:min-h-[140px] md:min-h-[200px] md:rounded-[2rem] lg:min-h-[215px]"
        style={{ backgroundColor: NAVY }}
      >
        {/* Orange wave, clipped to the card's rounded shape */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
          <svg viewBox="0 0 1000 220" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <path d="M300 220 C 460 200, 520 130, 680 128 S 900 100, 1000 55 L1000 220 Z" fill="#f56808" />
            <path
              d="M250 220 C 420 208, 500 150, 670 146 S 900 125, 1000 85 L1000 100 C 900 140, 790 162, 670 165 S 470 215, 360 220 Z"
              fill="#ff9a45"
              opacity="0.55"
            />
          </svg>
        </div>

        {/* Text */}
        <div className="relative z-10 flex w-[50%] items-center gap-6 p-4 sm:w-[52%] sm:p-6 md:w-[56%] md:px-10 md:py-8 lg:w-[54%] lg:px-12">
          <div className="hidden shrink-0 items-center gap-6 xl:flex">
            <SaleSeal className="size-20 drop-shadow-lg" />
            <span aria-hidden className="h-24 w-px bg-white/35" />
          </div>

          <div className="min-w-0">
            <h2
              id="bulk-deals-title"
              className="text-[15px] font-extrabold leading-tight tracking-tight text-white sm:text-xl md:text-3xl xl:text-[2.4rem]"
            >
              Bulk Deals of the <span className="text-primary">Week</span>
            </h2>
            <p className="mt-2 hidden text-base leading-snug text-white/90 md:block xl:text-lg">
              Special wholesale prices on top supplies
            </p>
            <Link
              to="/specials"
              className="mt-2.5 inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3.5 text-[11px] font-bold text-white shadow-md transition-colors hover:bg-[var(--primary-hover)] sm:mt-3 sm:h-9 sm:px-5 sm:text-sm md:mt-5 md:h-12 md:gap-2 md:px-8 md:text-base"
            >
              View Deals <ArrowRight className="size-3.5 md:size-5" />
            </Link>
          </div>
        </div>

        {/* Pallet — pops out above (and on desktop below) the card */}
        <img
          src="/images/bulk.png"
          alt="Pallet of ASD Wholesaler boxes with fruit, cleaning supplies, paper goods and pantry staples on a pallet jack"
          loading="lazy"
          width={1517}
          height={1037}
          className="pointer-events-none absolute -bottom-2 right-0 z-10 h-auto w-[58%] object-contain object-bottom sm:-bottom-3 sm:right-3 sm:w-[46%] md:-bottom-10 md:w-auto md:right-6 md:h-[150%] md:max-w-[42%] lg:right-10 xl:max-w-none"
        />
      </div>
    </section>
  );
}
