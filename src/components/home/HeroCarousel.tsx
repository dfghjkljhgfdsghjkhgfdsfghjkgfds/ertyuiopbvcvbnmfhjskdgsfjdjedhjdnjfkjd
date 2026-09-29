import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { heroBanners } from "@/config/banners";
import type { HeroBanner } from "@/config/banners";

/**
 * HERO CAROUSEL — LightMart Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Features:
 *  • Auto-advances every 5 s (pauses on hover / focus / keyboard)
 *  • Prev / Next arrow buttons (hidden when only 1 slide)
 *  • Dot pagination indicators
 *  • Smooth CSS transition (no layout shift — all slides stacked in a single
 *    container, transformed along the X axis)
 *  • Keyboard: ArrowLeft / ArrowRight to navigate
 *  • Respects prefers-reduced-motion (disables auto-advance + transition)
 *  • Responsive: square image on mobile, wide two-column on md+
 *  • All slide content (heading, subtext, CTA) driven by heroBanners config
 */

const AUTOPLAY_INTERVAL_MS = 5000;

export function HeroCarousel() {
  const slides = heroBanners;
  const count = slides.length;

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
    if (e.key === "ArrowLeft")  { e.preventDefault(); go(current - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); go(current + 1); }
  }

  function go(index: number) {
    setCurrent(((index % count) + count) % count);
  }

  const canNav = count > 1;

  return (
    <section
      aria-label="Featured promotions"
      aria-roledescription="carousel"
      className="relative w-full overflow-hidden rounded-2xl bg-card shadow-[var(--shadow-card)]"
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
          "flex",
          !reducedMotion && "transition-transform duration-500 ease-in-out",
        )}
        style={{ transform: `translateX(-${current * 100}%)` }}
        aria-live="polite"
      >
        {slides.map((slide, idx) => (
          <Slide
            key={slide.id}
            slide={slide}
            isActive={idx === current}
            idx={idx}
            total={count}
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
              "absolute left-3 top-1/2 z-10 -translate-y-1/2",
              "grid size-9 place-items-center rounded-full",
              "bg-card/80 text-foreground backdrop-blur-sm",
              "border border-border/50 shadow-[var(--shadow-sm)]",
              "hover:bg-card transition-all duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
          >
            <ChevronLeft className="size-4.5" />
          </button>
          <button
            type="button"
            onClick={() => go(current + 1)}
            aria-label="Next slide"
            className={cn(
              "absolute right-3 top-1/2 z-10 -translate-y-1/2",
              "grid size-9 place-items-center rounded-full",
              "bg-card/80 text-foreground backdrop-blur-sm",
              "border border-border/50 shadow-[var(--shadow-sm)]",
              "hover:bg-card transition-all duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
          >
            <ChevronRight className="size-4.5" />
          </button>
        </>
      )}

      {/* ── Dot indicators ─────────────────────────────────────────── */}
      {canNav && (
        <div
          role="tablist"
          aria-label="Slide indicators"
          className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5"
        >
          {slides.map((slide, idx) => (
            <button
              key={slide.id}
              role="tab"
              aria-selected={idx === current}
              aria-label={`Slide ${idx + 1}: ${slide.heading.replace("\n", " ")}`}
              onClick={() => go(idx)}
              className={cn(
                "rounded-full transition-all duration-300",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                idx === current
                  ? "w-5 h-2 bg-primary-foreground opacity-90"
                  : "size-2 bg-primary-foreground opacity-40 hover:opacity-60",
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
};

function Slide({ slide, isActive, idx, total }: SlideProps) {
  return (
    <div
      role="tabpanel"
      aria-roledescription="slide"
      aria-label={`${idx + 1} of ${total}: ${slide.heading.replace("\n", " ")}`}
      aria-hidden={!isActive}
      className={cn(
        "relative w-full shrink-0",
        // Two-column layout on md+: text left, image right
        "grid grid-cols-1 md:grid-cols-2",
        slide.bgColorClass,
      )}
    >
      {/* Content column */}
      <div
        className={cn(
          "relative z-10 flex flex-col justify-center",
          "px-6 py-8 md:px-10 md:py-12 lg:px-14 lg:py-16",
          slide.textColorClass,
        )}
      >
        {/* Eyebrow */}
        {slide.eyebrow && (
          <span
            className={cn(
              "mb-3 inline-flex self-start items-center rounded-full px-3 py-1",
              "text-xs font-bold uppercase tracking-widest",
              slide.accentClass ?? "bg-white/15",
            )}
          >
            {slide.eyebrow}
          </span>
        )}

        {/* Headline — supports \n line break */}
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight md:text-4xl lg:text-5xl">
          {slide.heading.split("\n").map((line, i) => (
            <React.Fragment key={i}>
              {i > 0 && <br />}
              {line}
            </React.Fragment>
          ))}
        </h1>

        {/* Subtext */}
        <p className="mt-3 max-w-sm text-sm leading-relaxed opacity-90 md:text-base">
          {slide.subtext}
        </p>

        {/* CTA buttons */}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to={slide.ctaHref}
            className={cn(
              "inline-flex items-center rounded-xl px-6 py-3",
              "text-sm font-bold",
              "bg-card text-foreground",
              "hover:bg-card/90 transition-colors shadow-[var(--shadow-sm)]",
            )}
          >
            {slide.ctaLabel}
          </Link>
          {slide.secondaryCta && (
            <Link
              to={slide.secondaryCta.href}
              className={cn(
                "inline-flex items-center rounded-xl border px-6 py-3",
                "text-sm font-semibold",
                "border-current opacity-80 hover:opacity-100 transition-opacity",
              )}
            >
              {slide.secondaryCta.label}
            </Link>
          )}
        </div>
      </div>

      {/* Image column */}
      <div className="relative overflow-hidden">
        <img
          src={slide.image}
          alt={slide.imageAlt}
          width={800}
          height={500}
          loading={idx === 0 ? "eager" : "lazy"}
          decoding="async"
          className={cn(
            "h-48 w-full object-cover md:h-full",
            "transition-transform duration-700",
          )}
        />
        {/* Gradient overlay on mobile to blend with content */}
        <div className={cn(
          "absolute inset-0 md:hidden",
          "bg-gradient-to-t from-black/30 to-transparent",
        )} />
      </div>
    </div>
  );
}
