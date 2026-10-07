/**
 * REVIEWS SERVER FUNCTIONS — LightMart (Storefront)
 * ─────────────────────────────────────────────────────────────────────────────
 * Public-facing: fetch approved reviews & submit a new review.
 * No admin imports — admin moderation lives in src/routes/admin/reviews.tsx.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ─── Types (client-safe) ─────────────────────────────────────────────────────

export type PublicReview = {
  id: string;
  reviewerName: string;
  rating: number;
  title: string | null;
  body: string | null;
  isVerifiedPurchase: boolean;
  helpfulCount: number;
  createdAt: string;
};

export type GetReviewsResult = {
  reviews: PublicReview[];
  total: number;
  avgRating: number;
  ratingCounts: Record<1 | 2 | 3 | 4 | 5, number>;
};

// ─── getProductReviews ────────────────────────────────────────────────────────

const getReviewsSchema = z.object({
  productId: z.string().min(1),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(50).default(10),
});

export const getProductReviews = createServerFn({ method: "GET" })
  .validator(getReviewsSchema)
  .handler(async ({ data }): Promise<GetReviewsResult> => {
    const { db } = await import("@/lib/db/client");
    const { reviews } = await import("@/lib/db/schema/reviews");
    const { eq, and, isNull, desc, sql } = await import("drizzle-orm");

    const where = and(
      eq(reviews.productId, data.productId),
      eq(reviews.status, "approved"),
      isNull(reviews.deletedAt),
    );

    const offset = (data.page - 1) * data.limit;

    const [rows, countResult, ratingResult] = await Promise.all([
      db
        .select({
          id: reviews.id,
          reviewerName: reviews.reviewerName,
          rating: reviews.rating,
          title: reviews.title,
          body: reviews.body,
          isVerifiedPurchase: reviews.isVerifiedPurchase,
          helpfulCount: reviews.helpfulCount,
          createdAt: reviews.createdAt,
        })
        .from(reviews)
        .where(where)
        .orderBy(desc(reviews.createdAt))
        .limit(data.limit)
        .offset(offset),

      db
        .select({ count: sql<number>`count(*)::int` })
        .from(reviews)
        .where(where),

      db
        .select({
          rating: reviews.rating,
          count: sql<number>`count(*)::int`,
        })
        .from(reviews)
        .where(where)
        .groupBy(reviews.rating),
    ]);

    const total = countResult[0]?.count ?? 0;

    // Build ratingCounts map
    const ratingCounts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of ratingResult) {
      const star = r.rating as 1 | 2 | 3 | 4 | 5;
      if (star >= 1 && star <= 5) ratingCounts[star] = Number(r.count);
    }

    // Weighted average
    const totalRatings = Object.values(ratingCounts).reduce((a, b) => a + b, 0);
    const weightedSum = (Object.entries(ratingCounts) as [string, number][]).reduce(
      (sum, [star, count]) => sum + Number(star) * count,
      0,
    );
    const avgRating = totalRatings > 0 ? weightedSum / totalRatings : 0;

    return { reviews: rows, total, avgRating, ratingCounts };
  });

// ─── submitReview ─────────────────────────────────────────────────────────────

const submitReviewSchema = z.object({
  productId: z.string().min(1),
  reviewerName: z.string().min(2, "Name must be at least 2 characters").max(80),
  reviewerEmail: z.string().email("Enter a valid email").max(120).optional().or(z.literal("")),
  rating: z.coerce.number().int().min(1, "Rating is required").max(5),
  title: z.string().max(120).optional().or(z.literal("")),
  body: z.string().min(10, "Review must be at least 10 characters").max(2000),
});

export type SubmitReviewInput = z.infer<typeof submitReviewSchema>;

export const submitReview = createServerFn({ method: "POST" })
  .validator(submitReviewSchema)
  .handler(
    async ({
      data,
    }): Promise<{ success: true; message: string } | { success: false; error: string }> => {
      try {
        const { db } = await import("@/lib/db/client");
        const { reviews } = await import("@/lib/db/schema/reviews");
        const { eq, and, isNull, gte } = await import("drizzle-orm");
        const { verifyAccessToken } = await import("@/lib/auth");
        const { getCookie } = await import("@tanstack/react-start/server");

        // Verify product exists and is published
        const { products } = await import("@/lib/db/schema/catalog");
        const product = await db
          .select({ id: products.id })
          .from(products)
          .where(and(eq(products.id, data.productId), isNull(products.deletedAt)))
          .then(rows => rows[0]);

        if (!product) {
          return { success: false, error: "Product not found." };
        }

        // Detect logged-in user (optional — guests can also review)
        let userId: string | null = null;
        let isVerifiedPurchase = false;

        try {
          const { readSession } = await import("@/lib/session.server");
          const payload = await readSession("customer");
          if (payload) {
            if (payload?.sub) {
              userId = payload.sub;

              // Check if the user has actually purchased this product
              const { orders, orderItems } = await import("@/lib/db/schema/commerce");
              const purchase = await db
                .select({ id: orders.id })
                .from(orders)
                .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
                .where(
                  and(
                    eq(orders.userId, userId),
                    eq(orderItems.productId, data.productId),
                  ),
                )
                .then(rows => rows[0]);

              isVerifiedPurchase = !!purchase;
            }
          }
        } catch {
          // Auth errors don't block review submission — just treat as guest
        }

        // Rate-limit: max 1 review per email per product (simple duplicate check)
        if (data.reviewerEmail) {
          const existing = await db
            .select({ id: reviews.id })
            .from(reviews)
            .where(
              and(
                eq(reviews.productId, data.productId),
                eq(reviews.reviewerEmail, data.reviewerEmail),
                isNull(reviews.deletedAt),
              ),
            )
            .then(rows => rows[0]);

          if (existing) {
            return {
              success: false,
              error: "You have already submitted a review for this product.",
            };
          }
        }

        // Also block duplicate userId reviews
        if (userId) {
          // Only check reviews submitted in the last 30 days to allow re-review after deletion
          const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
          const existingUser = await db
            .select({ id: reviews.id })
            .from(reviews)
            .where(
              and(
                eq(reviews.productId, data.productId),
                eq(reviews.userId, userId),
                isNull(reviews.deletedAt),
                gte(reviews.createdAt, thirtyDaysAgo),
              ),
            )
            .then(rows => rows[0]);

          if (existingUser) {
            return {
              success: false,
              error: "You have already reviewed this product recently.",
            };
          }
        }

        // Generate ID
        const id = `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const now = new Date().toISOString();

        await db.insert(reviews).values({
          id,
          productId: data.productId,
          userId,
          reviewerName: data.reviewerName.trim(),
          reviewerEmail: data.reviewerEmail?.trim() || null,
          rating: data.rating,
          title: data.title?.trim() || null,
          body: data.body.trim(),
          status: "pending", // goes to admin moderation
          isVerifiedPurchase,
          createdAt: now,
          updatedAt: now,
        });

        return {
          success: true,
          message:
            "Thank you for your review! It will appear after moderation (usually within 24 hours).",
        };
      } catch (err) {
        console.error("[submitReview]", err);
        return { success: false, error: "Failed to submit review. Please try again." };
      }
    },
  );
