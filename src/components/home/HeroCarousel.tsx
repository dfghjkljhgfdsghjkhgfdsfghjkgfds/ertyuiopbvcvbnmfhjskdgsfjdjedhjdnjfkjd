import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { accentStyle, isCssColor } from "@/lib/banner-colors";
import { getStorefrontHeroBanners } from "@/lib/storefront-data";
import type { HeroBanner } from "@/config/banners";
import { TiharArtScope, useSiteTheme } from "@/lib/theme";
import { useStoreConfig } from "@/providers/StoreProvider";
import { DashainHeroSlide } from "./DashainHeroSlide";
import { MarigoldStrand } from "./FestiveArt";
import { WinterHeroSlide } from "./WinterArt";
import defaultHeroImage from "@/assets/banner-lights.jpg";

/**
 * HERO CAROUSEL — Battery Mandu Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Features:
 *  • Slides come from the DB via getStorefrontHeroBanners (USE_DB=true)
 *    or fall back to the static config array (dev / USE_DB not set)
 *  • Auto-advances every 5 s (pauses on hover / focus / keyboard)
 *  • Prev / Next arrow buttons (hidden when only 1 slide)
 *  • Dot pagination indicators
 *  • Smooth CSS transition (no layout shift — all slides stacked in a single
 *    container, transformed along the X axis)
 *  • Keyboard: ArrowLeft / ArrowRight to navigate
 *  • Respects prefers-reduced-motion (disables auto-advance + transition)
 *  • Responsive: square image on mobile, wide two-column on md+
 *  • A hand-built Dashain / Tihar slide is prepended to the DB slides
 *    (Admin → Settings → Theme → "Built-in festival slide")
 */

const AUTOPLAY_INTERVAL_MS = 5000;

/** Shown only when no Hero Banner is active and the theme has no seasonal slide. */
const DEFAULT_HERO: HeroBanner[] = [
  {
    id: "default-hero",
    eyebrow: "Battery Mandu",
    heading: "Brighten Every\nHome",
    subtext:
      "LED lights, inverters, batteries and solar — genuine brands with delivery across Nepal.",
    ctaLabel: "Shop now",
    ctaHref: "/shop",
    secondaryCta: { label: "Inverters & Batteries", href: "/shop?cat=battery" },
    image: defaultHeroImage,
    imageAlt: "Modern pendant lights and smart LED bulbs",
    bgColorClass: "bg-primary",
    textColorClass: "text-primary-foreground",
    accentClass: "bg-primary-foreground/15",
  },
];

// Skeleton shown while banners are loading
function CarouselSkeleton() {
  return (
    <div className="relative w-full overflow-hidden rounded-2xl bg-muted animate-pulse aspect-[2/1] md:aspect-[3/1]" />
  );
}

export function HeroCarousel({ initialSlides }: { initialSlides?: HeroBanner[] | null }) {
  const theme = useSiteTheme();
  // Admin → Settings → Theme → "Built-in festival slide" (on unless switched off)
  const festiveSlideOn = useStoreConfig().display.festiveHeroSlide ?? true;
  const { data: slides = [], isLoading } = useQuery<HeroBanner[]>({
    queryKey: ["banners", "hero"],
    queryFn: () => getStorefrontHeroBanners() as Promise<HeroBanner[]>,
    staleTime: 120_000, // 2 min — matches live-data polling spec
    // Server-fetched banners from the homepage loader (same first render on both sides)
    ...(initialSlides ? { initialData: initialSlides } : {}),
  });

  if (isLoading) return <CarouselSkeleton />;
  // The built-in art slide belongs to its season only: the Dashain/Tihar slide
  // shows with the Tihar theme, the Winter Sale slide with the Winter theme.
  // Every other theme shows just the Hero Banners from the admin.
  const festive = festiveSlideOn && (theme === "tihar" || theme === "winter");
  // No active banners and no seasonal slide → a plain product-photo banner, so
  // the top of the homepage is never empty.
  const shown = slides.length > 0 || festive ? slides : DEFAULT_HERO;

  return <Carousel slides={shown} festive={festive} />;
}

function Carousel({ slides, festive }: { slides: HeroBanner[]; festive: boolean }) {
  const theme = useSiteTheme();
  const lead = festive ? 1 : 0;
  const count = slides.length + lead;

  const [current, setCurrent] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const trackRef = React.useRef<HTMLDivElement>(null);

  // Detect prefers-reduced-motion once on mount
  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Auto-advance
  React.useEffect(() => {
    if (paused || reducedMotion || count <= 1) return;
    const id = setInterval(() => {
      setCurrent((c) => (c + 1) % count);
    }, AUTOPLAY_INTERVAL_MS);
    return () => clearInterval(id);
  }, [paused, reducedMotion, count]);

  // Keyboard navigation when the carousel is focused
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(current - 1);
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(current + 1);
    }
  }

  function go(index: number) {
    setCurrent(((index % count) + count) % count);
  }

  const canNav = count > 1;

  return (
    <section
      aria-label="Featured promotions"
      aria-roledescription="carousel"
      className={cn(
        "relative w-full overflow-hidden bg-card h-[240px] sm:h-[300px] md:h-[360px] lg:h-[420px]",
        theme === "winter"
          ? "rounded-2xl shadow-[0_18px_40px_-18px_rgba(10,26,54,0.55)] ring-1 ring-sky-200/40"
          : theme === "tihar"
            ? "rounded-2xl shadow-[0_10px_30px_-10px_rgba(122,15,18,0.45)] ring-1 ring-[#ffb703]/40"
            : "rounded-3xl shadow-[0_24px_50px_-28px_rgba(15,23,42,0.55)] ring-1 ring-black/5",
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* ── Slide track ────────────────────────────────────────────── */}
      <div
        ref={trackRef}
        className={cn(
          "flex h-full",
          !reducedMotion && "transition-transform duration-500 ease-in-out",
        )}
        style={{ transform: `translateX(-${current * 100}%)` }}
        aria-live="polite"
      >
        {festive && theme === "winter" && (
          <WinterHeroSlide isActive={current === 0} idx={0} total={count} />
        )}
        {festive && theme !== "winter" && (
          <TiharArtScope>
            <DashainHeroSlide isActive={current === 0} idx={0} total={count} />
          </TiharArtScope>
        )}
        {slides.map((slide, i) => (
          <Slide
            key={slide.id}
            slide={slide}
            isActive={i + lead === current}
            idx={i + lead}
            total={count}
            festive={festive && theme === "tihar"}
          />
        ))}
      </div>

      {/* ── Prev / Next buttons ─────────────────────────────────────── */}
      {canNav && (
        <>
          <button
            type="button"
            onClick={() => go(current - 1)}
            aria-label="Previous slide"
            className={cn(
              "absolute left-2 md:left-3 top-1/2 z-10 -translate-y-1/2",
              "grid size-10 md:size-9 place-items-center rounded-full",
              "bg-card/90 text-foreground backdrop-blur-sm",
              "border border-border/50 shadow-[var(--shadow-md)]",
              "hover:bg-card active:scale-95 transition-all duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
          >
            <ChevronLeft className="size-5 md:size-4.5" />
          </button>
          <button
            type="button"
            onClick={() => go(current + 1)}
            aria-label="Next slide"
            className={cn(
              "absolute right-2 md:right-3 top-1/2 z-10 -translate-y-1/2",
              "grid size-10 md:size-9 place-items-center rounded-full",
              "bg-card/90 text-foreground backdrop-blur-sm",
              "border border-border/50 shadow-[var(--shadow-md)]",
              "hover:bg-card active:scale-95 transition-all duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
          >
            <ChevronRight className="size-5 md:size-4.5" />
          </button>
        </>
      )}

      {/* ── Dot indicators ─────────────────────────────────────────── */}
      {canNav && (
        <div
          role="tablist"
          aria-label="Slide indicators"
          className="absolute bottom-4 md:bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-2 md:gap-1.5"
        >
          {Array.from({ length: count }, (_, idx) => (
            <button
              key={idx}
              role="tab"
              aria-selected={idx === current}
              aria-label={`Slide ${idx + 1}: ${
                idx < lead
                  ? "Dashain festival offer"
                  : (slides[idx - lead]?.heading ?? "").replace("\n", " ")
              }`}
              onClick={() => go(idx)}
              className={cn(
                "rounded-full transition-all duration-300",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                idx === current
                  ? "w-6 h-2.5 md:w-5 md:h-2 bg-white opacity-95"
                  : "size-2.5 md:size-2 bg-white opacity-50 hover:opacity-60 active:opacity-70",
              )}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// ─── Single Slide ─────────────────────────────────────────────────────────────

type SlideProps = {
  slide: HeroBanner;
  isActive: boolean;
  idx: number;
  total: number;
  festive?: boolean;
};

function Slide({ slide, isActive, idx, total, festive: festiveSeason }: SlideProps) {
  // Colours picked in the admin always win; the festive look only replaces
  // banners still on the default theme colour.
  const customBg = isCssColor(slide.bgColorClass);
  const customText = isCssColor(slide.textColorClass);
  const festive = festiveSeason && !customBg;
  const lines = slide.heading.split("\n");
  // Highlight the last headline line on theme-coloured banners ("Brighten Every / Home")
  const highlightLast = lines.length > 1 && !customText;
  return (
    <div
      role="tabpanel"
      aria-roledescription="slide"
      aria-label={`${idx + 1} of ${total}: ${slide.heading.replace("\n", " ")}`}
      aria-hidden={!isActive}
      style={customBg ? { background: slide.bgColorClass } : undefined}
      className={cn(
        "relative h-full w-full shrink-0 overflow-hidden",
        // Two columns on md+: text left, curved photo right (photo overlaps a little)
        "grid grid-cols-1 md:grid-cols-[1.05fr_1fr]",
        festive
          ? "bg-[radial-gradient(ellipse_at_25%_40%,#c81e1e_0%,#9b111a_50%,#5e070c_100%)]"
          : !customBg && slide.bgColorClass,
      )}
    >
      {/* Soft light + depth (decorative) */}
      {!festive && (
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
          <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.10)_0%,transparent_45%,rgba(0,0,0,0.18)_100%)]" />
          <div className="absolute -left-24 -top-28 size-80 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -bottom-32 left-1/3 size-72 rounded-full bg-black/10 blur-3xl" />
          <svg
            className="absolute left-6 top-6 h-24 w-40 text-white/15 lg:left-10"
            viewBox="0 0 160 96"
            fill="currentColor"
          >
            {Array.from({ length: 6 * 10 }, (_, k) => (
              <circle key={k} cx={(k % 10) * 16 + 4} cy={Math.floor(k / 10) * 16 + 4} r="1.6" />
            ))}
          </svg>
        </div>
      )}

      {/* Festive marigold strands framing the slide */}
      {festive && (
        <>
          <MarigoldStrand
            className="pointer-events-none absolute left-0 top-0 z-20 h-[80%] w-4 md:w-5"
            count={14}
          />
          <MarigoldStrand
            className="pointer-events-none absolute right-0 top-0 z-20 h-[65%] w-4 md:w-5"
            count={11}
          />
        </>
      )}

      {/* Content column */}
      <div
        className={cn(
          "relative z-10 hidden md:flex md:flex-col md:justify-center",
          "py-8 pl-10 pr-10 lg:py-8 lg:pl-14 lg:pr-12 xl:pl-16",
          customText ? undefined : festive ? "text-white" : slide.textColorClass,
        )}
        style={customText ? { color: slide.textColorClass } : undefined}
      >
        {/* Eyebrow */}
        {slide.eyebrow && (
          <span
            className={cn(
              "mb-3 inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1",
              "text-[11px] font-bold uppercase tracking-[0.18em] ring-1 ring-inset ring-white/20 backdrop-blur-sm",
              customText
                ? undefined
                : festive
                  ? "bg-[#ffc94d] text-[#7a0f12]"
                  : (slide.accentClass ?? "bg-white/15"),
            )}
            style={customText ? accentStyle(slide.textColorClass) : undefined}
          >
            <Sparkles aria-hidden className="size-3" />
            {slide.eyebrow}
          </span>
        )}

        {/* Headline — supports \n line break */}
        <h2 className="text-3xl font-extrabold leading-[1.08] tracking-tight lg:text-[2.75rem] xl:text-[3.25rem]">
          {lines.map((line, i) => (
            <React.Fragment key={i}>
              {i > 0 && <br />}
              {highlightLast && i === lines.length - 1 ? (
                <span className="relative inline-block">
                  <span className="relative z-10">{line}</span>
                  {/* Curved underline swoosh */}
                  <svg
                    aria-hidden
                    viewBox="0 0 200 16"
                    preserveAspectRatio="none"
                    className="absolute -bottom-1.5 left-0 z-0 h-3 w-full text-amber-300/90 lg:-bottom-2 lg:h-4"
                  >
                    <path
                      d="M3 12 C 50 2, 150 2, 197 9"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              ) : (
                line
              )}
            </React.Fragment>
          ))}
        </h2>

        {/* Subtext */}
        <p className="mt-4 max-w-sm text-sm leading-relaxed opacity-90 lg:text-base">
          {slide.subtext}
        </p>

        {/* CTA buttons */}
        <div className="mt-5 flex flex-wrap items-center gap-3 lg:mt-6">
          <Link
            to={slide.ctaHref}
            tabIndex={isActive ? 0 : -1}
            className={cn(
              "group/cta inline-flex items-center gap-2 rounded-full bg-white px-6 py-3",
              "text-sm font-bold text-neutral-900 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.5)]",
              "transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-10px_rgba(0,0,0,0.55)] active:scale-95",
            )}
          >
            {slide.ctaLabel}
            <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
          </Link>
          {slide.secondaryCta && (
            <Link
              to={slide.secondaryCta.href}
              tabIndex={isActive ? 0 : -1}
              className={cn(
                "inline-flex items-center rounded-full px-5 py-3 text-sm font-semibold",
                "bg-white/10 ring-1 ring-inset ring-current/40 backdrop-blur-sm",
                "transition-colors hover:bg-white/20",
              )}
            >
              {slide.secondaryCta.label}
            </Link>
          )}
        </div>

        {/* Trust chips */}
        {!festive && (
          <ul className="mt-5 hidden flex-wrap gap-x-5 gap-y-2 text-xs font-medium opacity-85 lg:flex">
            <li className="inline-flex items-center gap-1.5">
              <ShieldCheck aria-hidden className="size-4" /> Genuine brands
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Truck aria-hidden className="size-4" /> Delivery across Nepal
            </li>
          </ul>
        )}
      </div>

      {/* Image column — curved left edge on md+. Tapping the picture opens the
          slide's link (phones show only the image). */}
      <div className="relative md:-ml-6 xl:-ml-14">
        {/* Glowing curve line just outside the photo's edge */}
        {!festive && (
          <div
            aria-hidden
            className="absolute inset-0 hidden md:block"
            style={{
              clipPath: "ellipse(100% 72% at 100% 50%)",
              background: "linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0.15))",
              transform: "translateX(-10px)",
            }}
          />
        )}
        <SlideLink
          href={slide.ctaHref}
          label={slide.ctaLabel || slide.heading.replace("\n", " ")}
          tabIndex={isActive ? 0 : -1}
          className="hero-curve relative block h-full overflow-hidden"
        >
          <img
            src={imgUrl(slide.image, 1400)}
            alt={slide.imageAlt}
            width={800}
            height={500}
            loading={idx === 0 ? "eager" : "lazy"}
            decoding="async"
            className={cn(
              "h-full w-full object-cover transition-transform duration-[1200ms] ease-out",
              isActive && "md:scale-[1.03]",
            )}
          />
          {/* Gentle shade toward the curve so the edge reads softly */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 hidden w-1/4 bg-gradient-to-r from-black/25 to-transparent md:block"
          />
        </SlideLink>
      </div>
    </div>
  );
}

/** In-app link for "/shop?cat=x" style hrefs, new tab for https://…, plain box when empty. */
function SlideLink({
  href,
  label,
  className,
  tabIndex,
  children,
}: {
  href: string | null | undefined;
  label: string;
  className?: string;
  tabIndex?: number;
  children: React.ReactNode;
}) {
  const target = (href ?? "").trim();
  if (!target) return <div className={className}>{children}</div>;
  if (target.startsWith("/") && !target.startsWith("//")) {
    const u = new URL(target, "http://local");
    return (
      <Link
        to={u.pathname as "/"}
        search={Object.fromEntries(u.searchParams) as never}
        aria-label={label}
        tabIndex={tabIndex}
        className={className}
      >
        {children}
      </Link>
    );
  }
  return (
    <a
      href={target}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      tabIndex={tabIndex}
      className={className}
    >
      {children}
    </a>
  );
}
