/**
 * FESTIVE WELCOME OVERLAY — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Lightweight, dismissible welcome card shown on first visit
 * Reads configuration from store settings (admin panel)
 * Remembers dismissal during session (sessionStorage)
 */

import React from "react";
import { X } from "lucide-react";
import { getCurrentFestival } from "@/lib/festive";
import { useStoreConfig } from "@/providers/StoreProvider";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "lightmart_festive_overlay_dismissed";

export function FestiveWelcomeOverlay() {
  const config = useStoreConfig();
  const [isOpen, setIsOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const festival = getCurrentFestival();

  const festiveConfig = config.display.festiveOverlay;
  const isEnabled = festiveConfig.enabled && (festiveConfig.heading || festiveConfig.description);

  // Check session storage on mount
  React.useEffect(() => {
    setMounted(true);
    const isDismissed = sessionStorage.getItem(STORAGE_KEY);
    if (!isDismissed && isEnabled) {
      setIsOpen(true);
    }
  }, [isEnabled]);

  const handleClose = () => {
    setIsOpen(false);
    sessionStorage.setItem(STORAGE_KEY, "true");
    // Lets the first-visit location prompt open once this card is gone
    window.dispatchEvent(new Event("lm:welcome-closed"));
  };

  if (!mounted || !isOpen || !isEnabled) return null;

  const isDashain = festival === "dashain";
  const gradient = isDashain ? "from-orange-400 to-red-500" : "from-amber-400 to-orange-500";
  const accent = isDashain ? "text-orange-600" : "text-amber-600";
  const icon = isDashain ? "🎊" : "🌅";

  // Use config values or fallback to defaults
  const heading = festiveConfig.heading || (isDashain ? "Celebrate Dashain" : "Celebrate Chhath");
  const description = festiveConfig.description || (isDashain
    ? "Explore exclusive Dashain offers and festive collections on premium products."
    : "Discover special Chhath Puja selections and traditional items for your celebrations.");
  const buttonText = festiveConfig.buttonText || (isDashain ? "Shop Dashain Deals" : "Explore Collection");

  return (
    <div data-festive-welcome className="fixed inset-0 z-50 flex items-end justify-center md:items-center p-4 pointer-events-none">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/20 pointer-events-auto"
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Card */}
      <div
        className={cn(
          "relative pointer-events-auto max-w-sm w-full",
          "bg-white rounded-2xl shadow-2xl overflow-hidden",
          "animate-in fade-in slide-in-from-bottom-4 duration-300",
        )}
      >
        {/* Top gradient bar */}
        <div className={cn("h-1 w-full bg-gradient-to-r", gradient)} />

        {/* Content */}
        <div className="p-6 md:p-8">
          {/* Header with icon */}
          <div className="flex items-start justify-between mb-4">
            <div className="text-4xl">{icon}</div>
            <button
              onClick={handleClose}
              className={cn(
                "text-muted-foreground hover:text-foreground transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
              aria-label="Close"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Heading */}
          <h2
            className={cn(
              "text-2xl md:text-3xl font-bold mb-2 leading-tight",
              isDashain
                ? "text-orange-900"
                : "text-amber-900"
            )}
          >
            {heading}
          </h2>

          {/* Description */}
          <p className="text-muted-foreground mb-6 text-sm md:text-base">
            {description}
          </p>

          {/* CTA Button */}
          <button
            onClick={handleClose}
            className={cn(
              "w-full py-3 rounded-lg font-semibold text-white transition-all",
              `bg-gradient-to-r ${gradient}`,
              "hover:shadow-lg active:scale-95",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            )}
          >
            {buttonText}
          </button>
        </div>
      </div>
    </div>
  );
}
