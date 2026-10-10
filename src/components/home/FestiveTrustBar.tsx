/**
 * FESTIVE TRUST BAR — LightMart Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Six service promises shown under the hero, with warm festive icon chips.
 */

import { CreditCard, Headset, Percent, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { icon: Truck, title: "Free Delivery", sub: "Above Rs. 5,000", chip: "bg-orange-100 text-orange-600" },
  { icon: ShieldCheck, title: "Genuine Products", sub: "with Warranty", chip: "bg-green-100 text-green-600" },
  { icon: RotateCcw, title: "Easy Returns", sub: "7 Days Policy", chip: "bg-amber-100 text-orange-600" },
  { icon: Headset, title: "Expert Support", sub: "Call & Chat", chip: "bg-blue-100 text-blue-600" },
  { icon: Percent, title: "Festival Offers", sub: "Upto 40% Off", chip: "bg-red-100 text-red-600" },
  { icon: CreditCard, title: "Secure Payments", sub: "Esewa / Khalti / Cards", chip: "bg-violet-100 text-violet-600" },
];

export function FestiveTrustBar({ className }: { className?: string }) {
  return (
    <div
      aria-label="Why shop with us"
      className={cn(
        "grid grid-cols-2 gap-y-3 rounded-xl border border-orange-100 bg-card px-3 py-3 shadow-sm",
        "sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-border lg:px-2",
        className,
      )}
    >
      {ITEMS.map(({ icon: Icon, title, sub, chip }) => (
        <div key={title} className="flex items-center gap-2.5 px-2 lg:justify-center lg:px-3">
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-full md:size-10", chip)}>
            <Icon className="size-4.5 md:size-5" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-xs font-bold text-foreground md:text-sm">{title}</span>
            <span className="block truncate text-[11px] text-muted-foreground md:text-xs">{sub}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
