/**
 * PROMO STRIP — LightMart Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Displays promotional offer banner below the hero carousel.
 */

import { useQuery } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { cn } from "@/lib/utils";

// Public server function to get the offer image URL (no auth required)
const getOfferImageUrl = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { dbGetStoreConfig } = await import("@/lib/db/repositories/settings.repo");
    const { storeConfig } = await import("@/config/store");
    const config = await dbGetStoreConfig(storeConfig);
    return config.display.offerImageUrl ?? "/offer1.gif";
  } catch {
    // Fallback to default if DB fails
    return "/offer1.gif";
  }
});

type PromoStripProps = {
  className?: string;
};

export function PromoStrip({ className }: PromoStripProps) {
  // Fetch the offer image URL from server (public, no auth)
  const { data: imageUrl = "/offer1.gif" } = useQuery({
    queryKey: ["storefront", "offerImage"],
    queryFn: () => getOfferImageUrl(),
    staleTime: 60_000, // Cache for 1 minute
  });

  return (
    <div aria-label="Special offers" className={cn("flex items-center justify-center", className)}>
      <img
        src={imageUrl}
        alt="Special offer banner"
        className="w-full max-w-4xl h-auto rounded-lg shadow-sm"
      />
    </div>
  );
}
