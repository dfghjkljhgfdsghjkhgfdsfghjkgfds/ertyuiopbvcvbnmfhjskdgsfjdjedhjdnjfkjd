import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Beer, CupSoda } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Two drink promos side by side — "Popular Beer, Bulk Supply" and "Cold Drinks in
 * Bulk at Best Price". The product pictures are cut from one artwork
 * (public/images/beer-drinks.webp, 2000×667) so the text stays real, sharp and responsive.
 */

const ART = { src: "/images/beer-drinks.webp", w: 2000, h: 667 };

/** Shows one rectangle (x, y, w, h in artwork pixels) of the shared artwork, keeping its shape. */
function ArtCrop({
  x,
  y,
  w,
  h,
  label,
  className,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  className?: string;
}) {
  const style: React.CSSProperties = {
    aspectRatio: `${w} / ${h}`,
    backgroundImage: `url("${ART.src}")`,
    backgroundRepeat: "no-repeat",
    backgroundSize: `${(ART.w / w) * 100}% auto`,
    backgroundPosition: `${(x / (ART.w - w)) * 100}% ${(y / (ART.h - h)) * 100}%`,
  };
  return <div role="img" aria-label={label} className={className} style={style} />;
}

type Promo = {
  key: string;
  bg: string;
  icon: typeof Beer;
  title: React.ReactNode;
  brands: string;
  cta: string;
  ctaCls: string;
  /** Picture side and crop */
  side: "left" | "right";
  crop: { x: number; y: number; w: number; h: number; label: string };
};

const PROMOS: Promo[] = [
  {
    key: "beer",
    bg: "#fbe7ea",
    icon: Beer,
    title: (
      <>
        Popular <span className="text-primary">Beer</span>
        <br />
        Bulk Supply
      </>
    ),
    brands: "Heineken • Stella Artois • BrewDog • Budweiser",
    cta: "Order in Bulk",
    ctaCls: "bg-[#16a34a] text-white hover:bg-[#15803d]",
    side: "left",
    crop: { x: 14, y: 170, w: 486, h: 420, label: "Heineken, Stella Artois, BrewDog and Budweiser cans with a beer bulk pack" },
  },
  {
    key: "cold-drinks",
    bg: "#fdf3e1",
    icon: CupSoda,
    title: (
      <>
        <span className="text-primary">Cold Drinks</span>
        <br />
        in Bulk<span className="hidden sm:inline"> at Best Price</span>
      </>
    ),
    brands: "Coca-Cola • Pepsi • Fanta • Sprite",
    cta: "Order Now",
    ctaCls: "border-2 border-[#0f2a4f] bg-white text-[#0f2a4f] hover:bg-[#0f2a4f] hover:text-white",
    side: "right",
    crop: { x: 1505, y: 170, w: 480, h: 420, label: "Coca-Cola, Pepsi, Fanta and Sprite bottles with a cold drink bulk pack" },
  },
];

export function DrinksBanners({ className }: { className?: string }) {
  return (
    <section aria-label="Beer and cold drinks in bulk" className={cn("grid gap-4 md:grid-cols-2 md:gap-5", className)}>
      {PROMOS.map((p) => {
        const Icon = p.icon;
        const picture = (
          <ArtCrop
            {...p.crop}
            className={cn(
              "w-[38%] shrink-0 self-end sm:w-[36%] md:w-[36%] lg:w-[40%]",
              // Fade the cut edge into the card colour
              p.side === "left"
                ? "[mask-image:linear-gradient(to_right,black_85%,transparent)]"
                : "[mask-image:linear-gradient(to_left,black_85%,transparent)]",
            )}
          />
        );
        return (
          <div
            key={p.key}
            className="flex items-center overflow-hidden rounded-2xl md:rounded-3xl"
            style={{ backgroundColor: p.bg }}
          >
            {p.side === "left" && picture}
            <div className={cn("min-w-0 flex-1 py-4 sm:py-5 md:py-6", p.side === "left" ? "pl-7 pr-4 sm:pl-10 sm:pr-5 md:pl-7 md:pr-4 lg:pl-12 lg:pr-6" : "pl-4 pr-4 sm:pl-5 sm:pr-6 md:pl-6 md:pr-5 lg:pl-7 lg:pr-8")}>
              <div className="hidden items-center gap-3 sm:flex">
                <span className="grid size-11 place-items-center rounded-full bg-white text-primary shadow-sm md:size-12">
                  <Icon className="size-5 md:size-6" aria-hidden />
                </span>
                <span aria-hidden className="h-7 w-px bg-[#0f2a4f]/40" />
              </div>
              <h2 className="text-base font-extrabold leading-tight tracking-tight text-[#0f2a4f] sm:mt-3 sm:text-xl lg:text-2xl xl:text-[1.75rem]">
                {p.title}
              </h2>
              <p className="mt-1 hidden text-[10px] font-medium sm:block leading-snug text-[#0f2a4f]/85 sm:mt-2 sm:text-xs lg:text-sm">
                {p.brands}
              </p>
              <Link
                to="/shop"
                search={{ cat: "beverages" }}
                className={cn(
                  "mt-2.5 inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[11px] font-bold transition-colors sm:mt-4 sm:h-10 sm:px-5 sm:text-sm lg:h-11 lg:px-6",
                  p.ctaCls,
                )}
              >
                {p.cta} <ArrowRight className="size-3.5 sm:size-4" />
              </Link>
            </div>
            {p.side === "right" && picture}
          </div>
        );
      })}
    </section>
  );
}
