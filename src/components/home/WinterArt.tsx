/**
 * WINTER THEME — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Drawn when Admin → Settings → Theme is "Winter Sale".
 *
 * Look: "Himalayan winter night" — deep midnight blue fading to glacier ice,
 * soft aurora glows, frosted-glass cards, warm gold accents and a rose sale
 * tag. Everything is CSS / inline SVG (no images besides the real category
 * photos) and the only animation is a slow snow drift + gentle float, both
 * switched off for prefers-reduced-motion.
 *
 * Edit the sale copy in WINTER_SALE / WINTER_PICKS below.
 */

import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Snowflake, Clock, Zap, ShieldCheck, Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { imgUrl } from "@/lib/image-url";
import { useCatalog } from "@/providers/StoreProvider";
import type { StorefrontCategory } from "@/lib/storefront-data";

// ─── Sale content (edit here) ───────────────────────────────────────────────

export const WINTER_SALE = {
  /** Headline discount shown in the bar, hero and promo strip. */
  maxDiscount: 20,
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

// Palette
const NIGHT = "#0a1a36";
const ROSE = "#e11d48";
const GOLD = "#fbbf24";

/** Midnight → glacier gradient with aurora glows, shared by hero / bar / strip. */
const NIGHT_SKY = [
  "radial-gradient(ellipse 60% 70% at 85% 10%, rgba(56,189,248,0.35), transparent 60%)",
  "radial-gradient(ellipse 50% 60% at 15% 0%, rgba(129,140,248,0.30), transparent 60%)",
  "radial-gradient(ellipse 45% 55% at 55% 100%, rgba(45,212,191,0.18), transparent 70%)",
  "linear-gradient(135deg, #071329 0%, #0c2147 40%, #143a73 75%, #1e5a9e 100%)",
].join(",");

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

/** Layered Himalaya silhouette with snow caps. */
export function SnowPeaks({
  className,
  back = "#2f5a92",
  front = "#e8f1fb",
}: {
  className?: string;
  back?: string;
  front?: string;
}) {
  return (
    <svg viewBox="0 0 400 100" preserveAspectRatio="none" className={className} aria-hidden>
      <path
        d="M0 100 V58 L40 34 L70 50 L120 10 L165 48 L200 26 L240 54 L290 16 L340 52 L370 36 L400 48 V100 Z"
        fill={back}
        opacity="0.85"
      />
      <path
        d="M120 10 L104 26 L114 24 L122 32 L130 23 L138 28 Z M290 16 L274 32 L284 29 L292 36 L300 28 L308 32 Z M200 26 L190 36 L200 34 L210 38 Z M40 34 L32 40 L40 39 L48 42 Z"
        fill="#ffffff"
        opacity="0.95"
      />
      <path d="M0 100 V78 Q 80 62 160 76 T 320 70 T 400 74 V100 Z" fill={front} />
    </svg>
  );
}

/** Six-armed snowflake ornament. */
function Flake({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <Snowflake aria-hidden strokeWidth={1.5} className={className} style={style} />;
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

/** Rose pill: "UP TO {maxDiscount}% OFF". */
function SaleTag({ className, size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  const s = {
    sm: "px-2.5 py-1 text-[11px]",
    md: "px-3 py-1.5 text-xs sm:text-sm",
    lg: "px-4 py-2 text-sm sm:text-base",
  }[size];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-extrabold uppercase leading-none tracking-wide text-white shadow-[0_6px_16px_-6px_rgba(225,29,72,0.7)]",
        s,
        className,
      )}
      style={{ background: `linear-gradient(135deg, #f43f5e, ${ROSE})` }}
    >
      <Zap aria-hidden className="size-[1.1em] fill-current" />
      Up to {WINTER_SALE.maxDiscount}% off
    </span>
  );
}

/** Small frosted countdown chips. */
function Countdown({ dark = true, className }: { dark?: boolean; className?: string }) {
  const t = useCountdown(WINTER_SALE.endsAt);
  if (!t) return null;
  const cell = (v: number, l: string) => (
    <span
      className={cn(
        "flex min-w-[2.6rem] flex-col items-center rounded-lg px-1.5 py-1 leading-none",
        dark
          ? "border border-white/15 bg-white/10 text-white backdrop-blur-sm"
          : "bg-[#0a1a36] text-white",
      )}
    >
      <span className="text-sm font-extrabold tabular-nums sm:text-base">
        {String(v).padStart(2, "0")}
      </span>
      <span
        className={cn(
          "mt-0.5 text-[9px] font-semibold uppercase tracking-wider",
          dark ? "text-sky-100/70" : "text-white/60",
        )}
      >
        {l}
      </span>
    </span>
  );
  return (
    <div className={cn("flex items-center gap-1.5", className)} aria-label="Sale ends in">
      <Clock
        aria-hidden
        className={cn("mr-0.5 size-4", dark ? "text-sky-200" : "text-[#0a1a36]/60")}
      />
      {cell(t.days, "days")}
      {cell(t.hours, "hrs")}
      {cell(t.mins, "min")}
    </div>
  );
}

// ─── Announcement bar ───────────────────────────────────────────────────────

export function WinterAnnouncementBar() {
  return (
    <Link
      to="/shop"
      className="group relative flex h-9 w-full items-center justify-center gap-3 overflow-hidden px-3 text-white md:h-10"
      style={{ background: NIGHT_SKY }}
      aria-label={`Winter sale — up to ${WINTER_SALE.maxDiscount}% off. Shop now`}
    >
      <SnowLayer color="rgba(255,255,255,0.35)" />
      <Flake className="relative hidden size-4 text-sky-200 sm:block" />
      <span
        className="relative hidden text-[13px] font-bold sm:inline md:text-sm"
        style={{ fontFamily: "var(--font-devanagari)" }}
      >
        जाडोको महासेल
      </span>
      <span aria-hidden className="relative hidden h-3.5 w-px bg-white/30 sm:block" />
      <span className="relative truncate text-xs font-medium tracking-wide md:text-sm">
        <span className="font-extrabold uppercase">Winter Sale</span> — up to{" "}
        <span className="font-extrabold" style={{ color: GOLD }}>
          {WINTER_SALE.maxDiscount}% off
        </span>{" "}
        inverters, batteries &amp; lights
      </span>
      <span className="relative hidden items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold ring-1 ring-white/20 transition-colors group-hover:bg-white group-hover:text-[#0a1a36] md:inline-flex">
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
      className="relative flex h-full w-full shrink-0 overflow-hidden text-white"
      style={{ background: NIGHT_SKY }}
    >
      {/* sky decor */}
      <SnowLayer drift color="rgba(255,255,255,0.6)" />
      <Flake className="absolute left-[46%] top-6 hidden size-6 text-sky-200/40 md:block" />
      <Flake className="absolute right-6 top-5 size-5 text-white/30" />
      <Flake className="absolute left-[38%] bottom-16 hidden size-4 text-sky-100/30 lg:block" />
      <SnowPeaks
        className="pointer-events-none absolute bottom-0 right-0 h-[22%] w-full md:h-[28%] md:w-[55%]"
        back="#2b5a95"
        front="rgba(232,241,251,0.16)"
      />

      {/* ── Left: copy ── */}
      <div className="relative z-10 flex w-full flex-col justify-center px-6 pb-8 sm:px-10 md:w-[55%] md:px-14 md:pb-6 lg:px-16">
        <p className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-sky-100 backdrop-blur-sm sm:text-[11px]">
          <Flake className="size-3" />
          Season sale · Limited stock
        </p>

        <h2
          className="mt-2 text-[1.9rem] font-extrabold leading-[1.1] text-white drop-shadow-[0_4px_18px_rgba(56,189,248,0.35)] sm:mt-3 sm:text-[2.6rem] lg:text-[3.25rem]"
          style={{ fontFamily: "var(--font-devanagari)" }}
        >
          जाडोको महासेल
        </h2>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2 sm:mt-2">
          <p className="winter-frost-text text-xl font-black uppercase tracking-tight sm:text-3xl">
            Winter Sale
          </p>
          <div className="flex items-baseline gap-1 rounded-xl border border-amber-200/30 bg-amber-300/10 px-3 py-1 backdrop-blur-sm">
            <span className="text-[10px] font-bold uppercase leading-none text-amber-100/80 sm:text-xs">
              Up to
            </span>
            <span
              className="text-2xl font-black leading-none sm:text-3xl"
              style={{ color: GOLD }}
            >
              {WINTER_SALE.maxDiscount}%
            </span>
            <span className="text-xs font-extrabold uppercase leading-none text-amber-100 sm:text-sm">
              off
            </span>
          </div>
        </div>

        <p className="mt-3 hidden max-w-md text-sm leading-relaxed text-sky-100/80 sm:block">
          Inverters, batteries &amp; lights at the season&apos;s best prices — be ready before the
          next power cut.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3 md:mt-5">
          <Link
            to="/shop"
            tabIndex={isActive ? 0 : -1}
            className="group inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#0a1a36] shadow-[0_10px_30px_-10px_rgba(125,211,252,0.8)] transition hover:bg-sky-50 md:px-6 md:py-3"
          >
            Shop the sale
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <a
            href="#winter-offers"
            tabIndex={isActive ? 0 : -1}
            className="hidden rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/10 sm:inline-flex md:py-3"
          >
            See deals
          </a>
        </div>
      </div>

      {/* ── Right: frosted product cards ── */}
      <div className="absolute inset-y-0 right-0 hidden w-[45%] md:block">
        <div className="absolute right-4 top-4 z-10 hidden items-center gap-2 lg:flex">
          <span className="text-[10px] font-bold uppercase tracking-widest text-sky-100/70">
            Ends in
          </span>
          <Countdown />
        </div>
        {/* glow behind cards */}
        <div
          aria-hidden
          className="absolute left-1/2 top-1/2 h-[70%] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background: "radial-gradient(closest-side, rgba(125,211,252,0.35), transparent)",
          }}
        />
        <div className="absolute inset-0 flex items-center justify-center gap-3 px-6 pt-8 lg:gap-4">
          {picks.slice(0, 3).map((p, i) => (
            <Link
              key={p.title}
              {...pickLink(p)}
              tabIndex={isActive ? 0 : -1}
              className={cn(
                "group relative w-[30%] max-w-[150px] rounded-2xl border border-white/25 bg-white/10 p-2 shadow-[0_20px_40px_-15px_rgba(2,6,23,0.7)] backdrop-blur-md transition-transform duration-300 hover:-translate-y-1.5",
                i === 1 && "-translate-y-5 hover:-translate-y-6",
              )}
            >
              <div className="relative overflow-hidden rounded-xl bg-gradient-to-b from-white to-sky-50">
                <img
                  src={imgUrl(p.category!.image, 300)}
                  alt={p.category!.label}
                  loading={idx === 0 ? "eager" : "lazy"}
                  className="aspect-square w-full object-contain p-2 mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                />
                <span
                  className="absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-white"
                  style={{ background: ROSE }}
                >
                  −{WINTER_SALE.maxDiscount}%
                </span>
              </div>
              <span className="mt-1.5 block truncate text-center text-xs font-bold text-white">
                {p.title}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Homepage "Winter deals" row ────────────────────────────────────────────

const PERKS = [
  { icon: Truck, label: "Fast delivery in Kathmandu valley" },
  { icon: ShieldCheck, label: "Genuine brands & warranty" },
  { icon: Zap, label: `Up to ${WINTER_SALE.maxDiscount}% off this winter` },
];

export function WinterOfferHighlights({ className }: { className?: string }) {
  const picks = useWinterPicks();

  return (
    <section
      id="winter-offers"
      aria-labelledby="winter-offers-title"
      className={cn(
        "relative scroll-mt-28 overflow-hidden rounded-2xl border border-sky-100 bg-gradient-to-b from-sky-50 via-white to-white p-4 shadow-sm sm:p-6",
        className,
      )}
    >
      <SnowLayer color="rgba(56,189,248,0.18)" />

      <div className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex items-center gap-3">
          <span
            className="grid size-10 place-items-center rounded-xl text-white shadow-md sm:size-11"
            style={{ background: NIGHT_SKY }}
          >
            <Flake className="size-5" />
          </span>
          <div>
            <h2
              id="winter-offers-title"
              className="text-xl font-black tracking-tight text-[#0a1a36] sm:text-2xl"
            >
              Winter deals
              <span
                className="ml-2 text-base font-bold text-sky-700/70 sm:text-lg"
                style={{ fontFamily: "var(--font-devanagari)" }}
              >
                जाडो अफर
              </span>
            </h2>
            <p className="text-xs text-slate-500 sm:text-sm">
              Handpicked for cold mornings &amp; long power cuts
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Countdown dark={false} />
          <SaleTag size="sm" />
        </div>
      </div>

      <div className="relative mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {picks.map((p) => (
          <Link
            key={p.title}
            {...pickLink(p)}
            className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-sky-300 hover:shadow-[0_16px_30px_-14px_rgba(14,116,144,0.45)]"
          >
            <div className="relative grid aspect-[4/3] place-items-center bg-[radial-gradient(circle_at_50%_40%,#ffffff,#e0f2fe)]">
              {p.category?.image ? (
                <img
                  src={imgUrl(p.category.image, 300)}
                  alt={p.category.label}
                  loading="lazy"
                  className="absolute inset-0 m-auto h-[78%] w-[78%] object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <span className="text-3xl font-black uppercase text-sky-900/20">
                  {p.title.slice(0, 2)}
                </span>
              )}
              <span
                className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow"
                style={{ background: ROSE }}
              >
                Up to {WINTER_SALE.maxDiscount}% off
              </span>
            </div>
            <div className="flex flex-1 items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-[#0a1a36] sm:text-base">
                  {p.title}
                </p>
                <p className="truncate text-xs text-slate-500">{p.note}</p>
              </div>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sky-50 text-[#0a1a36] transition-colors group-hover:bg-[#0a1a36] group-hover:text-white">
                <ArrowRight className="size-4" />
              </span>
            </div>
          </Link>
        ))}
      </div>

      <ul className="relative mt-4 hidden flex-wrap justify-center gap-x-8 gap-y-2 border-t border-slate-100 pt-4 text-xs font-semibold text-slate-600 sm:flex">
        {PERKS.map(({ icon: Icon, label }) => (
          <li key={label} className="inline-flex items-center gap-1.5">
            <Icon aria-hidden className="size-4 text-sky-600" />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─── Promo strip (replaces the built-in Dashain image) ──────────────────────

export function WinterPromoBanner() {
  return (
    <div
      className="relative flex aspect-[1200/172] min-h-[84px] w-full items-center overflow-hidden"
      style={{ background: NIGHT_SKY }}
    >
      <SnowLayer color="rgba(255,255,255,0.4)" />
      <SnowPeaks
        className="pointer-events-none absolute bottom-0 right-0 h-2/3 w-1/2"
        back="#2b5a95"
        front="rgba(232,241,251,0.14)"
      />
      <div className="relative flex w-full items-center justify-between gap-4 px-4 sm:px-8">
        <div className="flex items-center gap-4 sm:gap-6">
          <p className="winter-frost-text text-2xl font-black uppercase leading-none tracking-tight sm:text-4xl md:text-5xl">
            Winter
            <br className="sm:hidden" /> Sale
          </p>
          <span aria-hidden className="hidden h-10 w-px bg-white/25 sm:block" />
          <div className="leading-tight">
            <SaleTag size="md" />
            <p className="mt-1.5 hidden text-xs text-sky-100/80 sm:block md:text-sm">
              Inverters · Batteries · Lithium · Lights
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-bold text-[#0a1a36] shadow-lg sm:px-5 sm:text-sm">
          Shop now <ArrowRight className="size-4" />
        </span>
      </div>
    </div>
  );
}

// ─── Product badge ──────────────────────────────────────────────────────────

const BADGE_SIZES = {
  xs: "text-[8px] px-1.5 py-0.5",
  sm: "text-[10px] px-2 py-0.5",
  md: "text-xs px-2.5 py-1",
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
        "pointer-events-none inline-flex items-center gap-0.5 rounded-full font-extrabold uppercase leading-none tracking-wide text-white shadow-sm",
        BADGE_SIZES[size],
        className,
      )}
      style={{ background: `linear-gradient(135deg, #1e5a9e, ${NIGHT})` }}
    >
      <Snowflake aria-hidden className="size-[1.1em]" />
      Winter sale
    </span>
  );
}
