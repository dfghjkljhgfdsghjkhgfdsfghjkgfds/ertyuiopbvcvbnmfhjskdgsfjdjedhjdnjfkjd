import { cn } from "@/lib/utils";

/**
 * PROMO STRIP — LightMart Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Displays promotional offer banner below the hero carousel.
 */

type PromoStripProps = {
  className?: string;
};

export function PromoStrip({ className }: PromoStripProps) {
  return (
    <div
      aria-label="Special offers"
      className={cn("flex items-center justify-center", className)}
    >
      <img
        src="/offer1.gif"
        alt="Special offer banner"
        className="w-full max-w-4xl h-auto rounded-lg shadow-sm"
      />
    </div>
  );
}
