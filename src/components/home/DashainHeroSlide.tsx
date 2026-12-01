/**
 * DASHAIN HERO SLIDE — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Hand-built festive slide shown first in the hero carousel during the
 * Dashain / Tihar season. Pure CSS + inline SVG — only the right-hand photo is
 * a raster asset (reuses the existing lighting banner).
 */

import { Link } from "@tanstack/react-router";
import { ChevronRight, Gift, ShieldCheck, Truck } from "lucide-react";
import bannerLights from "@/assets/banner-lights.jpg";
import { cn } from "@/lib/utils";
import { Diya, Kite, MarigoldStrand, StringLights, TempleSkyline } from "./FestiveArt";

const OFFER_POINTS = [
  { icon: Truck, title: "Fast Delivery", sub: "All Over Nepal" },
  { icon: ShieldCheck, title: "Genuine Products", sub: "& Warranty" },
  { icon: Gift, title: "Special Festival", sub: "Discount" },
];

export function DashainHeroSlide({
  isActive,
  idx,
  total,
}: {
  isActive: boolean;
  idx: number;
  total: number;
}) {
  return (
    <div
      role="tabpanel"
      aria-roledescription="slide"
      aria-label={`${idx + 1} of ${total}: Dashain & Tihar festival offer`}
      aria-hidden={!isActive}
      className="relative h-full w-full shrink-0 overflow-hidden bg-[#8b0f14]"
    >
      {/* ── Background: maroon sky (left) blending into warm photo (right) ── */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_40%,#d42a1f_0%,#a3121a_45%,#5e070c_100%)]" />
      <div className="absolute inset-y-0 right-0 w-full md:w-[58%]">
        <img
          src={bannerLights}
          alt="Festive pendant lights glowing over a home decorated with diyas"
          width={800}
          height={500}
          loading={idx === 0 ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover saturate-[1.15]"
        />
        {/* warm tint + fade into maroon on the left */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#8b0f14] via-[#8b0f14]/75 to-[#8b0f14]/10 md:via-[#8b0f14]/10 md:via-25% md:to-transparent" />
        <div className="absolute inset-0 bg-[#ff8a00]/10 mix-blend-overlay" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#3b0606]/80 to-transparent" />
      </div>

      {/* Temple skyline + Himalayas behind the copy */}
      <TempleSkyline className="pointer-events-none absolute bottom-0 left-0 h-[60%] w-full md:w-[46%]" />

      {/* Fairy lights along the top of the photo */}
      <StringLights className="pointer-events-none absolute right-0 top-0 h-8 w-full md:w-[58%]" />

      {/* Kites in the sky */}
      <Kite
        className="pointer-events-none absolute left-[38%] top-[10%] h-14 w-8 md:h-16 md:w-9"
        colors={["#2dd4bf", "#fde047"]}
      />
      <Kite
        className="pointer-events-none absolute left-[46%] top-[30%] hidden h-10 w-6 md:block"
        colors={["#f472b6", "#60a5fa"]}
        delay={1.2}
      />
      <Kite
        className="pointer-events-none absolute left-[30%] top-[4%] hidden h-9 w-5 lg:block"
        colors={["#fb923c", "#a3e635"]}
        delay={0.6}
      />

      {/* Marigold garlands hanging on the far left + at the seam */}
      <div className="pointer-events-none absolute left-0 top-0 flex h-full gap-0.5">
        <MarigoldStrand className="h-[85%] w-4 md:w-6" count={14} />
        <MarigoldStrand className="hidden h-[60%] w-4 md:block md:w-5" count={10} />
      </div>
      <div className="pointer-events-none absolute left-[42%] top-0 hidden h-full gap-0.5 md:flex">
        <MarigoldStrand className="h-full w-5" count={20} />
        <MarigoldStrand className="h-[80%] w-4" count={16} />
      </div>

      {/* Diyas along the bottom */}
      <div className="pointer-events-none absolute bottom-1 left-2 flex gap-1 md:left-4">
        <Diya className="h-8 w-10 md:h-10 md:w-12" />
        <Diya className="hidden h-7 w-9 sm:block md:h-9 md:w-11" delay={0.4} />
      </div>
      <div className="pointer-events-none absolute bottom-1 right-[30%] hidden gap-2 md:flex">
        <Diya className="h-8 w-10" delay={0.2} />
        <Diya className="h-7 w-9" delay={0.7} />
        <Diya className="h-8 w-10" delay={0.5} />
      </div>

      {/* ── Copy ─────────────────────────────────────────────────────────── */}
      <div className="relative z-10 flex h-full max-w-[62%] flex-col justify-center pl-10 pr-2 sm:pl-14 md:max-w-[50%] md:pl-20 lg:pl-24">
        <span className="mb-1 hidden items-center gap-1.5 text-xs sm:inline-flex font-bold text-white/95 md:text-sm">
          <span aria-hidden>💡</span> Battery Mandu
        </span>
        <p
          className="text-festive-gold text-base leading-tight sm:text-xl md:text-2xl lg:text-[1.9rem]"
          style={{ fontFamily: "var(--font-festive)" }}
        >
          विजयादशमी तथा शुभ दिपावलीको
        </p>
        <h2
          className="text-festive-gold -mt-0.5 text-[1.7rem] leading-[1.15] sm:text-4xl md:text-5xl lg:text-6xl"
          style={{ fontFamily: "var(--font-festive)" }}
        >
          हार्दिक शुभकामना
        </h2>
        <div
          className="my-1.5 hidden items-center gap-2 text-[#ffd166] sm:flex md:my-2"
          aria-hidden
        >
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#ffd166] md:w-16" />
          <span className="text-xs">❖</span>
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#ffd166] md:w-16" />
        </div>
        <p className="mt-1 text-base font-extrabold leading-tight text-white sm:mt-0 sm:text-lg md:text-2xl lg:text-[1.7rem]">
          Brighten Your Home
          <br />
          with <span className="text-[#ffc94d]">Festive Lights</span>
        </p>
        <p className="mt-1.5 hidden max-w-sm text-xs leading-relaxed text-white/85 sm:block md:mt-2 md:text-sm">
          Explore our special Dashain &amp; Tihar collection of lighting &amp; electrical products.
        </p>
        <div className="mb-5 mt-3 flex flex-wrap gap-2 md:mb-0 md:mt-5 md:gap-3">
          <Link
            to="/shop"
            className={cn(
              "inline-flex items-center gap-1 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#7a0f12] shadow-lg",
              "transition-all hover:bg-[#fff4d6] active:scale-95 md:px-5 md:py-3 md:text-sm",
            )}
          >
            Shop Festival Deals <ChevronRight className="size-4" />
          </Link>
          <Link
            to="/shop"
            className={cn(
              "hidden items-center rounded-lg border border-white/80 px-5 py-3 text-sm font-semibold text-white sm:inline-flex",
              "transition-colors hover:bg-white/10 active:scale-95",
            )}
          >
            View Catalogue
          </Link>
        </div>
      </div>

      {/* ── "Festival OFFER" badge + points (right) ─────────────────────── */}
      <div className="absolute right-12 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-end lg:right-16 md:flex">
        <div className="relative -rotate-6 rounded-xl bg-gradient-to-br from-[#fff3c4] via-[#ffd66b] to-[#f59e0b] px-5 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.35)] lg:px-6 lg:py-3">
          <div className="festive-shine absolute inset-0 rounded-xl" aria-hidden />
          <p
            className="relative text-2xl italic leading-none text-[#b3141b] lg:text-3xl"
            style={{ fontFamily: "var(--font-festive)" }}
          >
            Festival
          </p>
          <p className="relative text-4xl font-black leading-none tracking-tight text-[#b3141b] lg:text-5xl">
            OFFER
          </p>
        </div>
        <ul className="mt-5 hidden space-y-3 lg:block">
          {OFFER_POINTS.map(({ icon: Icon, title, sub }) => (
            <li
              key={title}
              className="flex items-center gap-3 rounded-lg bg-black/35 px-3 py-1.5 backdrop-blur-sm"
            >
              <Icon className="size-6 shrink-0 text-[#ffc94d]" />
              <span className="text-xs font-semibold leading-tight text-white">
                {title}
                <br />
                <span className="font-normal text-white/80">{sub}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
