/**
 * OFFER BANNERS — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Three category cards (Fruits · Fish & Meat · Dry Fruits): bold two-line title,
 * a short 3-word line, an orange "Shop Now" pill, and a cut-out product photo on
 * the right. Sits right after "This week's specials".
 */

import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

type Banner = {
  title: [string, string];
  text: string;
  search: { cat: string; sub?: string };
  image: string;
  alt: string;
  /** card background and the colour of the 3-word line */
  bg: string;
  accent: string;
};

const BANNERS: Banner[] = [
  {
    title: ["Fresh", "Fruits"],
    text: "Fresh, juicy, seasonal",
    search: { cat: "fruits-vegetables", sub: "fresh-fruits" },
    image: "/images/category/fruits-card.png",
    alt: "Fresh fruit",
    bg: "#fdecd2",
    accent: "#c2570c",
  },
  {
    title: ["Fish &", "Meat"],
    text: "Fresh, hygienic, protein-rich",
    search: { cat: "meat-seafood" },
    image: "/images/category/meats-card.png",
    alt: "Fresh fish and meat",
    bg: "#fbe4df",
    accent: "#b4321f",
  },
  {
    title: ["Dry", "Fruits"],
    text: "Premium nuts, dried fruit",
    search: { cat: "snacks-candy", sub: "nuts-dried-fruit" },
    image: "/images/category/dryfruits-card.png",
    alt: "Nuts and dried fruit",
    bg: "#f3e6d0",
    accent: "#8a5a1c",
  },
];

export function OfferBanners({ className }: { className?: string }) {
  return (
    <section aria-labelledby="shop-by-category" className={className}>
      <div className="mb-4 flex items-end justify-between gap-3 md:mb-5">
        <h2 id="shop-by-category" className="text-xl font-bold tracking-tight text-[#153153] md:text-2xl">
          Shop by category
        </h2>
        <Link to="/categories" className="shrink-0 text-sm font-semibold text-primary hover:underline">
          All categories →
        </Link>
      </div>
      <div className="grid gap-3 sm:gap-4 md:grid-cols-3 md:gap-5">
        {BANNERS.map((b) => (
          <Link
            key={b.title.join(" ")}
            to="/shop"
            search={b.search}
            className={cn(
              "lift group relative flex min-h-[104px] items-center overflow-hidden rounded-2xl px-4 py-3 sm:min-h-[150px] sm:px-6",
              "md:min-h-[200px] md:px-6 md:py-0 lg:px-8",
            )}
            style={{ backgroundColor: b.bg }}
          >
            <div className="relative z-10 w-[56%]">
              <span className="block text-lg font-extrabold leading-[1.08] tracking-tight text-[#22243a] sm:text-2xl md:text-[1.75rem] lg:text-[2rem]">
                {/* Phones: one line ("Fresh Fruits"); larger screens: two lines */}
                {b.title[0]} <br className="hidden md:block" />
                {b.title[1]}
              </span>
              <span className="mt-2 hidden text-sm font-medium leading-snug sm:block" style={{ color: b.accent }}>
                {b.text}
              </span>
              <span className="mt-2.5 inline-flex h-8 items-center rounded-full bg-primary px-4 text-xs font-semibold sm:mt-4 sm:h-10 sm:px-6 sm:text-sm text-primary-foreground transition-colors group-hover:bg-[var(--primary-hover)]">
                Shop Now
              </span>
            </div>

            {/* Cut-out photo, right side */}
            <img
              src={b.image}
              alt={b.alt}
              loading="lazy"
              width={520}
              className="pointer-events-none absolute -right-1 top-1/2 w-[40%] max-w-[260px] -translate-y-1/2 sm:-right-2 sm:w-[46%] md:w-[48%] object-contain drop-shadow-xl transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-2"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
