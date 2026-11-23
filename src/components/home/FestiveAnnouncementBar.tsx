/**
 * FESTIVE ANNOUNCEMENT BAR — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Slim red greeting bar above the header:
 *   temples + Himalayas + kites │ Devanagari greeting + marigolds │ diyas +
 *   "उज्यालो घर, उज्यालो भविष्य" + marigold corner.
 */

import { getCurrentFestival } from "@/lib/festive";
import { Diya, Kite } from "./FestiveArt";
import { ColorSplash } from "./HoliArt";
import { useSiteTheme } from "@/lib/theme";
import { useStoreConfig } from "@/providers/StoreProvider";
import { NepaliPagoda } from "./NepaliTemples";
import { WinterAnnouncementBar } from "./WinterArt";

function Marigold({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={color} />
      <circle
        cx={cx}
        cy={cy}
        r={r * 0.7}
        fill="none"
        stroke="#00000026"
        strokeWidth={r * 0.3}
        strokeDasharray="1.4 1.4"
      />
      <circle cx={cx} cy={cy} r={r * 0.3} fill="#b45309" opacity="0.55" />
    </g>
  );
}

/** Cluster of marigolds with leaves (sits beside the greeting). */
function MarigoldCluster({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 90 44" className={className} aria-hidden>
      <g fill="#15803d">
        <path d="M6 30 Q 14 18 28 24 Q 16 32 6 30 Z" />
        <path d="M62 26 Q 76 14 88 22 Q 76 32 62 26 Z" />
        <path d="M40 34 Q 46 44 58 42 Q 50 34 40 34 Z" />
      </g>
      <Marigold cx={30} cy={24} r={11} color="#ff8c00" />
      <Marigold cx={50} cy={20} r={12} color="#ffb703" />
      <Marigold cx={68} cy={27} r={9} color="#ff7a00" />
      <Marigold cx={42} cy={34} r={7} color="#e11d48" />
      <circle cx="18" cy="14" r="1.2" fill="#fff3b0" />
      <circle cx="80" cy="10" r="1" fill="#fff3b0" />
    </svg>
  );
}

/** Marigolds tucked into the far-right corner. */
function MarigoldCorner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 44" className={className} preserveAspectRatio="xMaxYMid slice" aria-hidden>
      <g fill="#166534">
        <path d="M20 40 Q 30 26 44 32 Q 32 42 20 40 Z" />
        <path d="M44 8 Q 52 0 62 4 Q 54 12 44 8 Z" />
      </g>
      <Marigold cx={54} cy={30} r={12} color="#ff8c00" />
      <Marigold cx={72} cy={14} r={12} color="#ffb703" />
      <Marigold cx={76} cy={38} r={9} color="#ff7a00" />
      <Marigold cx={36} cy={14} r={7} color="#ffd60a" />
    </svg>
  );
}

/** Snowy Himalaya backdrop for the left edge. */
function Himalaya({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 44" preserveAspectRatio="none" className={className} aria-hidden>
      <path
        d="M0 44 V30 L30 16 L52 26 L84 6 L116 24 L140 14 L172 30 L200 18 L230 32 L260 26 V44 Z"
        fill="#f3e8ee"
        opacity="0.55"
      />
      <path
        d="M84 6 L72 15 L84 12 L94 18 Z M140 14 L130 21 L140 19 L150 23 Z M30 16 L22 21 L30 20 L38 23 Z"
        fill="#ffffff"
      />
      <path d="M0 44 V36 Q 60 30 120 36 T 260 34 V44 Z" fill="#7a0f12" opacity="0.5" />
    </svg>
  );
}

export function FestiveAnnouncementBar() {
  const theme = useSiteTheme();
  if (theme === "winter") return <WinterAnnouncementBar />;
  if (theme === "holi") return <HoliAnnouncementBar />;
  if (theme === "normal") return <NormalAnnouncementBar />;
  return <TiharAnnouncementBar />;
}

/** Holi: rainbow gradient with colour splashes. */
function HoliAnnouncementBar() {
  return (
    <div
      className="relative h-10 w-full overflow-hidden bg-gradient-to-r from-[var(--theme-bar-from)] via-[var(--theme-bar-via)] to-[var(--theme-bar-to)] md:h-11"
      role="region"
      aria-label="Holi announcement"
    >
      <ColorSplash className="pointer-events-none absolute -left-2 -top-3 hidden h-16 w-20 opacity-70 md:block" />
      <ColorSplash
        className="pointer-events-none absolute -right-3 -top-4 h-16 w-20 opacity-70"
        colors={["#facc15", "#22c55e", "#3b82f6", "#ec4899", "#f97316", "#a855f7"]}
      />
      <div className="relative flex h-full items-center justify-center gap-2 px-3">
        <span aria-hidden className="text-base md:text-lg">
          🎨
        </span>
        <p
          className="whitespace-nowrap text-[13px] font-extrabold leading-none text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)] sm:text-lg md:text-xl"
          style={{ fontFamily: "var(--font-devanagari)" }}
        >
          रंगहरूको पर्व होलीको हार्दिक शुभकामना
        </p>
        <span aria-hidden className="hidden text-base sm:inline md:text-lg">
          🌈
        </span>
      </div>
    </div>
  );
}

/** Normal: slim brand-coloured bar with the store tagline. */
function NormalAnnouncementBar() {
  const { tagline, shipping, currencySymbol } = useStoreConfig();
  const free = shipping.freeShippingThreshold;
  return (
    <div
      className="flex h-8 w-full items-center justify-center gap-2 bg-gradient-to-r from-[var(--theme-bar-from)] via-[var(--theme-bar-via)] to-[var(--theme-bar-to)] px-3 text-center text-xs font-medium text-white md:h-9 md:text-sm"
      role="region"
      aria-label="Announcement"
    >
      <span className="truncate">
        {free ? `Free delivery on orders above ${currencySymbol} ${free.toLocaleString()} · ` : ""}
        {tagline}
      </span>
    </div>
  );
}

function TiharAnnouncementBar() {
  const festival = getCurrentFestival();

  return (
    <div
      className="relative h-10 w-full overflow-hidden bg-gradient-to-r from-[var(--theme-bar-from)] via-[var(--theme-bar-via)] to-[var(--theme-bar-to)] md:h-11"
      role="region"
      aria-label="Festive announcement"
    >
      {/* soft glow + sparkles */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(255,210,120,0.25),transparent_60%)]" />

      {/* ── Left: sunset sky, Himalayas, temples, kites ───────────────── */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 hidden w-[24%] md:block"
        aria-hidden
      >
        <div className="absolute inset-0 bg-gradient-to-r from-[#f59e7a] via-[#e6545a]/70 to-transparent" />
        <Himalaya className="absolute inset-0 h-full w-full" />
        <NepaliPagoda className="absolute bottom-0 left-[4%] h-[92%]" tiers={3} plinth={3} />
        <NepaliPagoda className="absolute bottom-0 left-[24%] h-[62%]" tiers={2} plinth={2} />
        <Kite className="absolute left-[46%] top-0.5 h-6 w-3.5" colors={["#2563eb", "#f472b6"]} />
        <Kite
          className="absolute left-[64%] top-1 h-5 w-3"
          colors={["#06b6d4", "#facc15"]}
          delay={0.9}
        />
      </div>

      {/* ── Centre: greeting + marigolds ──────────────────────────────── */}
      <div className="relative flex h-full items-center justify-center gap-1 px-3 md:pr-[18%] lg:pr-[14%]">
        {festival === "dashain" ? (
          <p
            className="whitespace-nowrap text-[11px] font-extrabold leading-none text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)] min-[400px]:text-[13px] sm:text-lg md:text-xl lg:text-[1.35rem]"
            style={{ fontFamily: "var(--font-devanagari)" }}
          >
            विजयादशमी, शुभ दीपावली <span className="text-[0.7em] font-bold">तथा</span> छठ पर्वको
            हार्दिक शुभकामना
          </p>
        ) : (
          <p
            className="whitespace-nowrap text-base font-extrabold text-white md:text-xl"
            style={{ fontFamily: "var(--font-devanagari)" }}
          >
            छठ पर्वको हार्दिक शुभकामना
          </p>
        )}
        <MarigoldCluster className="hidden h-full w-16 shrink-0 sm:block md:w-20" />
      </div>

      {/* ── Right: diyas, tagline, marigold corner ────────────────────── */}
      <div
        className="pointer-events-none absolute inset-y-0 right-0 hidden items-center gap-2 md:flex"
        aria-hidden
      >
        <div className="flex items-end gap-1.5">
          <Diya className="h-6 w-7" />
          <Diya className="h-6 w-7" delay={0.3} />
          <Diya className="hidden h-6 w-7 lg:block" delay={0.6} />
          <Diya className="hidden h-6 w-7 lg:block" delay={0.9} />
        </div>
        <p
          className="hidden whitespace-nowrap text-sm font-semibold text-white lg:block"
          style={{ fontFamily: "var(--font-devanagari)" }}
        >
          <span className="text-[#ffd166]">✦</span> उज्यालो घर, उज्यालो भविष्य{" "}
          <span className="text-[#ffd166]">✦</span>
        </p>
        <MarigoldCorner className="h-full w-16" />
      </div>
    </div>
  );
}
