import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Search, MessageSquare, Star, Check, X, Trash2, Pin, PinOff } from "lucide-react";
import { toast } from "sonner";
import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { Badge } from "@/components/ui/badge";

const listReviewsSchema = z.object({
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  search: z.string().optional(),
  status: z.enum(["all", "pending", "approved", "rejected", "pinned"]).default("all"),
});

export const listReviews = createServerFn({ method: "GET" })
  .validator(listReviewsSchema)
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "reviews.view");

    const { db } = await import("@/lib/db/client");
    const { reviews, reviewImages } = await import("@/lib/db/schema/reviews");
    const { products } = await import("@/lib/db/schema/catalog");
    const { users } = await import("@/lib/db/schema/users");
    const { eq, desc, sql, or, ilike, and, isNull, inArray, asc } = await import("drizzle-orm");

    const conditions = [isNull(reviews.deletedAt)];
    if (data.status === "pinned") conditions.push(eq(reviews.isPinned, true));
    else if (data.status !== "all") conditions.push(eq(reviews.status, data.status));
    if (data.search) {
      conditions.push(
        or(
          ilike(reviews.reviewerName, `%${data.search}%`),
          ilike(reviews.title, `%${data.search}%`),
          ilike(reviews.body, `%${data.search}%`),
          ilike(products.name, `%${data.search}%`),
        )!,
      );
    }

    const where = and(...conditions);
    const offset = (data.page - 1) * data.limit;

    const query = db
      .select({
        id: reviews.id,
        reviewerName: reviews.reviewerName,
        rating: reviews.rating,
        title: reviews.title,
        body: reviews.body,
        status: reviews.status,
        isPinned: reviews.isPinned,
        createdAt: reviews.createdAt,
        isVerifiedPurchase: reviews.isVerifiedPurchase,
        productId: reviews.productId,
        productName: products.name,
        customerEmail: users.email,
        // Historical reviews may still carry an email typed before it was removed.
        legacyEmail: reviews.reviewerEmail,
      })
      .from(reviews)
      .leftJoin(products, eq(reviews.productId, products.id))
      .leftJoin(users, eq(reviews.userId, users.id));

    const [rows, countRow] = await Promise.all([
      query
        .where(where)
        .orderBy(desc(reviews.isPinned), desc(reviews.pinnedAt), desc(reviews.createdAt))
        .limit(data.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(reviews)
        .leftJoin(products, eq(reviews.productId, products.id))
        .where(where)
        .then((rows) => rows[0]),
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
    return {
      rows: rows.map((r) => ({ ...r, photos: photos.filter((p) => p.reviewId === r.id) })),
      total: countRow?.count ?? 0,
      page: data.page,
      limit: data.limit,
    };
  });

const moderateReviewSchema = z.object({
  id: z.string(),
  // Reviews publish automatically; "approve" re-publishes an old hidden review.
  action: z.enum(["pin", "unpin", "approve", "delete"]),
});

/** Remove one inappropriate photo from a review (file + record). */
export const deleteReviewPhoto = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "reviews.moderate");
    const { db } = await import("@/lib/db/client");
    const { reviewImages } = await import("@/lib/db/schema/reviews");
    const { eq } = await import("drizzle-orm");
    const [row] = await db.delete(reviewImages).where(eq(reviewImages.id, data.id)).returning();
    if (!row) throw new Error("Photo not found");
    const { removeFiles } = await import("@/lib/review-photos.server");
    await removeFiles([row.storageKey]);
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "delete",
      resource: "review_images",
      resourceId: data.id,
      oldValue: { reviewId: row.reviewId, url: row.url },
    });
    return { success: true };
  });

export const moderateReview = createServerFn({ method: "POST" })
  .validator(moderateReviewSchema)
  .handler(async ({ data: { id, action } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    // Fallback to products.update if reviews.moderate doesn't exist, but prompt requested reviews.moderate/delete
    await requirePermission(admin, action === "delete" ? "reviews.delete" : "reviews.moderate");

    const { db } = await import("@/lib/db/client");
    const { reviews } = await import("@/lib/db/schema/reviews");
    const { eq } = await import("drizzle-orm");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

    const review = await db
      .select()
      .from(reviews)
      .where(eq(reviews.id, id))
      .then((rows) => rows[0]);
    if (!review) throw new Error("Review not found");

    if (action === "delete") {
      await db
        .update(reviews)
        .set({ deletedAt: new Date().toISOString() })
        .where(eq(reviews.id, id));
      // Photos of deleted reviews are removed from storage.
      const { reviewImages } = await import("@/lib/db/schema/reviews");
      const imgs = await db.delete(reviewImages).where(eq(reviewImages.reviewId, id)).returning();
      const { removeFiles } = await import("@/lib/review-photos.server");
      await removeFiles(imgs.map((i) => i.storageKey));
    } else if (action === "pin" || action === "unpin") {
      const now = new Date().toISOString();
      await db
        .update(reviews)
        .set(
          action === "pin"
            ? { isPinned: true, pinnedAt: now, status: "approved", updatedAt: now }
            : { isPinned: false, pinnedAt: null, updatedAt: now },
        )
        .where(eq(reviews.id, id));
    } else {
      await db
        .update(reviews)
        .set({ status: "approved", updatedAt: new Date().toISOString() })
        .where(eq(reviews.id, id));
    }

    // Audit + rating recalculation don't depend on each other — run together
    const { recomputeProductRating } = await import("@/lib/review-photos.server");
    const needsRating = action === "delete" || action === "approve";
    await Promise.all([
      writeAuditLog({
        userId: admin.id,
        action: action === "delete" ? "delete" : "update",
        resource: "reviews",
        resourceId: id,
        oldValue: { status: review.status },
        newValue: { action },
      }),
      // Pinning doesn't change the average rating
      needsRating ? recomputeProductRating(review.productId) : Promise.resolve(),
    ]);

    return { success: true };
  });

const searchSchema = z.object({
  page: z.coerce.number().default(1),
  q: z.string().optional(),
  status: z.enum(["all", "pending", "approved", "rejected", "pinned"]).optional(),
});

export const Route = createFileRoute("/admin/reviews")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Reviews — ADS Wholesaler Admin" }] }),
  component: ReviewsPage,
});

function ReviewsPage() {
  const routeSearch = Route.useSearch();
  const [page, setPage] = React.useState(routeSearch.page ?? 1);
  const [search, setSearch] = React.useState(routeSearch.q ?? "");
  const [status, setStatus] = React.useState<"all" | "pinned">(
    routeSearch.status === "pinned" ? "pinned" : "all",
  );
  const qc = useQueryClient();
  const LIMIT = 20;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "reviews", page, search, status],
    queryFn: () =>
      listReviews({ data: { page, limit: LIMIT, search: search || undefined, status } }),
    staleTime: 30_000,
  });

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  const mutation = useMutation({
    mutationFn: (args: z.infer<typeof moderateReviewSchema>) => moderateReview({ data: args }),
    onSuccess: async (_res, vars) => {
      // Update the list right away, then refetch (a refetch racing the write
      // could otherwise bring the old row back).
      type ListData = Awaited<ReturnType<typeof listReviews>>;
      qc.setQueriesData<ListData>({ queryKey: ["admin", "reviews"] }, (old) => {
        if (!old) return old;
        if (vars.action === "delete") {
          return { ...old, rows: old.rows.filter((r) => r.id !== vars.id), total: old.total - 1 };
        }
        return {
          ...old,
          rows: old.rows.map((r) =>
            r.id !== vars.id
              ? r
              : vars.action === "pin"
                ? { ...r, isPinned: true, status: "approved" as const }
                : vars.action === "unpin"
                  ? { ...r, isPinned: false }
                  : { ...r, status: "approved" as const },
          ),
        };
      });
      await qc.cancelQueries({ queryKey: ["admin", "reviews"] });
      void qc.invalidateQueries({ queryKey: ["admin", "reviews"], refetchType: "active" });
      toast.success(
        vars.action === "pin"
          ? "Review pinned to the top"
          : vars.action === "unpin"
            ? "Review unpinned"
            : vars.action === "delete"
              ? "Review deleted"
              : "Review published",
      );
    },
    onError: (e: Error) => toast.error(e.message || "Something went wrong"),
  });
  const photoMutation = useMutation({
    mutationFn: (id: string) => deleteReviewPhoto({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "reviews"] });
      toast.success("Photo removed");
    },
    onError: (e: Error) => toast.error(e.message || "Couldn't remove the photo"),
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Reviews"
        description={`${data?.total ?? 0} reviews · Reviews go live as soon as customers post them. Pin the best ones to show them first, or delete unwanted ones.`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search reviews or products..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        {(["all", "pinned"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatus(st);
              setPage(1);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
              status === st
                ? "bg-primary text-primary-foreground"
                : "border border-border hover:bg-accent"
            }`}
          >
            {st === "all" ? "All reviews" : "📌 Pinned"}
          </button>
        ))}
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      {/* Scrolls sideways on phones instead of cutting off columns */}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-[1.5fr_1fr_2fr_80px_80px_100px] gap-3 px-4 py-2.5 border-b border-border bg-muted/40 items-center">
            {["Product", "Reviewer", "Review", "Rating", "Status", "Actions"].map((h) => (
              <span
                key={h}
                className="text-xs font-semibold text-muted-foreground uppercase tracking-wide"
              >
                {h}
              </span>
            ))}
          </div>

          {isLoading ? (
            <div className="p-4">
              <AdminTableSkeleton rows={8} cols={6} />
            </div>
          ) : !data || data.rows.length === 0 ? (
            <AdminEmptyState
              title="No reviews found"
              description="Wait for customers to leave reviews."
              icon={MessageSquare}
            />
          ) : (
            <div className="divide-y divide-border">
              {data.rows.map((review) => (
                <div
                  key={review.id}
                  className="grid grid-cols-[1.5fr_1fr_2fr_80px_80px_100px] gap-3 px-4 py-3 items-center hover:bg-accent/20 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground truncate">
                      {review.productName}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-foreground truncate">{review.reviewerName}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {review.customerEmail ?? review.legacyEmail ?? "Guest"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(review.createdAt).toLocaleDateString()}
                      {review.isVerifiedPurchase && (
                        <span className="ml-1 text-success">· Verified buyer</span>
                      )}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{review.title}</p>
                    <p className="text-xs text-muted-foreground line-clamp-3">{review.body}</p>
                    {review.photos.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {review.photos.map((ph) => (
                          <div key={ph.id} className="group relative">
                            <a href={ph.url} target="_blank" rel="noreferrer">
                              <img
                                src={imgUrl(ph.url, 120)}
                                alt=""
                                className="size-12 rounded-md border border-border object-cover"
                              />
                            </a>
                            <button
                              type="button"
                              title="Remove this photo"
                              onClick={async () => {
                                if (
                                  await confirmAction({
                                    title: "Remove this photo?",
                                    description:
                                      "The photo will be removed from the review and deleted from storage.",
                                    confirmLabel: "Remove photo",
                                  })
                                )
                                  photoMutation.mutate(ph.id);
                              }}
                              className="absolute -right-1 -top-1 hidden rounded-full bg-destructive p-0.5 text-white group-hover:block"
                            >
                              <X className="size-2.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-medium">{review.rating}</span>
                    <Star className="size-3.5 fill-warning text-warning" />
                  </div>
                  <div>
                    {review.isPinned ? (
                      <Badge
                        variant="outline"
                        className="border-amber-300 bg-amber-50 text-[10px] text-amber-700"
                      >
                        📌 Pinned
                      </Badge>
                    ) : review.status === "approved" ? (
                      <Badge
                        variant="outline"
                        className="border-success/20 bg-success/10 text-[10px] text-success"
                      >
                        Live
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] text-muted-foreground">
                        Hidden
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    {review.status !== "approved" && !review.isPinned && (
                      <button
                        onClick={() => mutation.mutate({ id: review.id, action: "approve" })}
                        disabled={mutation.isPending}
                        className="rounded-lg border border-border p-1.5 hover:bg-success/10 transition-colors"
                        title="Publish (show on the website)"
                      >
                        <Check className="size-3.5 text-success" />
                      </button>
                    )}
                    <button
                      onClick={() =>
                        mutation.mutate({
                          id: review.id,
                          action: review.isPinned ? "unpin" : "pin",
                        })
                      }
                      disabled={mutation.isPending}
                      className={`rounded-lg border p-1.5 transition-colors ${
                        review.isPinned
                          ? "border-amber-300 bg-amber-50 hover:bg-amber-100"
                          : "border-border hover:bg-amber-50"
                      }`}
                      title={
                        review.isPinned
                          ? "Unpin (stop showing it first)"
                          : "Pin to the top of this product's reviews"
                      }
                    >
                      {review.isPinned ? (
                        <PinOff className="size-3.5 text-amber-600" />
                      ) : (
                        <Pin className="size-3.5 text-amber-600" />
                      )}
                    </button>
                    <button
                      onClick={async () => {
                        if (
                          await confirmAction({
                            title: "Delete this review?",
                            itemName:
                              review.title || review.body?.slice(0, 80) || review.reviewerName,
                            description: `By ${review.reviewerName} on ${review.productName ?? "a product"}. The review and its photos will be removed from the website. This can't be undone.`,
                            confirmLabel: "Delete review",
                          })
                        )
                          mutation.mutate({ id: review.id, action: "delete" });
                      }}
                      disabled={mutation.isPending}
                      className="rounded-lg border border-border p-1.5 hover:bg-destructive/10 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, data?.total ?? 0)} of{" "}
            {data?.total ?? 0}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= totalPages}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
