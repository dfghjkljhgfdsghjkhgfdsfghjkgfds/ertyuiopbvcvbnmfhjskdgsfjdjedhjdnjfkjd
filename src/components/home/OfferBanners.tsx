/**
 * OFFER BANNERS — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Three pastel aisle banners (Fruits · Protein · Dryfruit): small eyebrow with
 * a rule, serif title, one line of copy and "Shop Now", photo on the right
 * fading into the card colour. Sits right after "This week's specials".
 */

import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const U = (id: string, w = 700) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

type Banner = {
  eyebrow: string;
  title: string[];
  text: string;
  search: { cat: string; sub?: string };
  image: string;
  alt: string;
  /** card background, accent (eyebrow rule + link) */
  bg: string;
  accent: string;
};

const BANNERS: Banner[] = [
  {
    eyebrow: "Fresh & seasonal",
    title: ["Fruits"],
    text: "Fresh, juicy, seasonal",
    search: { cat: "fruits-vegetables", sub: "fresh-fruits" },
    image: U("1610832958506-aa56368176cf"),
    alt: "Fresh fruit",
    bg: "#e6f1dc",
    accent: "#2f6b2a",
  },
  {
    eyebrow: "High-quality protein",
    title: ["Protein", "Fish & Meat"],
    text: "Fresh, hygienic, protein-rich",
    search: { cat: "meat-seafood" },
    image: U("1607623814075-e51df1bdc82f"),
    alt: "Fresh meat and sausages",
    bg: "#fbe4df",
    accent: "#b4321f",
  },
  {
    eyebrow: "Premium quality",
    title: ["Dryfruit"],
    text: "Premium nuts, dried fruit",
    search: { cat: "snacks-candy", sub: "nuts-dried-fruit" },
    image: U("1508061253366-f7da158b6d46"),
    alt: "Almonds",
    bg: "#f6e8d3",
    accent: "#8a5a1c",
  },
];

export function OfferBanners({ className }: { className?: string }) {
  return (
    <section aria-labelledby="shop-by-category" className={className}>
      <div className="mb-4 flex items-end justify-between gap-3 md:mb-5">
        <div>
          <h2 id="shop-by-category" className="text-xl font-bold tracking-tight text-[#153153] md:text-2xl">
            Shop by category
          </h2>
        </div>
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
          className="group relative flex min-h-[190px] overflow-hidden rounded-2xl sm:min-h-[220px] md:min-h-[260px]"
          style={{ backgroundColor: b.bg }}
        >
          {/* Photo on the right, fading into the card colour */}
          <img
            src={b.image}
            alt={b.alt}
            loading="lazy"
            className="absolute inset-y-0 right-0 h-full w-[58%] object-cover transition-transform duration-500 [mask-image:linear-gradient(to_right,transparent,black_35%)] group-hover:scale-105"
          />

          <div className="relative flex w-[58%] flex-col p-5 sm:p-6 md:p-7">
            <span className="font-serif text-[1.65rem] font-bold sm:text-3xl leading-[1.05] text-foreground md:text-[1.75rem] xl:text-[2rem]">
              {b.title.map((t) => (
                <span key={t} className="block whitespace-nowrap">
                  {t}
                </span>
              ))}
            </span>
            <span className="mt-3 text-sm font-medium text-foreground/70">{b.text}</span>
            <span
              className="mt-auto inline-flex items-center gap-1.5 pt-5 text-base font-semibold transition-all group-hover:gap-2.5"
              style={{ color: b.accent }}
            >
              Shop Now <ArrowRight className="size-4" />
            </span>
          </div>
        </Link>
      ))}
      </div>
    </section>
  );
}
