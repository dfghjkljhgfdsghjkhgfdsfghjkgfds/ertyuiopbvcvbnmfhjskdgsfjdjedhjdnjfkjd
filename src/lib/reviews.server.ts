/**
 * REVIEWS SERVER FUNCTIONS — LightMart (Storefront)
 * ─────────────────────────────────────────────────────────────────────────────
 * Public-facing: fetch approved reviews & submit a new review (with photos).
 * Review rules come from Settings → Reviews (sign-in required, verified buyers
 * only, auto-approve, photos allowed / max photos).
 * Reviews never collect an email address; the reviewer is identified by their
 * account. Admin moderation lives in src/routes/admin/reviews.tsx.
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
  photos: { id: string; url: string }[];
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
    const { reviews, reviewImages } = await import("@/lib/db/schema/reviews");
    const { eq, and, isNull, desc, sql, inArray, asc } = await import("drizzle-orm");

    // Only moderated (approved) reviews are public.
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
<<<<<<< HEAD
        .select({ rating: reviews.rating, count: sql<number>`count(*)::int` })
=======
        .select({
          rating: reviews.rating,
          count: sql<number>`count(*)::int`,
        })
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
        .from(reviews)
        .where(where)
        .groupBy(reviews.rating),
    ]);

    const photos =
      rows.length > 0
        ? await db
            .select({ id: reviewImages.id, reviewId: reviewImages.reviewId, url: reviewImages.url })
            .from(reviewImages)
            .where(
              inArray(
                reviewImages.reviewId,
                rows.map((r) => r.id),
              ),
            )
            .orderBy(asc(reviewImages.sortOrder))
        : [];
    const byReview = new Map<string, { id: string; url: string }[]>();
    for (const p of photos) {
      const list = byReview.get(p.reviewId) ?? [];
      list.push({ id: p.id, url: p.url });
      byReview.set(p.reviewId, list);
    }

    const ratingCounts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of ratingResult) {
      const star = r.rating as 1 | 2 | 3 | 4 | 5;
      if (star >= 1 && star <= 5) ratingCounts[star] = Number(r.count);
    }
    const totalRatings = Object.values(ratingCounts).reduce((a, b) => a + b, 0);
    const weightedSum = (Object.entries(ratingCounts) as [string, number][]).reduce(
      (sum, [star, count]) => sum + Number(star) * count,
      0,
    );

    return {
      reviews: rows.map((r) => ({ ...r, photos: byReview.get(r.id) ?? [] })),
      total: countResult[0]?.count ?? 0,
      avgRating: totalRatings > 0 ? weightedSum / totalRatings : 0,
      ratingCounts,
    };
  });

// ─── submitReview ─────────────────────────────────────────────────────────────

const submitReviewSchema = z.object({
  productId: z.string().min(1).max(160),
  reviewerName: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  rating: z.coerce.number().int().min(1, "Rating is required").max(5),
  title: z.string().max(120).optional().or(z.literal("")),
  body: z.string().trim().min(10, "Review must be at least 10 characters").max(2000),
  /** Base64 image data (validated by content on the server) */
  photos: z
    .array(z.object({ base64: z.string().max(7_500_000, "Each photo must be under 5 MB") }))
    .max(10)
    .default([]),
});

export type SubmitReviewInput = z.input<typeof submitReviewSchema>;

export const submitReview = createServerFn({ method: "POST" })
  .validator(submitReviewSchema)
  .handler(
    async ({
      data,
    }): Promise<{ success: true; message: string } | { success: false; error: string }> => {
      try {
        const { db } = await import("@/lib/db/client");
        const { reviews, reviewImages } = await import("@/lib/db/schema/reviews");
        const { products } = await import("@/lib/db/schema/catalog");
        const { orders, orderItems } = await import("@/lib/db/schema/commerce");
        const { eq, and, isNull, notInArray } = await import("drizzle-orm");
        const { getServerStoreConfig } = await import("@/lib/orders");
        const photosLib = await import("@/lib/review-photos.server");

        const config = await getServerStoreConfig();
        const rules = config.reviews;

        const product = await db
          .select({ id: products.id })
          .from(products)
          .where(and(eq(products.id, data.productId), isNull(products.deletedAt)))
<<<<<<< HEAD
          .then((rows) => rows[0]);
        if (!product) return { success: false, error: "Product not found." };
=======
          .then(rows => rows[0]);
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b

        // Who is reviewing (identity comes from the session, never the form)
        const { readSession } = await import("@/lib/session.server");
        const session = await readSession("customer").catch(() => null);
        const userId = session?.sub ?? null;
        if (rules.requireLogin && !userId) {
          return { success: false, error: "Please sign in to write a review." };
        }

        let isVerifiedPurchase = false;
<<<<<<< HEAD
        if (userId) {
          const purchase = await db
            .select({ id: orders.id })
            .from(orders)
            .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
=======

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
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
            .where(
              and(
                eq(orders.userId, userId),
                eq(orderItems.productId, data.productId),
                notInArray(orders.status, ["cancelled", "refunded"]),
              ),
            )
<<<<<<< HEAD
            .then((rows) => rows[0]);
          isVerifiedPurchase = !!purchase;
=======
            .then(rows => rows[0]);
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b

          const existing = await db
            .select({ id: reviews.id })
            .from(reviews)
            .where(
              and(
                eq(reviews.productId, data.productId),
                eq(reviews.userId, userId),
                isNull(reviews.deletedAt),
              ),
            )
<<<<<<< HEAD
            .then((rows) => rows[0]);
          if (existing) {
            return { success: false, error: "You have already reviewed this product." };
=======
            .then(rows => rows[0]);

          if (existingUser) {
            return {
              success: false,
              error: "You have already reviewed this product recently.",
            };
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
          }
        }
        if (rules.requirePurchase && !isVerifiedPurchase) {
          return { success: false, error: "Only customers who bought this product can review it." };
        }

        // Photos
        if (data.photos.length > 0 && !rules.allowPhotos) {
          return { success: false, error: "Photo uploads are not enabled for reviews." };
        }
        if (data.photos.length > rules.maxPhotos) {
          return { success: false, error: `You can add up to ${rules.maxPhotos} photos.` };
        }
        const checked = photosLib.validatePhotos(data.photos);
        if (!checked.ok) return { success: false, error: checked.error };

        const id = `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const now = new Date().toISOString();
        const status = rules.autoApprove ? "approved" : "pending";
        const stored = await photosLib.storePhotos(id, checked.photos);

        try {
          await db.transaction(async (tx) => {
            await tx.insert(reviews).values({
              id,
              productId: data.productId,
              userId,
              reviewerName: data.reviewerName,
              rating: data.rating,
              title: data.title?.trim() || null,
              body: data.body,
              status,
              isVerifiedPurchase,
              createdAt: now,
              updatedAt: now,
            });
            if (stored.length > 0) {
              await tx.insert(reviewImages).values(
                stored.map((s, i) => ({
                  id: `rimg_${Date.now().toString(36)}${i}${Math.random().toString(36).slice(2, 6)}`,
                  reviewId: id,
                  url: s.url,
                  storageKey: s.key,
                  mimeType: s.mime,
                  sizeBytes: s.size,
                  sortOrder: i,
                  createdAt: now,
                })),
              );
            }
          });
        } catch (err) {
          await photosLib.removeFiles(stored.map((s) => s.key));
          throw err;
        }

        if (status === "approved") await photosLib.recomputeProductRating(data.productId);

        return {
          success: true,
          message:
            status === "approved"
              ? "Thank you! Your review is now live."
              : "Thank you for your review! It will appear after moderation.",
        };
      } catch (err) {
        console.error("[submitReview]", err);
        return { success: false, error: "Failed to submit review. Please try again." };
      }
    },
  );
