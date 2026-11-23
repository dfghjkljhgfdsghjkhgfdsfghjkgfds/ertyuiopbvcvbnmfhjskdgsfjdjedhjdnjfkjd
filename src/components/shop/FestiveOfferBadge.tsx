/**
 * FESTIVE OFFER BADGE — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * "दशैं / FESTIVE OFFER" seal with a lit diya, pinned to the bottom-right of
 * product images during the Dashain season. Renders nothing off-season.
 */

import { getCurrentFestival } from "@/lib/festive";
import { useSiteTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Diya } from "@/components/home/FestiveArt";
import { WinterOfferBadge } from "@/components/home/WinterArt";

type Size = "xs" | "sm" | "md";

const SIZES: Record<Size, { wrap: string; ribbon: string; main: string; diya: string }> = {
  xs: {
    wrap: "px-1.5 pb-0.5 pt-2",
    ribbon: "text-[8px] px-1.5 -top-1.5",
    main: "text-[9px]",
    diya: "h-4 w-5",
  },
  sm: {
    wrap: "px-2 pb-1 pt-3",
    ribbon: "text-[11px] px-2 -top-2.5",
    main: "text-xs",
    diya: "h-7 w-8",
  },
  md: {
    wrap: "px-3 pb-1.5 pt-3.5",
    ribbon: "text-xs px-2.5 -top-2.5",
    main: "text-base",
    diya: "h-9 w-11",
  },
};

export function FestiveOfferBadge({ size = "sm", className }: { size?: Size; className?: string }) {
  const theme = useSiteTheme();
  if (theme === "winter") return <WinterOfferBadge size={size} className={className} />;
  if (theme !== "tihar" || getCurrentFestival() !== "dashain") return null;
  const s = SIZES[size];

  return (
    <div
      className={cn("pointer-events-none flex items-end gap-0.5", className)}
      aria-label="Dashain festive offer"
    >
      <Diya className={cn("-mr-1 shrink-0 drop-shadow", s.diya)} />
      <div
        className={cn(
          "relative -rotate-6 rounded-lg border border-[#ffd166]/80 text-center leading-[1.05]",
          "bg-gradient-to-br from-[#e5262b] via-[#c3141b] to-[#8b0f14] shadow-[0_4px_12px_rgba(139,15,20,0.45)]",
          s.wrap,
        )}
      >
        <span
          className={cn(
            "absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm py-px font-bold text-[#7a0f12]",
            "bg-gradient-to-b from-[#fff3c4] to-[#f5b52e] shadow-sm",
            s.ribbon,
          )}
          style={{ fontFamily: "var(--font-festive)" }}
        >
          दशैं
        </span>
        <span className={cn("block font-black uppercase tracking-tight text-[#ffd166]", s.main)}>
          Festive
          <br />
          <span className="text-white">Offer</span>
        </span>
      </div>
    </div>
  );
}
