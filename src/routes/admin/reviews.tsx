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
});

export const listReviews = createServerFn({ method: "GET" })
  .validator(listReviewsSchema)
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "reviews.view");

    const { db } = await import("@/lib/db/client");
    const { reviews } = await import("@/lib/db/schema/reviews");
    const { products } = await import("@/lib/db/schema/catalog");
    const { eq, desc, sql, or, ilike, and, isNull } = await import("drizzle-orm");

    const conditions = [isNull(reviews.deletedAt)];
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
        productName: products.name,
      })
      .from(reviews)
      .leftJoin(products, eq(reviews.productId, products.id));

    const [rows, countRow] = await Promise.all([
      query.where(where).orderBy(desc(reviews.createdAt)).limit(data.limit).offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(reviews)
        .leftJoin(products, eq(reviews.productId, products.id))
        .where(where)
        .then(rows => rows[0]),
    ]);

    return { rows, total: countRow?.count ?? 0, page: data.page, limit: data.limit };
  });

const moderateReviewSchema = z.object({
  id: z.string(),
  action: z.enum(["approve", "reject", "delete"]),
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
    const { products } = await import("@/lib/db/schema/catalog");
    const { eq, and, sql, isNull } = await import("drizzle-orm");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

    const review = await db.select().from(reviews).where(eq(reviews.id, id)).then(rows => rows[0]);
    if (!review) throw new Error("Review not found");

    if (action === "delete") {
      await db
        .update(reviews)
        .set({ deletedAt: new Date().toISOString() })
        .where(eq(reviews.id, id));
    } else {
      const status = action === "approve" ? "approved" : "rejected";
      await db
        .update(reviews)
        .set({ status, updatedAt: new Date().toISOString() })
        .where(eq(reviews.id, id));
    }

    await writeAuditLog({
      userId: admin.id,
      action: action === "delete" ? "delete" : action === "approve" ? "status_change" : "status_change",
      resource: "reviews",
      resourceId: id,
      newValue: { action },
    });

    // Recalculate product rating
    const approvedReviews = await db
      .select({ rating: reviews.rating })
      .from(reviews)
      .where(
        and(
          eq(reviews.productId, review.productId),
          eq(reviews.status, "approved"),
          isNull(reviews.deletedAt),
        ),
      );

    const count = approvedReviews.length;
    const avgRating = count > 0 ? approvedReviews.reduce((sum, r) => sum + r.rating, 0) / count : 0;

    await db
      .update(products)
      .set({ rating: avgRating, ratingsCount: count })
      .where(eq(products.id, review.productId));

    return { success: true };
  });

const searchSchema = z.object({
  page: z.coerce.number().default(1),
  q: z.string().optional(),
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
  const qc = useQueryClient();
  const LIMIT = 20;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "reviews", page, search],
    queryFn: () => listReviews({ data: { page, limit: LIMIT, search: search || undefined } }),
    staleTime: 30_000,
  });

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  const mutation = useMutation({
    mutationFn: (args: z.infer<typeof moderateReviewSchema>) => moderateReview({ data: args }),
    onSuccess: (_, args) => {
      qc.invalidateQueries({ queryKey: ["admin", "reviews"] });
    },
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
                <div>
                  <p className="text-sm text-foreground truncate">{review.reviewerName}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">{review.title}</p>
                  <p className="text-xs text-muted-foreground line-clamp-1">{review.body}</p>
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
