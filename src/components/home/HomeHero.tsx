import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, ShoppingCart, Truck, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * HOME HERO — slider of the store's own banners (public/images/hero_session).
 *
 * The banner artwork was exported with a white border, slider arrows and dots
 * drawn into the picture. Each slide is cropped (`crop`, in 2000×667 artwork
 * units) to drop the border and the drawn arrows, and a real dot control is
 * placed over the drawn dots (`dots` = their centre). If the banners are
 * re-exported without border/arrows/dots, set crop to the full image.
 */

type Slide = {
  file: string;
  alt: string;
  to: string;
  search?: Record<string, string>;
  /** Visible area of the artwork: x0, y0, x1, y1 (2000×667 units) */
  crop: [number, number, number, number];
  /** Centre of the dots drawn into the artwork (2000×667 units) */
  dots: [number, number];
  /** Optional wider area to show on phones (zooms the artwork out); gaps are filled with `bg` */
  mobileCrop?: [number, number, number, number];
  /** Fill colour behind the artwork (matches the banner edge) */
  bg?: string;
};

const ART_W = 2000;
const ASPECT = 3.3; // width ÷ height of the hero box (sm and up; keep in sync with sm:aspect-[3.3])

const SLIDES: Slide[] = [
  {
    // Full-bleed artwork (no border, arrows or dots drawn in) — 2000×670 units
    file: "wholesale suppuy.png",
    alt: "Wholesale supply for your business — buy in bulk, better prices, reliable supply",
    to: "/shop",
    crop: [0, 0, 2000, 670],
    // Phones: show the full width (headline + handshake); navy strips fill above/below
    mobileCrop: [0, -141, 2000, 811],
    bg: "#0b2a55",
    dots: [1000, 630],
  },
  {
    file: "dairy-and-eggs.png",
    alt: "Dairy and eggs, delivered fresh daily",
    to: "/shop",
    search: { cat: "dairy-eggs" },
    crop: [120, 58, 1880, 596],
    dots: [1000, 572],
  },
  {
    file: "everythins for  busiines.png",
    alt: "Everything for your business — bulk ordering, wholesale prices, fast delivery",
    to: "/shop",
    crop: [115, 60, 1885, 597],
    dots: [1020, 555],
  },
  {
    file: "fresh fruits and vegetable.png",
    alt: "Fresh fruits and vegetables at wholesale prices",
    to: "/shop",
    search: { cat: "fruits-vegetables" },
    crop: [110, 68, 1890, 596],
    dots: [1000, 560],
  },
  {
    file: "pick up.png",
    alt: "Stock up your pantry in bulk — rice, oils and pasta",
    to: "/shop",
    search: { cat: "pantry-staples" },
    crop: [128, 72, 1878, 604],
    dots: [1002, 576],
  },
  {
    file: "groceries daily.png",
    alt: "Fresh groceries daily — fruits, vegetables and more at wholesale price",
    to: "/shop",
    search: { cat: "fruits-vegetables" },
    crop: [0, 30, 2000, 636],
    dots: [1006, 600],
  },
];

const src = (file: string) => `/images/hero_session/${encodeURIComponent(file)}`;

/** Phones get a taller box; the artwork is then cropped from the right so the
 *  headline and button on the left stay visible. */
const ASPECT_MOBILE = 2.1;

type Box = { w: number; l: number; t: number; dl: number; dt: number };

/**
 * Where the artwork (and its drawn dots) sit inside a hero box of aspect `a`,
 * in % of the box. Wide boxes fit the crop's width (centred vertically);
 * narrower boxes fit the crop's height and anchor it to the left.
 */
function layout(s: Slide, a: number, crop: Slide["crop"] = s.crop): Box {
  const [x0, y0, x1, y1] = crop;
  const cw = x1 - x0;
  const ch = y1 - y0;
  if (a >= cw / ch) {
    const cy = (y0 + y1) / 2;
    const v = (a / cw) * 100; // artwork unit → % of box height
    return {
      w: (ART_W / cw) * 100,
      l: (-x0 / cw) * 100,
      t: 50 - cy * v,
      dl: ((s.dots[0] - x0) / cw) * 100,
      dt: 50 + (s.dots[1] - cy) * v,
    };
  }
  const h = 100 / (a * ch); // artwork unit → % of box width
  return {
    w: ART_W * h,
    l: -x0 * h,
    t: (-y0 / ch) * 100,
    dl: (s.dots[0] - x0) * h,
    dt: ((s.dots[1] - y0) / ch) * 100,
  };
}

/** CSS variables for both breakpoints; classes below pick the right one. */
function vars(s: Slide): React.CSSProperties {
  const m = layout(s, ASPECT_MOBILE, s.mobileCrop);
  const d = layout(s, ASPECT);
  const out: Record<string, string> = {};
  for (const k of ["w", "l", "t", "dl", "dt"] as const) {
    out[`--${k}-m`] = `${m[k]}%`;
    out[`--${k}-d`] = `${d[k]}%`;
  }
  return out as React.CSSProperties;
}

const ART_CLS =
  "w-[var(--w-m)] left-[var(--l-m)] top-[var(--t-m)] sm:w-[var(--w-d)] sm:left-[var(--l-d)] sm:top-[var(--t-d)]";
const DOTS_CLS = "left-[var(--dl-m)] top-[var(--dt-m)] sm:left-[var(--dl-d)] sm:top-[var(--dt-d)]";

const AUTOPLAY_MS = 5000;

export function HomeHero({ className }: { className?: string }) {
  const [index, setIndex] = React.useState(0);
  const count = SLIDES.length;
  const go = React.useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  // Always auto-slides (also with the mouse over it). Any change of slide —
  // automatic, dot, arrow or swipe — restarts the timer because `index` changes.
  React.useEffect(() => {
    const t = window.setTimeout(() => go(index + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [index, go]);

  // Swipe on touch screens
  const touchX = React.useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchX.current;
    touchX.current = null;
    const end = e.changedTouches[0]?.clientX;
    if (start == null || end == null || Math.abs(end - start) < 40) return;
    go(end < start ? index + 1 : index - 1);
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured offers"
      className={cn("group/hero relative", className)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div
        className="relative aspect-[2.1] w-full overflow-hidden rounded-xl border border-border bg-card sm:aspect-[3.3] md:rounded-2xl"
      >
        <div className="relative h-full">
          {SLIDES.map((s, i) => (
            <Link
              key={s.file}
              to={s.to as "/"}
              search={s.search as never}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}: ${s.alt}`}
              aria-hidden={i !== index}
              tabIndex={i === index ? 0 : -1}
              style={s.bg ? { backgroundColor: s.bg } : undefined}
              className={cn(
                "absolute inset-0 block h-full w-full overflow-hidden transition-opacity duration-500 ease-out",
                i === index ? "z-10 opacity-100" : "pointer-events-none opacity-0",
              )}
            >
              <img
                src={src(s.file)}
                alt={s.alt}
                loading={i === 0 ? "eager" : "lazy"}
                fetchPriority={i === 0 ? "high" : "auto"}
                draggable={false}
                className={cn("absolute h-auto max-w-none select-none", ART_CLS)}
                style={vars(s)}
              />
              {/* Real dots, placed over the dots drawn into this banner */}
              <span
                className={cn("absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full bg-white px-2.5 py-1.5 shadow-sm md:gap-2 md:px-3.5 md:py-2", DOTS_CLS)}
                style={vars(s)}
                aria-hidden
              >
                {SLIDES.map((_, d) => (
                  <span
                    key={d}
                    className={cn(
                      "h-1.5 rounded-full transition-all md:h-2",
                      d === index ? "w-4 bg-primary md:w-5" : "w-1.5 bg-foreground/25 md:w-2",
                    )}
                  />
                ))}
              </span>
            </Link>
          ))}
        </div>

        {/* Clickable dot targets, laid over the visible dots of the active slide */}
        <div
          className={cn("absolute z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 px-2.5 py-1.5 md:gap-2 md:px-3.5 md:py-2", DOTS_CLS)}
          style={vars(SLIDES[index]!)}
        >
          {SLIDES.map((s, d) => (
            <button
              key={s.file}
              type="button"
              onClick={() => go(d)}
              aria-label={`Show slide ${d + 1}`}
              aria-current={d === index}
              className={cn(
                "h-1.5 rounded-full opacity-0 md:h-2",
                d === index ? "w-4 md:w-5" : "w-1.5 md:w-2",
              )}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => go(index - 1)}
          aria-label="Previous slide"
          className="absolute left-3 top-1/2 z-20 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-foreground shadow-md transition-opacity hover:bg-white md:grid md:opacity-0 md:group-hover/hero:opacity-100"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => go(index + 1)}
          aria-label="Next slide"
          className="absolute right-3 top-1/2 z-20 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-foreground shadow-md transition-opacity hover:bg-white md:grid md:opacity-0 md:group-hover/hero:opacity-100"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>
    </section>
  );
}

/** "Order in 3 simple steps" — for first-time business buyers. */
export function HowItWorks({ className }: { className?: string }) {
  const steps = [
    { icon: UserPlus, title: "Create an account", text: "Register your business for free." },
    { icon: ShoppingCart, title: "Shop wholesale", text: "Browse products and place your order." },
    { icon: Truck, title: "Receive & pay", text: "Get your delivery and pay on arrival." },
  ];
  return (
    <section
      aria-labelledby="how-it-works"
      className={cn("rounded-2xl border border-border bg-[#f6f2ec] px-4 py-8 sm:px-6 md:py-10", className)}
    >
      <h2 id="how-it-works" className="text-center text-2xl font-bold tracking-tight text-[#153153]">
        Order in 3 simple steps
      </h2>
      <ol className="mt-6 grid gap-4 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex items-center gap-4 rounded-xl bg-white p-4 md:block md:p-6">
            <div className="flex shrink-0 items-start justify-between md:w-full">
              <span className="grid size-12 place-items-center rounded-xl bg-[#fff1e6] text-primary md:size-14">
                <s.icon className="size-6 md:size-7" strokeWidth={1.75} />
              </span>
              <span className="hidden text-2xl font-bold tabular-nums text-primary md:block">{String(i + 1).padStart(2, "0")}</span>
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-[#153153] md:mt-5 md:text-lg">{s.title}</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground md:mt-2">{s.text}</p>
            </div>
            <span className="text-xl font-bold tabular-nums text-primary md:hidden">{String(i + 1).padStart(2, "0")}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
