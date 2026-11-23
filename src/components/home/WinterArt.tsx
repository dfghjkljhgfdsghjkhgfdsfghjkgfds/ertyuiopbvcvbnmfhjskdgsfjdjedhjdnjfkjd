/**
 * WINTER THEME — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Drawn when Admin → Settings → Theme is "Winter Sale".
 *
 * Look: flat print-catalogue style — ink navy, cream paper, sale-tag red.
 * Real category photos from the catalogue instead of icons, no gradients,
 * glass or glow. Snow is a static dot pattern (one element, no animation
 * except a slow drift in the hero) so the page stays fast.
 *
 * Edit the sale copy in WINTER_SALE / WINTER_PICKS below.
 */

import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { imgUrl } from "@/lib/image-url";
import { useCatalog } from "@/providers/StoreProvider";
import type { StorefrontCategory } from "@/lib/storefront-data";

// ─── Sale content (edit here) ───────────────────────────────────────────────

export const WINTER_SALE = {
  /** Headline discount shown in the bar, hero and promo strip. */
  maxDiscount: 30,
  /** Countdown target (Nepal time). Countdown hides itself once passed. */
  endsAt: "2027-02-12T23:59:59+05:45",
};

/** Which catalogue categories the Winter deals row features, in order. */
const WINTER_PICKS = [
  { match: /inverter/i, query: "inverter", title: "Inverters", note: "Ready for power cuts" },
  { match: /batter/i, query: "battery", title: "Batteries", note: "Strong cold-morning starts" },
  {
    match: /lith|solar/i,
    query: "lithium",
    title: "Lithium & Solar",
    note: "Store the winter sun",
  },
  { match: /light|lamp|led/i, query: "light", title: "Lights", note: "For the early dark" },
];

const INK = "#13233f";
const RED = "#d7263d";

// ─── Snow + mountains ───────────────────────────────────────────────────────

/** Static dot pattern that reads as light snowfall. */
function snowPattern(color: string) {
  const dot = (x: number, y: number, r: number) =>
    `radial-gradient(circle at ${x}px ${y}px, ${color} ${r}px, transparent ${r + 0.7}px)`;
  return [
    dot(18, 26, 2),
    dot(92, 104, 1.4),
    dot(150, 38, 2.4),
    dot(58, 168, 1.6),
    dot(184, 150, 1.8),
    dot(124, 76, 1.2),
    dot(30, 118, 1),
    dot(172, 204, 1.4),
  ].join(",");
}

export function SnowLayer({
  color = "#bfdbfe",
  drift = false,
  className,
}: {
  color?: string;
  /** Slow downward drift (use sparingly — the hero only). */
  drift?: boolean;
  className?: string;
  /** Kept for compatibility; density is fixed. */
  count?: number;
  seed?: number;
}) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div
        className={cn(
          "absolute inset-x-0 -top-[220px] h-[calc(100%+220px)]",
          drift && "winter-snow",
        )}
        style={{ backgroundImage: snowPattern(color), backgroundSize: "220px 220px" }}
      />
    </div>
  );
}

/** Page-wide snowfall is intentionally off (performance). */
export function WinterSnowfall() {
  return null;
}

/** Flat Himalaya silhouette with snow caps. */
export function SnowPeaks({
  className,
  back = "#c9d6e6",
  front = "#e9eef4",
}: {
  className?: string;
  back?: string;
  front?: string;
}) {
  return (
    <svg viewBox="0 0 400 100" preserveAspectRatio="none" className={className} aria-hidden>
      <path
        d="M0 100 V62 L40 38 L70 54 L120 14 L165 52 L200 30 L240 58 L290 20 L340 56 L370 40 L400 52 V100 Z"
        fill={back}
      />
      <path
        d="M120 14 L104 30 L114 28 L122 36 L130 27 L138 32 Z M290 20 L274 36 L284 33 L292 40 L300 32 L308 36 Z M200 30 L190 40 L200 38 L210 42 Z"
        fill="#ffffff"
      />
      <path d="M0 100 V80 Q 80 66 160 78 T 320 74 T 400 76 V100 Z" fill={front} />
    </svg>
  );
}

// ─── Helpers ────────────────────────────────────────────────────────────────

type Pick = (typeof WINTER_PICKS)[number] & { category: StorefrontCategory | null };

function useWinterPicks(): Pick[] {
  const { categories } = useCatalog();
  return React.useMemo(() => {
    const used = new Set<string>();
    return WINTER_PICKS.map((p) => {
      const category =
        categories.find((c) => !used.has(c.id) && p.match.test(`${c.slug} ${c.label}`)) ?? null;
      if (category) used.add(category.id);
      return { ...p, category };
    });
  }, [categories]);
}

/** Link props for a pick: its category page, or a search when none matched. */
function pickLink(p: Pick) {
  const search = p.category ? { cat: p.category.slug } : { q: p.query };
  return { to: "/shop" as const, search: search as never };
}

function useCountdown(target: string) {
  const [now, setNow] = React.useState<number | null>(null);
  React.useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  if (now === null) return null;
  const diff = new Date(target).getTime() - now;
  if (!(diff > 0)) return null;
  const m = Math.floor(diff / 60_000);
  return { days: Math.floor(m / 1440), hours: Math.floor((m % 1440) / 60), mins: m % 60 };
}

/** Price-tag shaped "UP TO 30% OFF" label. */
function SaleTag({ className, size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  const s = {
    sm: "pl-4 pr-2.5 py-1 text-xs",
    md: "pl-5 pr-3 py-1.5 text-sm",
    lg: "pl-7 pr-4 py-2 text-base sm:text-lg",
  }[size];
  return (
    <span
      className={cn(
        "relative inline-flex items-center whitespace-nowrap font-black uppercase leading-none tracking-tight text-white",
        s,
        className,
      )}
      style={{
        background: RED,
        clipPath: "polygon(12px 0, 100% 0, 100% 100%, 12px 100%, 0 50%)",
      }}
    >
      <span
        aria-hidden
        className="absolute left-[9px] top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-white"
      />
      Up to {WINTER_SALE.maxDiscount}% off
    </span>
  );
}

// ─── Announcement bar ───────────────────────────────────────────────────────

export function WinterAnnouncementBar() {
  return (
    <Link
      to="/shop"
      className="group flex h-9 w-full items-center justify-center gap-3 px-3 text-white md:h-10"
      style={{ background: INK }}
      aria-label={`Winter sale — up to ${WINTER_SALE.maxDiscount}% off. Shop now`}
    >
      <span
        className="hidden text-[13px] font-bold sm:inline md:text-sm"
        style={{ fontFamily: "var(--font-devanagari)" }}
      >
        जाडोको महासेल
      </span>
      <span aria-hidden className="hidden h-3.5 w-px bg-white/30 sm:block" />
      <span className="truncate text-xs font-semibold tracking-wide md:text-sm">
        <span className="font-black uppercase">Winter Sale</span> — up to {WINTER_SALE.maxDiscount}%
        off inverters, batteries &amp; lights
      </span>
      <span className="hidden items-center gap-1 text-xs font-bold underline-offset-4 group-hover:underline md:inline-flex">
        Shop now <ArrowRight className="size-3.5" />
      </span>
    </Link>
  );
}

// ─── Hero slide ─────────────────────────────────────────────────────────────

export function WinterHeroSlide({
  isActive,
  idx,
  total,
}: {
  isActive: boolean;
  idx: number;
  total: number;
}) {
  const picks = useWinterPicks().filter((p) => p.category?.image);

  return (
    <div
      role="tabpanel"
      aria-roledescription="slide"
      aria-label={`${idx + 1} of ${total}: Winter sale`}
      aria-hidden={!isActive}
      className="relative flex h-full w-full shrink-0 overflow-hidden bg-[#f4f1ea]"
    >
      {/* ── Left: copy on cream paper ── */}
      <div className="relative z-10 flex w-full flex-col justify-center px-12 pb-6 sm:px-14 md:w-[56%] md:px-16 md:pb-0 lg:px-20">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#13233f]/60 sm:text-xs">
          Season sale · Limited stock
        </p>
        <h1
          className="mt-2 text-[2.1rem] font-extrabold leading-[1.05] text-[#13233f] sm:text-5xl lg:text-6xl"
          style={{ fontFamily: "var(--font-devanagari)" }}
        >
          जाडोको महासेल
        </h1>
        <p className="mt-1 text-lg font-black uppercase tracking-tight text-[#13233f] sm:text-2xl lg:text-3xl">
          Winter Sale
        </p>
        <div className="mt-3">
          <SaleTag size="lg" />
        </div>
        <p className="mt-3 hidden max-w-sm text-sm leading-relaxed text-[#13233f]/75 sm:block">
          Inverters, batteries and lights at this season&apos;s best prices. Be ready before the
          next power cut.
        </p>
        <div className="mt-4 flex items-center gap-5 md:mt-6">
          <Link
            to="/shop"
            tabIndex={isActive ? 0 : -1}
            className="inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 md:px-6 md:py-3"
            style={{ background: INK }}
          >
            Shop the sale <ArrowRight className="size-4" />
          </Link>
          <a
            href="#winter-offers"
            tabIndex={isActive ? 0 : -1}
            className="hidden text-sm font-bold text-[#13233f] underline underline-offset-4 hover:no-underline sm:inline"
          >
            See deals
          </a>
        </div>
      </div>

      {/* ── Right: navy panel with real product photos ── */}
      <div
        className="absolute inset-y-0 right-0 hidden w-[44%] md:block"
        style={{ background: INK }}
      >
        <SnowLayer drift color="rgba(255,255,255,0.55)" />
        <SnowPeaks
          className="absolute inset-x-0 bottom-0 h-[34%] w-full"
          back="#2c4166"
          front="#e9eef4"
        />
        <div className="absolute inset-0 flex items-center justify-center gap-3 px-6 pb-10 lg:gap-4">
          {picks.slice(0, 3).map((p, i) => (
            <Link
              key={p.title}
              {...pickLink(p)}
              tabIndex={isActive ? 0 : -1}
              className={cn(
                "group w-[30%] max-w-[150px] rounded-md bg-white p-2 shadow-[0_8px_0_rgba(0,0,0,0.18)] transition-transform hover:-translate-y-1",
                i === 1 && "-translate-y-4 hover:-translate-y-5",
              )}
            >
              <img
                src={imgUrl(p.category!.image, 300)}
                alt={p.category!.label}
                loading={idx === 0 ? "eager" : "lazy"}
                className="aspect-square w-full object-contain"
              />
              <span className="mt-1 block truncate text-center text-[11px] font-bold text-[#13233f]">
                {p.title}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* thin snow edge on mobile */}
      <SnowPeaks
        className="pointer-events-none absolute inset-x-0 bottom-0 h-10 w-full md:hidden"
        back="#dfe5ec"
        front="#e9eef4"
      />
    </div>
  );
}

// ─── Homepage "Winter deals" row ────────────────────────────────────────────

export function WinterOfferHighlights({ className }: { className?: string }) {
  const picks = useWinterPicks();
  const t = useCountdown(WINTER_SALE.endsAt);

  return (
    <section
      id="winter-offers"
      aria-labelledby="winter-offers-title"
      className={cn("scroll-mt-28 rounded-lg bg-[#f4f1ea] p-4 sm:p-6", className)}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b-2 border-[#13233f] pb-3">
        <h2
          id="winter-offers-title"
          className="text-xl font-black uppercase tracking-tight text-[#13233f] sm:text-2xl"
        >
          Winter deals
          <span
            className="ml-2 text-base font-bold normal-case text-[#13233f]/60 sm:text-lg"
            style={{ fontFamily: "var(--font-devanagari)" }}
          >
            जाडो अफर
          </span>
        </h2>
        <div className="flex items-center gap-3">
          {t && (
            <p className="text-sm text-[#13233f]/70">
              Ends in{" "}
              <span className="font-bold tabular-nums text-[#13233f]">
                {t.days}d {t.hours}h {t.mins}m
              </span>
            </p>
          )}
          <SaleTag size="sm" />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {picks.map((p) => (
          <Link
            key={p.title}
            {...pickLink(p)}
            className="group flex flex-col overflow-hidden rounded-md border border-[#13233f]/15 bg-white transition-colors hover:border-[#13233f]"
          >
            <div className="relative grid aspect-[4/3] place-items-center bg-[#e9eef4]">
              {p.category?.image ? (
                <img
                  src={imgUrl(p.category.image, 300)}
                  alt={p.category.label}
                  loading="lazy"
                  className="h-[80%] w-[80%] object-contain transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <span className="text-3xl font-black uppercase text-[#13233f]/20">
                  {p.title.slice(0, 2)}
                </span>
              )}
              <span
                className="absolute left-0 top-2 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white"
                style={{ background: RED }}
              >
                Winter price
              </span>
            </div>
            <div className="flex flex-1 items-end justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-[#13233f] sm:text-base">
                  {p.title}
                </p>
                <p className="truncate text-xs text-[#13233f]/60">{p.note}</p>
              </div>
              <ArrowRight className="size-4 shrink-0 text-[#13233f] transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

// ─── Promo strip (replaces the built-in Dashain image) ──────────────────────

export function WinterPromoBanner() {
  return (
    <div
      className="relative flex aspect-[1200/172] min-h-[84px] w-full items-center overflow-hidden"
      style={{ background: INK }}
    >
      <SnowLayer color="rgba(255,255,255,0.35)" />
      <SnowPeaks
        className="pointer-events-none absolute bottom-0 right-0 h-2/3 w-1/2"
        back="#2c4166"
        front="#3a5079"
      />
      <div className="relative flex w-full items-center justify-between gap-4 px-4 sm:px-8">
        <div className="flex items-center gap-4 sm:gap-6">
          <p className="text-2xl font-black uppercase leading-none tracking-tight text-white sm:text-4xl md:text-5xl">
            Winter
            <br className="sm:hidden" /> Sale
          </p>
          <span aria-hidden className="hidden h-10 w-px bg-white/25 sm:block" />
          <div className="leading-tight">
            <SaleTag size="md" />
            <p className="mt-1 hidden text-xs text-white/70 sm:block md:text-sm">
              Inverters · Batteries · Lithium · Lights
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-white px-3 py-2 text-xs font-bold text-[#13233f] sm:px-5 sm:text-sm">
          Shop now <ArrowRight className="size-4" />
        </span>
      </div>
    </div>
  );
}

// ─── Product badge ──────────────────────────────────────────────────────────

const BADGE_SIZES = {
  xs: "text-[8px] px-1 py-0.5",
  sm: "text-[10px] px-1.5 py-0.5",
  md: "text-xs px-2 py-1",
} as const;

export function WinterOfferBadge({
  size = "sm",
  className,
}: {
  size?: keyof typeof BADGE_SIZES | undefined;
  className?: string | undefined;
}) {
  return (
    <span
      aria-label="Winter sale"
      className={cn(
        "pointer-events-none inline-block font-black uppercase leading-none tracking-wide text-white",
        BADGE_SIZES[size],
        className,
      )}
      style={{ background: RED }}
    >
      Winter sale
    </span>
  );
}
