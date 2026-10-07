import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Search, MessageSquare, Star, Check, X, Trash2 } from "lucide-react";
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
  status: z.enum(["all", "pending", "approved", "rejected"]).default("all"),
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
<<<<<<< HEAD
    const { users } = await import("@/lib/db/schema/users");
    const { eq, desc, sql, or, ilike, and, isNull, inArray, asc } = await import("drizzle-orm");
=======
    const { eq, desc, sql, or, ilike, and, isNull } = await import("drizzle-orm");
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b

    const conditions = [isNull(reviews.deletedAt)];
    if (data.status !== "all") conditions.push(eq(reviews.status, data.status));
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
      query.where(where).orderBy(desc(reviews.createdAt)).limit(data.limit).offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(reviews)
        .leftJoin(products, eq(reviews.productId, products.id))
        .where(where)
<<<<<<< HEAD
        .then((rows) => rows[0]),
=======
        .then(rows => rows[0]),
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
  action: z.enum(["approve", "reject", "delete"]),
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

<<<<<<< HEAD
    const review = await db
      .select()
      .from(reviews)
      .where(eq(reviews.id, id))
      .then((rows) => rows[0]);
=======
    const review = await db.select().from(reviews).where(eq(reviews.id, id)).then(rows => rows[0]);
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
    } else {
      const status = action === "approve" ? "approved" : "rejected";
      await db
        .update(reviews)
        .set({ status, updatedAt: new Date().toISOString() })
        .where(eq(reviews.id, id));
    }

    await writeAuditLog({
      userId: admin.id,
      action:
        action === "delete" ? "delete" : action === "approve" ? "status_change" : "status_change",
      resource: "reviews",
      resourceId: id,
      oldValue: { status: review.status },
      newValue: { action },
    });

    // Recalculate product rating from approved reviews
    const { recomputeProductRating } = await import("@/lib/review-photos.server");
    await recomputeProductRating(review.productId);

    return { success: true };
  });

const searchSchema = z.object({
  page: z.coerce.number().default(1),
  q: z.string().optional(),
  status: z.enum(["all", "pending", "approved", "rejected"]).optional(),
});

export const Route = createFileRoute("/admin/reviews")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Reviews — LightMart Admin" }] }),
  component: ReviewsPage,
});

function ReviewsPage() {
  const routeSearch = Route.useSearch();
  const [page, setPage] = React.useState(routeSearch.page ?? 1);
  const [search, setSearch] = React.useState(routeSearch.q ?? "");
  const [status, setStatus] = React.useState<"all" | "pending" | "approved" | "rejected">(
    routeSearch.status ?? "pending",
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "reviews"] });
    },
    onError: (e: Error) => alert(e.message),
  });
  const photoMutation = useMutation({
    mutationFn: (id: string) => deleteReviewPhoto({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "reviews"] }),
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-success/10 text-success border-success/20";
      case "rejected":
        return "bg-destructive/10 text-destructive border-destructive/20";
      default:
        return "bg-warning/10 text-warning border-warning/20"; // pending
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Reviews" description={`${data?.total ?? 0} reviews`} />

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
        {(["pending", "approved", "rejected", "all"] as const).map((st) => (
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
            {st}
          </button>
        ))}
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="rounded-xl border border-border bg-card overflow-hidden">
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
                              src={ph.url}
                              alt=""
                              className="size-12 rounded-md border border-border object-cover"
                            />
                          </a>
                          <button
                            type="button"
                            title="Remove this photo"
                            onClick={() => {
                              if (confirm("Remove this photo from the review?"))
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
                  <Badge
                    variant="outline"
                    className={`text-[10px] capitalize ${getStatusColor(review.status)}`}
                  >
                    {review.status}
                  </Badge>
                </div>
                <div className="flex gap-1.5">
                  {review.status !== "approved" && (
                    <button
                      onClick={() => mutation.mutate({ id: review.id, action: "approve" })}
                      disabled={mutation.isPending}
                      className="rounded-lg border border-border p-1.5 hover:bg-success/10 transition-colors"
                      title="Approve"
                    >
                      <Check className="size-3.5 text-success" />
                    </button>
                  )}
                  {review.status !== "rejected" && (
                    <button
                      onClick={() => mutation.mutate({ id: review.id, action: "reject" })}
                      disabled={mutation.isPending}
                      className="rounded-lg border border-border p-1.5 hover:bg-warning/10 transition-colors"
                      title="Reject"
                    >
                      <X className="size-3.5 text-warning" />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (confirm("Are you sure you want to delete this review?")) {
                        mutation.mutate({ id: review.id, action: "delete" });
                      }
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
