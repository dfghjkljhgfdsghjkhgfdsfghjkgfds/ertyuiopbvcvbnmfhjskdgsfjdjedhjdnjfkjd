/**
 * FESTIVAL DEALS — LightMart
 * Server-side functions for managing festival deals
 */

import { eq, and, isNull, desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { festivalDeals } from "@/lib/db/schema/homepage";
import type { FestivalDeal, NewFestivalDeal } from "@/lib/db/schema/homepage";

/**
 * Get all active festival deals for a specific festival type
 */
export async function getFestivalDeals(
  festivalType: "dashain" | "chhath" | "general" = "dashain",
): Promise<FestivalDeal[]> {
  try {
    const deals = await db
      .select()
      .from(festivalDeals)
      .where(
        and(
          eq(festivalDeals.festivalType, festivalType),
          eq(festivalDeals.isActive, true),
          isNull(festivalDeals.deletedAt),
        ),
      )
      .orderBy(festivalDeals.sortOrder);

    return deals;
  } catch (error) {
    console.error("[getFestivalDeals] Error:", error);
    return [];
  }
}

/**
 * Get a single festival deal by ID
 */
export async function getFestivalDealById(dealId: string): Promise<FestivalDeal | null> {
  try {
    const [deal] = await db
      .select()
      .from(festivalDeals)
      .where(eq(festivalDeals.id, dealId))
      .limit(1);

    return deal || null;
  } catch (error) {
    console.error("[getFestivalDealById] Error:", error);
    return null;
  }
}

/**
 * Create a new festival deal
 */
export async function createFestivalDeal(
  data: NewFestivalDeal,
): Promise<{ success: boolean; deal?: FestivalDeal; error?: string }> {
  try {
    // Generate ID
    const id = `deal_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const now = new Date().toISOString();

    const [deal] = await db
      .insert(festivalDeals)
      .values({
        ...data,
        id,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return { success: true, deal };
  } catch (error) {
    console.error("[createFestivalDeal] Error:", error);
    return { success: false, error: "Failed to create festival deal" };
  }
}

/**
 * Update an existing festival deal
 */
export async function updateFestivalDeal(
  dealId: string,
  data: Partial<NewFestivalDeal>,
): Promise<{ success: boolean; deal?: FestivalDeal; error?: string }> {
  try {
    const now = new Date().toISOString();

    const [deal] = await db
      .update(festivalDeals)
      .set({
        ...data,
        updatedAt: now,
      })
      .where(eq(festivalDeals.id, dealId))
      .returning();

    if (!deal) {
      return { success: false, error: "Festival deal not found" };
    }

    return { success: true, deal };
  } catch (error) {
    console.error("[updateFestivalDeal] Error:", error);
    return { success: false, error: "Failed to update festival deal" };
  }
}

/**
 * Delete (soft delete) a festival deal
 */
export async function deleteFestivalDeal(
  dealId: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const now = new Date().toISOString();

    await db
      .update(festivalDeals)
      .set({
        deletedAt: now,
        updatedAt: now,
      })
      .where(eq(festivalDeals.id, dealId));

    return { success: true };
  } catch (error) {
    console.error("[deleteFestivalDeal] Error:", error);
    return { success: false, error: "Failed to delete festival deal" };
  }
}

/**
 * Get all festival deals (for admin)
 */
export async function getAllFestivalDeals(): Promise<FestivalDeal[]> {
  try {
    const deals = await db
      .select()
      .from(festivalDeals)
      .where(isNull(festivalDeals.deletedAt))
      .orderBy(desc(festivalDeals.createdAt));

    return deals;
  } catch (error) {
    console.error("[getAllFestivalDeals] Error:", error);
    return [];
  }
}

/**
 * Parse product IDs from JSON string
 */
export function parseFestivalProducts(productIdsJson: string | null): string[] {
  if (!productIdsJson) return [];
  try {
    const parsed = JSON.parse(productIdsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Stringify product IDs to JSON
 */
export function stringifyFestivalProducts(productIds: string[]): string {
  return JSON.stringify(productIds);
}
