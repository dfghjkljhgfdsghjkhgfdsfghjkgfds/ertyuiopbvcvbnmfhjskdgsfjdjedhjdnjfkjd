/**
 * Public Server Function — Festive Announcements
 * Callable from client components to fetch announcements from DB
 */

import { createServerFn } from "@tanstack/react-start";
import { getActiveFestiveAnnouncements } from "@/lib/admin/announcements.server";
import { FESTIVE_MESSAGES, getCurrentFestival } from "@/lib/festive";

export type AnnouncementData = {
  id: string;
  message: string;
  festivalType: "dashain" | "chhath" | "general";
};

/**
 * Get active festive announcements from the database
 * Falls back to hardcoded messages if no DB announcements exist
 */
export const fetchFestiveAnnouncements = createServerFn({ method: "GET" }).handler(
  async (): Promise<string[]> => {
    try {
      // Fetch from DB
      const { cached, TTL } = await import("@/lib/server-cache");
      const announcements = await cached("announcements", TTL.config, () =>
        getActiveFestiveAnnouncements(),
      );

      // If we have announcements, extract messages
      if (announcements.length > 0) {
        return announcements.map((a) => a.message);
      }

      // Fallback to hardcoded messages if DB is empty
      const currentFestival = getCurrentFestival();
      return FESTIVE_MESSAGES[currentFestival];
    } catch (error) {
      // On any error, fall back to hardcoded messages
      console.error("Failed to fetch announcements from DB:", error);
      const currentFestival = getCurrentFestival();
      return FESTIVE_MESSAGES[currentFestival];
    }
  },
);
