/**
 * FESTIVE TRUST BAR — Battery Mandu Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Service promises shown under the hero, with warm festive icon chips.
 * Badges (on/off, icon, title, subtitle) are edited in Admin → Settings → Homepage.
 */

import {
  Battery,
  Clock,
  CreditCard,
  Gift,
  Headset,
  Lightbulb,
  Percent,
  Phone,
  RotateCcw,
  ShieldCheck,
  Star,
  Truck,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { TrustBarIcon } from "@/config/store";
import { useStoreConfig } from "@/providers/StoreProvider";
import { cn } from "@/lib/utils";

const ICONS: Record<TrustBarIcon, LucideIcon> = {
  truck: Truck,
  shield: ShieldCheck,
  returns: RotateCcw,
  support: Headset,
  percent: Percent,
  card: CreditCard,
  gift: Gift,
  clock: Clock,
  star: Star,
  zap: Zap,
  battery: Battery,
  lightbulb: Lightbulb,
  phone: Phone,
  wallet: Wallet,
};

// Chip colours follow the badge slot so the strip stays colourful
const CHIPS = [
  "bg-orange-100 text-orange-600",
  "bg-green-100 text-green-600",
  "bg-amber-100 text-orange-600",
  "bg-blue-100 text-blue-600",
  "bg-red-100 text-red-600",
  "bg-violet-100 text-violet-600",
];

// Large-screen columns by number of visible badges (full class names for Tailwind)
const LG_COLS = [
  "",
  "lg:grid-cols-1",
  "lg:grid-cols-2",
  "lg:grid-cols-3",
  "lg:grid-cols-4",
  "lg:grid-cols-5",
  "lg:grid-cols-6",
];

export function FestiveTrustBar({ className }: { className?: string }) {
  const items = useStoreConfig()
    .display.trustBar.map((item, i) => ({ ...item, chip: CHIPS[i % CHIPS.length] }))
    .filter((item) => item.enabled && item.title);

  if (items.length === 0) return null;

  return (
    <div
      aria-label="Why shop with us"
      className={cn(
        "grid grid-cols-2 gap-y-3 rounded-xl border border-orange-100 bg-card px-3 py-3 shadow-sm",
        "sm:grid-cols-3 lg:divide-x lg:divide-border lg:px-2",
        LG_COLS[items.length],
        className,
      )}
    >
      {items.map(({ icon, title, sub, chip }, i) => {
        const Icon = ICONS[icon] ?? Truck;
        return (
          <div key={i} className="flex items-center gap-2.5 px-2 lg:justify-center lg:px-3">
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-full md:size-10",
                chip,
              )}
            >
              <Icon className="size-4.5 md:size-5" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="line-clamp-2 text-xs font-bold text-foreground md:text-sm">
                {title}
              </span>
              {sub && (
                <span className="line-clamp-2 text-[11px] text-muted-foreground md:text-xs">
                  {sub}
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
