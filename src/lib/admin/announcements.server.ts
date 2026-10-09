/**
 * SERVER-ONLY — Festive Announcements Data Layer
 * Fetches announcements from DB for display on storefront
 */

import { db } from "@/lib/db/client";
import { festiveAnnouncements } from "@/lib/db/schema/homepage";
import { isNull, and, eq } from "drizzle-orm";

export type FestiveAnnouncement = typeof festiveAnnouncements.$inferSelect;

/**
 * Get all active announcements, ordered by sort order
 */
export async function getActiveFestiveAnnouncements(): Promise<FestiveAnnouncement[]> {
  const announcements = await db
    .select()
    .from(festiveAnnouncements)
    .where(
      and(
        isNull(festiveAnnouncements.deletedAt),
        eq(festiveAnnouncements.isActive, true),
      ),
    )
    .orderBy(festiveAnnouncements.sortOrder);

  return announcements;
}

/**
 * Get announcements for a specific festival
 */
export async function getActiveFestiveAnnouncementsByType(
  festivalType: "dashain" | "chhath" | "general",
): Promise<FestiveAnnouncement[]> {
  const announcements = await db
    .select()
    .from(festiveAnnouncements)
    .where(
      and(
        isNull(festiveAnnouncements.deletedAt),
        eq(festiveAnnouncements.isActive, true),
        eq(festiveAnnouncements.festivalType, festivalType),
      ),
    )
    .orderBy(festiveAnnouncements.sortOrder);

  return announcements;
}
