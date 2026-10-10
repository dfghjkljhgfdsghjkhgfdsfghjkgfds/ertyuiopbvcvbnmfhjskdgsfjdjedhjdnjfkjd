/**
 * FESTIVE LISTING BANNER — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Category / search / brand page header in the Dashain–Tihar theme:
 *   marigold garland │ title + subtitle + feature chips │ Himalayas, kites,
 *   pagoda, hanging lanterns, diyas and a "Dashain Tihar Special" ribbon.
 * Falls back to a plain heading outside the festive season.
 */

import { BadgeCheck, Gift, LayoutGrid, Truck } from "lucide-react";
import { getCurrentFestival } from "@/lib/festive";
import { cn } from "@/lib/utils";
import { Diya, Kite, MarigoldStrand } from "@/components/home/FestiveArt";
import { NepaliPagoda } from "@/components/home/NepaliTemples";

const CHIPS = [
  { icon: Gift, label: "Festival Special Deals" },
  { icon: LayoutGrid, label: "Wide Variety" },
  { icon: BadgeCheck, label: "Trusted Brands" },
  { icon: Truck, label: "Fast Delivery" },
];

/** Glowing hanging lantern (akash deep). */
function Lantern({ className, delay = 0 }: { className?: string; delay?: number }) {
  return (
    <svg viewBox="0 0 30 70" className={className} aria-hidden>
      <defs>
        <radialGradient id="lantern-glow" cx="50%" cy="60%" r="50%">
          <stop offset="0%" stopColor="#fff1b8" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
      </defs>
      <line x1="15" y1="0" x2="15" y2="24" stroke="#7c2d12" strokeWidth="0.8" />
      <circle cx="15" cy="44" r="15" fill="url(#lantern-glow)" className="animate-twinkle" style={{ animationDelay: `${delay}s` }} />
      <path d="M9 24 H21 L19 28 H11 Z" fill="#b45309" />
      <path d="M8 28 Q 4 44 9 58 H21 Q 26 44 22 28 Z" fill="#f59e0b" />
      <path d="M11 28 Q 9 44 12 58 M15 28 V58 M19 28 Q 21 44 18 58" stroke="#b45309" strokeWidth="0.7" fill="none" />
      <path d="M10 58 H20 L18 62 H12 Z" fill="#b45309" />
      <path d="M15 62 V68" stroke="#dc2626" strokeWidth="1.5" />
    </svg>
  );
}

/** Marigold cluster for the bottom corners. */
function MarigoldPile({ className }: { className?: string }) {
  const flowers = [
    { x: 14, y: 30, r: 11, c: "#ff8c00" },
    { x: 34, y: 34, r: 10, c: "#ffb703" },
    { x: 24, y: 16, r: 9, c: "#ffd60a" },
    { x: 50, y: 36, r: 8, c: "#ff7a00" },
  ];
  return (
    <svg viewBox="0 0 64 46" className={className} aria-hidden>
      <path d="M2 40 Q 12 24 26 30 Q 14 44 2 40 Z M44 22 Q 56 12 62 20 Q 54 30 44 22 Z" fill="#15803d" />
      {flowers.map((f, i) => (
        <g key={i}>
          <circle cx={f.x} cy={f.y} r={f.r} fill={f.c} />
          <circle cx={f.x} cy={f.y} r={f.r * 0.7} fill="none" stroke="#00000022" strokeWidth={f.r * 0.3} strokeDasharray="1.4 1.4" />
          <circle cx={f.x} cy={f.y} r={f.r * 0.3} fill="#b45309" opacity="0.55" />
        </g>
      ))}
    </svg>
  );
}

export function FestiveListingBanner({
  title,
  subtitle,
  className,
}: {
  title: string;
  subtitle?: string | undefined;
  className?: string;
}) {
  if (getCurrentFestival() !== "dashain") {
    return (
      <div className={cn("py-4", className)}>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
    );
  }

  return (
    <section
      aria-label={`${title} — Dashain Tihar special`}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-orange-100",
        "bg-gradient-to-r from-[#fff8ec] via-[#fff1df] to-[#ffd9b0] shadow-sm",
        className,
      )}
    >
      {/* ── Right-hand scenery ─────────────────────────────────────────── */}
      <div className="pointer-events-none absolute inset-y-0 right-0 w-[70%] sm:w-[58%]" aria-hidden>
        {/* sunset glow */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_70%,rgba(255,170,90,0.55),transparent_65%)]" />
        {/* Himalayas */}
        <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M0 110 L50 70 L80 85 L130 30 L175 75 L215 45 L260 80 L300 50 L350 85 L400 70 V120 H0 Z" fill="#e7e2ea" />
          <path d="M130 30 L114 46 L130 40 L144 50 Z M215 45 L202 58 L215 53 L227 61 Z M300 50 L288 62 L300 57 L311 65 Z" fill="#ffffff" />
          <path d="M0 120 V100 Q 100 88 200 102 T 400 96 V120 Z" fill="#f6c48f" opacity="0.7" />
        </svg>
        {/* kites */}
        <Kite className="absolute left-[22%] top-[8%] h-9 w-5" colors={["#2563eb", "#ec4899"]} />
        <Kite className="absolute left-[34%] top-[2%] h-10 w-6" colors={["#ef4444", "#f97316"]} delay={0.8} />
        {/* pagoda */}
        <NepaliPagoda className="absolute bottom-1 left-[26%] h-[88%]" tiers={3} plinth={4} />
        {/* lanterns */}
        <Lantern className="absolute left-[14%] top-0 hidden h-14 w-6 sm:block" />
        <Lantern className="absolute right-[6%] top-0 h-12 w-5" delay={0.6} />
        {/* diyas */}
        <div className="absolute bottom-1 right-[30%] flex gap-1 lg:right-[34%]">
          <Diya className="h-7 w-8 sm:h-9 sm:w-11" />
          <Diya className="hidden h-8 w-10 sm:block" delay={0.4} />
        </div>
        <MarigoldPile className="absolute -bottom-1 right-0 h-10 w-14 sm:h-12 sm:w-16" />
      </div>

      {/* "Dashain Tihar Special" ribbon */}
      <div className="pointer-events-none absolute right-[9%] top-1/2 hidden -translate-y-1/2 lg:block" aria-hidden>
        <div className="relative -rotate-6 rounded-xl border-2 border-[#ffd166] bg-gradient-to-br from-[#e5262b] to-[#9b111a] px-5 py-2 text-center shadow-[0_6px_18px_rgba(155,17,26,0.4)]">
          <div className="festive-shine absolute inset-0 rounded-xl" />
          <p className="relative text-2xl leading-none text-white" style={{ fontFamily: '"Kaushan Script", cursive' }}>
            Dashain Tihar
          </p>
          <p className="relative text-2xl leading-tight text-[#ffd166]" style={{ fontFamily: '"Kaushan Script", cursive' }}>
            Special
          </p>
        </div>
      </div>

      {/* Marigold garland on the left edge */}
      <div className="pointer-events-none absolute inset-y-0 left-0 flex" aria-hidden>
        <MarigoldStrand className="h-full w-4 sm:w-5" count={9} />
      </div>
      <MarigoldPile className="pointer-events-none absolute -bottom-1 -left-1 h-9 w-12 sm:h-11 sm:w-14" />

      {/* ── Copy ──────────────────────────────────────────────────────── */}
      <div className="relative z-10 max-w-[62%] py-4 pl-8 pr-2 sm:max-w-[58%] sm:py-4 sm:pl-12 lg:max-w-[56%]">
        <h1 className="text-xl font-extrabold tracking-tight text-[#7a0f12] sm:text-2xl md:text-3xl">{title}</h1>
        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 sm:text-sm">
          {subtitle ?? `Explore our festive ${title.toLowerCase()} collection`}
        </p>
        <ul className="mt-2.5 hidden flex-wrap gap-2 md:flex xl:flex-nowrap">
          {CHIPS.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-orange-200 bg-white/85 py-1 pl-1 pr-3 text-xs font-medium text-slate-700 shadow-sm"
            >
              <span className="grid size-5 place-items-center rounded-full bg-gradient-to-br from-[#ffb703] to-[#f97316] text-white">
                <Icon className="size-3" />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
