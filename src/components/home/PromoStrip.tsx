import {
  Shield, Wrench, Zap, Truck, RefreshCw, Headphones, Star,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { promoBanners } from "@/config/banners";
import type { PromoBanner } from "@/config/banners";

/**
 * PROMO STRIP — LightMart Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Horizontal trust-badge strip displayed below the hero carousel.
 * Content is driven by `promoBanners` in banners.ts.
 *
 * On mobile: horizontal scroll (5 chips in a row).
 * On md+: all chips visible in a single flex row, evenly spaced.
 */

// ─── Icon registry ────────────────────────────────────────────────────────────

const iconRegistry: Record<PromoBanner["icon"], LucideIcon> = {
  shield:   Shield,
  wrench:   Wrench,
  zap:      Zap,
  truck:    Truck,
  refresh:  RefreshCw,
  headset:  Headphones,
  star:     Star,
};

// ─── Component ───────────────────────────────────────────────────────────────

type PromoStripProps = {
  items?: PromoBanner[];
  className?: string;
};

export function PromoStrip({
  items = promoBanners,
  className,
}: PromoStripProps) {
  if (items.length === 0) return null;

  return (
    <div
      aria-label="Store promises"
      className={cn(
        "flex items-center justify-between gap-0 overflow-x-auto scrollbar-hide",
        className,
      )}
    >
      {items.map((item) => {
        const Icon = iconRegistry[item.icon];
        return (
          <div
            key={item.id}
            className="flex min-w-[140px] flex-1 flex-col items-center justify-center gap-1.5 px-4 py-2 text-center"
          >
            <Icon
              className="size-5 shrink-0 text-primary"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="text-xs font-bold text-foreground whitespace-nowrap">
              {item.label}
            </span>
            <span className="hidden text-[10px] text-muted-foreground sm:block whitespace-nowrap">
              {item.description}
            </span>
          </div>
        );
      })}
    </div>
  );
}
