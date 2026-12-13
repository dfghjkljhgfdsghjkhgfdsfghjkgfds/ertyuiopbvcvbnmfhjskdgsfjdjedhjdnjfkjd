import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { getStorefrontHeroBanners } from "@/lib/storefront-data";
import { heroImageBanners, type HeroBanner, type HeroImageBanner } from "@/config/banners";
import { imgUrl } from "@/lib/image-url";

/**
 * HERO — grocery storefront
 * ─────────────────────────────────────────────────────────────────────────────
 * Compact full-width image banner slider (≈4:1) with dots — the banner
 *    artwork carries its own text. Designed banners live in /public/banners
 *    (config: heroImageBanners); Admin → Hero Banners images are appended.
 */

const AUTOPLAY_MS = 5000;

export function HeroCarousel({ initialSlides }: { initialSlides?: HeroBanner[] | null }) {
  const { data: adminSlides = [] } = useQuery<HeroBanner[]>({
    queryKey: ["banners", "hero"],
    queryFn: () => getStorefrontHeroBanners() as Promise<HeroBanner[]>,
    staleTime: 120_000,
    ...(initialSlides ? { initialData: initialSlides } : {}),
  });

  const slides = React.useMemo<HeroImageBanner[]>(
    () => [
      ...heroImageBanners,
      ...adminSlides
        .filter((s) => !!s.image)
        .map((s) => ({ id: s.id, image: imgUrl(s.image, 1400), alt: s.imageAlt || s.heading, href: s.ctaHref || "/shop" })),
    ],
    [adminSlides],
  );

  return (
    <div className="space-y-3 md:space-y-4">
      <BannerSlider slides={slides} />
    </div>
  );
}

// ─── Image banner slider ─────────────────────────────────────────────────────

function BannerSlider({ slides }: { slides: HeroImageBanner[] }) {
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const touchX = React.useRef<number | null>(null);
  const count = slides.length;

  const go = React.useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  React.useEffect(() => {
    if (count < 2 || paused) return;
    const t = window.setTimeout(() => go(index + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [index, count, paused, go]);

  if (count === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Offers"
      className="group relative aspect-[1250/315] overflow-hidden rounded-xl bg-muted"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? 0) - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      <div
        className="flex h-full transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {slides.map((s, i) => (
          <SlideLink
            key={s.id}
            href={s.href}
            className="block h-full w-full shrink-0"
            tabIndex={i === index ? 0 : -1}
            aria-hidden={i !== index}
          >
            <img
              src={s.image}
              alt={s.alt}
              className="size-full object-cover"
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "auto"}
              draggable={false}
            />
          </SlideLink>
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Previous banner"
            className="absolute left-2 top-1/2 hidden size-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-foreground opacity-0 shadow transition-opacity hover:bg-white group-hover:opacity-100 md:grid"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Next banner"
            className="absolute right-2 top-1/2 hidden size-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-foreground opacity-0 shadow transition-opacity hover:bg-white group-hover:opacity-100 md:grid"
          >
            <ChevronRight className="size-5" />
          </button>
          <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1.5 md:bottom-3 md:gap-2">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Go to banner ${i + 1}`}
                aria-current={i === index}
                className={cn(
                  "size-1.5 rounded-full transition-colors md:size-2.5",
                  i === index ? "bg-[#e5007e]" : "bg-white/80 hover:bg-white",
                )}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function SlideLink({
  href,
  children,
  ...rest
}: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  // Plain anchor keeps query strings (e.g. /shop?cat=…) intact for both internal and external links.
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}
