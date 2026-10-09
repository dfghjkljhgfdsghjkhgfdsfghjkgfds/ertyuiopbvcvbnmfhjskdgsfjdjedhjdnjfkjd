/**
 * FESTIVE ANNOUNCEMENT BAR — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Slim animated bar above header with festival-themed messages
 * Rotates between multiple announcements (from DB or fallback)
 */

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchFestiveAnnouncements } from "@/lib/announcements-fn";
import { getCurrentFestival } from "@/lib/festive";
import { cn } from "@/lib/utils";

export function FestiveAnnouncementBar() {
  const festival = getCurrentFestival();

  // Fetch announcements from DB (with fallback to hardcoded)
  const { data: messages = [] } = useQuery({
    queryKey: ["festive-announcements"],
    queryFn: () => fetchFestiveAnnouncements(),
    staleTime: 60 * 1000, // Cache for 1 minute
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  });

  const [currentIndex, setCurrentIndex] = React.useState(0);

  // Rotate messages every 4 seconds
  React.useEffect(() => {
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % messages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [messages.length]);

  const festiveGradient =
    festival === "dashain"
      ? "from-orange-400 via-orange-300 to-red-400"
      : "from-amber-300 via-yellow-300 to-orange-400";

  return (
    <div
      className={cn("w-full py-2 px-4 bg-gradient-to-r", festiveGradient)}
      role="region"
      aria-label="Festive announcement"
      aria-live="polite"
    >
      <div className="max-w-7xl mx-auto px-4">
        {/* Marquee animation with smooth text rotation */}
        <div className="relative h-6 overflow-hidden">
          {messages.map((message, idx) => (
            <div
              key={idx}
              className={cn(
                "absolute left-0 right-0 text-center text-sm md:text-base font-semibold text-white drop-shadow",
                "transition-all duration-500 ease-in-out",
                idx === currentIndex
                  ? "opacity-100 translate-y-0"
                  : idx < currentIndex
                    ? "opacity-0 -translate-y-8"
                    : "opacity-0 translate-y-8",
              )}
            >
              {message}
            </div>
          ))}
        </div>
      </div>

      {/* Subtle golden shimmer effect (using CSS animation) */}
      <style>{`
        @keyframes festiveShimmer {
          0%, 100% { box-shadow: inset 0 0 0 rgba(255, 255, 255, 0); }
          50% { box-shadow: inset 0 0 20px rgba(255, 255, 255, 0.1); }
        }
        .festive-shimmer {
          animation: festiveShimmer 3s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
