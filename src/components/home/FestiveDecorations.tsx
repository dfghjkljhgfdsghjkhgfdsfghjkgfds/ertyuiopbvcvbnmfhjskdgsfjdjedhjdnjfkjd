/**
 * FESTIVE DECORATIONS — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Subtle floating decorative elements:
 *  - Glowing diyas (lamps)
 *  - Golden sparkles around promotional areas
 *
 * These are lightweight, non-intrusive, and respect accessibility preferences
 */

import React from "react";
import { getCurrentFestival } from "@/lib/festive";
import { cn } from "@/lib/utils";
import { useSiteTheme } from "@/lib/theme";
import { HoliPowder } from "./HoliArt";
import { WinterSnowfall } from "./WinterArt";

export function FestiveDecorations() {
  const theme = useSiteTheme();
  if (theme === "winter") return <WinterSnowfall />;
  if (theme === "holi") return <HoliPowder />;
  if (theme !== "tihar") return null;
  return <TiharDecorations />;
}

function TiharDecorations() {
  const festival = getCurrentFestival();

  return (
    <>
      {/* Floating Diyas - top left corner */}
      <div className="fixed top-24 left-4 z-0 pointer-events-none hidden md:block">
        <div className="animate-floating-diya text-3xl">🪔</div>
      </div>

      {/* Floating Diyas - top right corner */}
      <div className="fixed top-32 right-6 z-0 pointer-events-none hidden lg:block">
        <div className="animate-floating-diya text-2xl" style={{ animationDelay: "0.5s" }}>
          🪔
        </div>
      </div>

      {/* Golden sparkles around hero */}
      <div className="fixed top-40 right-16 z-0 pointer-events-none hidden md:block">
        <div className="animate-gentle-sparkle text-2xl">✨</div>
      </div>

      {/* Marigold garland decoration (subtle corner accent) */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-0 pointer-events-none hidden lg:block">
        <div
          className={cn("text-2xl animate-marigold-float", {
            "text-orange-400": festival === "dashain",
            "text-amber-400": festival === "chhath",
          })}
        >
          🌼
        </div>
      </div>

      {/* Subtle festive lighting effect (CSS only, no DOM) */}
      <style>{`
        .festive-light-effect {
          position: fixed;
          pointer-events: none;
          z-index: 0;
        }
      `}</style>
    </>
  );
}
// ─── Festive Glow Effect (for promotional sections) ──────────────────────

export function FestiveGlowBox({
  children,
  festival = "dashain",
  className,
}: {
  children: React.ReactNode;
  festival?: "dashain" | "chhath";
  className?: string;
}) {
  const glowColor =
    festival === "dashain"
      ? "rgba(255, 152, 0, 0.4)" // Orange glow for Dashain
      : "rgba(251, 191, 36, 0.4)"; // Golden glow for Chhath

  return (
    <div
      className={cn("relative", className)}
      style={{
        boxShadow: `0 0 30px ${glowColor}`,
      }}
    >
      {children}
    </div>
  );
}

// ─── Festive Badge (for product cards) ─────────────────────────────────

export function FestiveBadge({
  label,
  festival = "dashain",
}: {
  label: string;
  festival?: "dashain" | "chhath";
}) {
  const bgGradient =
    festival === "dashain" ? "from-orange-400 to-red-500" : "from-amber-400 to-orange-500";

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-bold text-white shadow-lg",
        `bg-gradient-to-br ${bgGradient}`,
      )}
    >
      {label}
    </div>
  );
}
