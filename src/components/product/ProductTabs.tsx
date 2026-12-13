import { formatWeight } from "@/lib/fulfilment";
import { isHtml, sanitizeHtml, textToHtml } from "@shared/utils/sanitize-html";
import * as React from "react";
import { Star, Loader2, CheckCircle2, ImagePlus, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useStoreConfig } from "@/providers/StoreProvider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { RatingStars } from "@/components/shop/RatingStars";
import { useAuth } from "@/providers/AuthProvider";
import type { Product, ProductAttribute } from "@/lib/products";
import { getMyReviewEligibility, getProductReviews, submitReview } from "@/lib/reviews.server";
import type { PublicReview, GetReviewsResult } from "@/lib/reviews.server";

/**
 * PRODUCT TABS — ADS Wholesaler Product Detail Page
 * ─────────────────────────────────────────────────────────────────────────────
 * Tabbed panel below the product hero containing:
 *   1. Highlights  — marketing bullet points from shortDescription + tags
 *   2. Specs       — attribute table (name/value pairs from product.attributes)
 *   3. Description — full longDescription text
 *   4. Reviews     — star summary + mock review cards (real reviews: future)
 */

type ProductTabsProps = {
  product: Product;
  specifications?: ProductSpecification[];
  className?: string;
};

type ProductSpecification = {
  id: string;
  groupName: string;
  label: string;
  value: string;
  sortOrder: number;
};

type TabKey = "highlights" | "specs" | "description" | "reviews";

const TAB_LABELS: Record<TabKey, string> = {
  highlights: "Highlights",
  specs: "Specifications",
  description: "Description",
  reviews: "Reviews",
};

export function ProductTabs({ product, specifications = [], className }: ProductTabsProps) {
  const [active, setActive] = React.useState<TabKey>("highlights");

  // "Write a review" links from My Orders land on /product/:id#reviews
  React.useEffect(() => {
    if (window.location.hash !== "#reviews") return;
    setActive("reviews");
    requestAnimationFrame(() =>
      document.getElementById("product-details")?.scrollIntoView({ behavior: "smooth" }),
    );
  }, [product.id]);

  const tabs: TabKey[] = ["highlights", "reviews", "description", "specs"];

  return (
    <div
      id="product-details"
      className={cn("rounded-xl border border-border bg-card overflow-hidden", className)}
    >
      {/* Tab bar */}
      <div
        role="tablist"
        aria-label="Product information"
        className="flex overflow-x-auto scrollbar-hide border-b border-border"
      >
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={active === tab}
            aria-controls={`tabpanel-${tab}`}
            onClick={() => setActive(tab)}
            className={cn(
              "shrink-0 px-5 py-3.5 text-sm font-semibold transition-all whitespace-nowrap",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
              "border-b-2",
              active === tab
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border",
            )}
          >
            {TAB_LABELS[tab]}
          </button>
        ))}
      </div>

      {/* Tab panels */}
      <div className="p-5 md:p-6">
        {active === "highlights" && <HighlightsPanel product={product} />}
        {active === "specs" && (
          <SpecsPanel
            attributes={product.attributes}
            specifications={specifications}
            extra={[
              product.shipping.weightKg
                ? { name: "Shipping weight", value: formatWeight(product.shipping.weightKg) }
                : null,
              product.shipping.packageWeightKg
                ? {
                    name: "Shipping weight (whole case)",
                    value: formatWeight(product.shipping.packageWeightKg),
                  }
                : null,
            ].filter((x): x is { name: string; value: string } => !!x)}
          />
        )}
        {active === "description" && <DescriptionPanel description={product.longDescription} />}
        {active === "reviews" && <ReviewsPanel product={product} />}
      </div>
    </div>
  );
}

// ─── Highlights ───────────────────────────────────────────────────────────────

function HighlightsPanel({ product }: { product: Product }) {
  // Build bullet points from shortDescription (sentence splitting) + tags
  const bullets: string[] = [];

  if (product.shortDescription) {
    // Split on ". " or "," to create bullets
    const sentences = product.shortDescription
      .split(/\.\s+|,\s+/)
      .map((s) => s.replace(/\.$/, "").trim())
      .filter(Boolean);
    bullets.push(...sentences);
  }

  // Add attribute-based highlights
  for (const attr of product.attributes) {
    for (const opt of attr.options) {
      if (opt.label) {
        bullets.push(`${attr.name}: ${opt.label}`);
      }
      // Only show first option per attribute as highlight
      break;
    }
  }

  if (bullets.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No highlights available for this product.</p>
    );
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {bullets.map((b, i) => (
        <li key={i} className="flex items-start gap-2.5 text-sm text-foreground">
          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          {b}
        </li>
      ))}
    </ul>
  );
}

// ─── Specifications ───────────────────────────────────────────────────────────

function SpecsPanel({
  attributes,
  specifications,
  extra = [],
}: {
  attributes: ProductAttribute[];
  specifications: ProductSpecification[];
  extra?: { name: string; value: string }[];
}) {
  if (attributes.length === 0 && specifications.length === 0 && extra.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No specifications available for this product.</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse" aria-label="Product specifications">
        <tbody>
          {specifications.map((spec, index) => {
            const showGroup = index === 0 || specifications[index - 1]?.groupName !== spec.groupName;
            return (
              <React.Fragment key={spec.id}>
                {showGroup && <tr className="border-b border-border bg-muted/60"><th colSpan={2} scope="colgroup" className="px-4 py-2 text-left text-xs font-bold uppercase tracking-wide text-foreground">{spec.groupName || "General"}</th></tr>}
                <tr className="border-b border-border last:border-0 even:bg-secondary/40"><th scope="row" className="w-1/3 px-4 py-3 text-left font-semibold text-foreground align-top">{spec.label}</th><td className="px-4 py-3 text-muted-foreground">{spec.value}</td></tr>
              </React.Fragment>
            );
          })}
          {attributes.map((attr) => (
            <tr
              key={attr.slug}
              className="border-b border-border last:border-0 even:bg-secondary/40"
            >
              <th
                scope="row"
                className="px-4 py-3 text-left font-semibold text-foreground w-1/3 align-top"
              >
                {attr.name}
              </th>
              <td className="px-4 py-3 text-muted-foreground">
                {attr.options.map((o) => o.label).join(", ")}
              </td>
            </tr>
          ))}
          {extra.map((row) => (
            <tr
              key={row.name}
              className="border-b border-border last:border-0 even:bg-secondary/40"
            >
              <th
                scope="row"
                className="px-4 py-3 text-left font-semibold text-foreground w-1/3 align-top"
              >
                {row.name}
              </th>
              <td className="px-4 py-3 text-muted-foreground">{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Description ─────────────────────────────────────────────────────────────

function DescriptionPanel({ description }: { description: string }) {
  // Rich HTML from the admin editor (sanitized again here); older plain-text
  // descriptions are turned into paragraphs.
  const html = React.useMemo(
    () =>
      description
        ? isHtml(description)
          ? sanitizeHtml(description)
          : textToHtml(description)
        : "",
    [description],
  );
  if (!html) {
    return (
      <p className="text-sm text-muted-foreground">No description available for this product.</p>
    );
  }
  return (
    <div
      className="rich-text text-sm text-foreground md:text-[15px]"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

// ─── Reviews ─────────────────────────────────────────────────────────────────

// ── Submit form schema (mirrors server-side but client-friendly messages) ──
const reviewFormSchema = z.object({
  reviewerName: z.string().min(2, "Name must be at least 2 characters").max(80),
  rating: z.coerce.number().int().min(1, "Please select a rating").max(5),
  title: z.string().max(120).optional().or(z.literal("")),
  body: z.string().min(10, "Review must be at least 10 characters").max(2000),
});
type ReviewFormValues = z.infer<typeof reviewFormSchema>;

/**
 * Shrink a photo in the browser before upload (max 1600px, JPEG/WEBP) — faster
 * uploads and strips EXIF data such as GPS location. The server still checks
 * the actual bytes.
 */
async function compressPhoto(file: File): Promise<{ base64: string; preview: string }> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Only JPG, PNG or WEBP photos");
  if (file.size > 15 * 1024 * 1024) throw new Error("Photo is too large");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL(file.type === "image/png" ? "image/webp" : "image/jpeg", 0.85);
  return { base64: dataUrl.slice(dataUrl.indexOf(",") + 1), preview: dataUrl };
}

function ReviewsPanel({ product }: { product: Product }) {
  const { user } = useAuth();
  const config = useStoreConfig();
  const rules = config.reviews;
  const [photos, setPhotos] = React.useState<{ base64: string; preview: string }[]>([]);
  const qc = useQueryClient();
  const [page, setPage] = React.useState(1);
  const [starFilter, setStarFilter] = React.useState<1 | 2 | 3 | 4 | 5 | null>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const [showForm, setShowForm] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const LIMIT = 5;

  // ── Fetch approved reviews ──────────────────────────────────────────────
  const { data, isLoading, isError } = useQuery<GetReviewsResult>({
    queryKey: ["reviews", product.id, page, starFilter],
    queryFn: () =>
      getProductReviews({
        data: {
          productId: product.id,
          page,
          limit: LIMIT,
          ...(starFilter ? { rating: starFilter } : {}),
        },
      }),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  // ── Can this shopper review? (delivered buyers only) ───────────────────
  const { data: eligibility } = useQuery({
    queryKey: ["review-eligibility", product.id, user?.id ?? null],
    queryFn: () => getMyReviewEligibility({ data: { productId: product.id } }),
    enabled: !!user,
    staleTime: 60_000,
  });

  // ── Submit mutation ─────────────────────────────────────────────────────
  const mutation = useMutation({
    mutationFn: (values: ReviewFormValues) =>
      submitReview({
        data: {
          productId: product.id,
          reviewerName: values.reviewerName,
          rating: values.rating,
          title: values.title ?? "",
          body: values.body,
          photos: photos.map((p) => ({ base64: p.base64 })),
        },
      }),
    onSuccess: (result) => {
      if (result.success) {
        toast.success(result.message);
        setSubmitted(true);
        setShowForm(false);
        setPhotos([]);
        qc.invalidateQueries({ queryKey: ["reviews", product.id] });
      } else {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Failed to submit review. Please try again."),
  });

  // ── Form ────────────────────────────────────────────────────────────────
  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: {
      reviewerName: user?.name ?? "",
      rating: 0,
      title: "",
      body: "",
    },
  });

  // Pre-fill the display name when the user logs in
  React.useEffect(() => {
    if (user) form.setValue("reviewerName", user.name);
  }, [user, form]);

  // ── Rating summary values ───────────────────────────────────────────────
  const counts = data?.ratingCounts ?? { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const totalReviews = data?.total ?? 0;
  const avgRating = data?.avgRating ?? 0;
  const totalPages = Math.ceil((data?.matching ?? totalReviews) / LIMIT);

  function pickStars(stars: 1 | 2 | 3 | 4 | 5) {
    setStarFilter((cur) => (cur === stars ? null : stars));
    setPage(1);
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* ── Rating summary ─────────────────────────────────────────────── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-8">
        <div className="flex flex-col items-center gap-1 min-w-[100px]">
          <span className="text-5xl font-extrabold text-foreground tabular-nums">
            {totalReviews > 0 ? avgRating.toFixed(1) : "—"}
          </span>
          <RatingStars rating={avgRating} showCount={false} size="md" />
          <span className="text-xs text-muted-foreground">
            {totalReviews > 0
              ? `${totalReviews.toLocaleString()} review${totalReviews !== 1 ? "s" : ""}`
              : "No reviews yet"}
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-1.5">
          {([5, 4, 3, 2, 1] as const).map((stars) => {
            const count = counts[stars] ?? 0;
            const selected = starFilter === stars;
            return (
              <button
                key={stars}
                type="button"
                onClick={() => pickStars(stars)}
                disabled={count === 0 && !selected}
                aria-pressed={selected}
                title={
                  count === 0
                    ? `No ${stars}-star reviews`
                    : selected
                      ? "Show all reviews"
                      : `Show ${stars}-star reviews`
                }
                className={cn(
                  "flex items-center gap-2 rounded-md px-1.5 py-1 text-xs transition-colors",
                  "enabled:hover:bg-accent disabled:cursor-default disabled:opacity-50",
                  selected && "bg-primary/10 ring-1 ring-primary/40",
                )}
              >
                <span className="flex items-center gap-0.5 w-5 shrink-0 text-muted-foreground">
                  {stars}
                  <Star className="size-2.5 fill-star text-star" strokeWidth={0} />
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-border overflow-hidden">
                  <div
                    className="h-full rounded-full bg-star transition-all duration-300"
                    style={{ width: totalReviews > 0 ? `${(count / totalReviews) * 100}%` : "0%" }}
                  />
                </div>
                <span className="w-6 shrink-0 text-right text-muted-foreground tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-border" />

      {/* ── Write a review CTA ─────────────────────────────────────────── */}
      {submitted ? (
        <div className="flex items-center gap-2 rounded-lg bg-success/10 border border-success/20 px-4 py-3 text-sm text-success font-medium">
          <CheckCircle2 className="size-4 shrink-0" />
          Your review has been published. Thank you!
        </div>
      ) : !user ? (
        <p className="text-sm text-muted-foreground">
          <Link
            to="/auth"
            search={{ tab: "login", redirect: undefined }}
            className="font-semibold text-primary hover:underline"
          >
            Sign in
          </Link>{" "}
          to write a review. Only verified buyers whose order has been delivered can review.
        </p>
      ) : eligibility === undefined ? null : eligibility === "already_reviewed" ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2 className="size-4 shrink-0 text-success" />
          You've already reviewed this product. Thank you!
        </p>
      ) : eligibility !== "eligible" ? (
        <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          Only verified buyers can review. You can write a review once your order of this product
          has been <b className="text-foreground">delivered</b>.
        </p>
      ) : !showForm ? (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="self-start rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground hover:bg-accent transition-colors"
        >
          Write a Review
        </button>
      ) : (
        <ReviewForm
          form={form}
          photos={photos}
          setPhotos={setPhotos}
          allowPhotos={rules.allowPhotos}
          maxPhotos={rules.maxPhotos}
          autoApprove={rules.autoApprove}
          isPending={mutation.isPending}
          onSubmit={form.handleSubmit((v) => mutation.mutate(v))}
          onCancel={() => {
            setShowForm(false);
            setPhotos([]);
            form.reset();
          }}
        />
      )}

      {/* ── Review list ────────────────────────────────────────────────── */}
      <div ref={listRef} className="scroll-mt-28" />
      {starFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
          <span className="flex items-center gap-1 font-medium text-foreground">
            Showing {counts[starFilter] ?? 0} review{(counts[starFilter] ?? 0) === 1 ? "" : "s"}{" "}
            with {starFilter}
            <Star className="size-3.5 fill-star text-star" strokeWidth={0} />
          </span>
          <button
            type="button"
            onClick={() => {
              setStarFilter(null);
              setPage(1);
            }}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Show all reviews
          </button>
        </div>
      )}
      {isLoading ? (
        <ReviewsSkeleton />
      ) : isError ? (
        <p className="text-sm text-destructive text-center py-4">
          Failed to load reviews. Please refresh the page.
        </p>
      ) : !data || data.reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">
          {starFilter
            ? `No ${starFilter}-star reviews yet.`
            : "No reviews yet — be the first to review this product!"}
        </p>
      ) : (
        <>
          <div className="flex flex-col divide-y divide-border">
            {data.reviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-40 hover:bg-accent transition-colors"
              >
                Previous
              </button>
              <span className="text-xs text-muted-foreground">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-40 hover:bg-accent transition-colors"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── ReviewCard ───────────────────────────────────────────────────────────────

function ReviewCard({ review }: { review: PublicReview }) {
  const initials = review.reviewerName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const relativeDate = React.useMemo(() => {
    const diff = Date.now() - new Date(review.createdAt).getTime();
    const days = Math.floor(diff / 86_400_000);
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days} days ago`;
    if (days < 30) return `${Math.floor(days / 7)} week${Math.floor(days / 7) > 1 ? "s" : ""} ago`;
    if (days < 365)
      return `${Math.floor(days / 30)} month${Math.floor(days / 30) > 1 ? "s" : ""} ago`;
    return `${Math.floor(days / 365)} year${Math.floor(days / 365) > 1 ? "s" : ""} ago`;
  }, [review.createdAt]);

  return (
    <article className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div className="flex items-center gap-2">
        <div className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
          {initials}
        </div>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-foreground">{review.reviewerName}</span>
            {review.isVerifiedPurchase && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-success bg-success/10 rounded px-1.5 py-0.5">
                <CheckCircle2 className="size-2.5" /> Verified Purchase
              </span>
            )}
            {review.isPinned && (
              <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                ★ Top review
              </span>
            )}
          </div>
          <span className="text-xs text-muted-foreground">{relativeDate}</span>
        </div>
      </div>
      <RatingStars rating={review.rating} showCount={false} size="xs" />
      {review.title && <p className="text-sm font-semibold text-foreground">{review.title}</p>}
      {review.body && (
        <p className="text-sm text-muted-foreground leading-relaxed">{review.body}</p>
      )}
      {review.photos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {review.photos.map((p) => (
            <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="block">
              <img
                src={p.url}
                alt="Customer photo"
                loading="lazy"
                className="size-20 rounded-lg border border-border bg-muted object-cover"
              />
            </a>
          ))}
        </div>
      )}
    </article>
  );
}

// ─── ReviewForm ───────────────────────────────────────────────────────────────

type ReviewPhoto = { base64: string; preview: string };

type ReviewFormProps = {
  form: ReturnType<typeof useForm<ReviewFormValues>>;
  photos: ReviewPhoto[];
  setPhotos: React.Dispatch<React.SetStateAction<ReviewPhoto[]>>;
  allowPhotos: boolean;
  maxPhotos: number;
  autoApprove: boolean;
  isPending: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
};

function ReviewForm({
  form,
  photos,
  setPhotos,
  allowPhotos,
  maxPhotos,
  autoApprove,
  isPending,
  onSubmit,
  onCancel,
}: ReviewFormProps) {
  const [processing, setProcessing] = React.useState(false);
  async function addFiles(files: FileList | null) {
    if (!files) return;
    const room = maxPhotos - photos.length;
    const picked = Array.from(files).slice(0, Math.max(0, room));
    if (files.length > room) toast.error(`You can add up to ${maxPhotos} photos.`);
    setProcessing(true);
    try {
      for (const f of picked) {
        try {
          const p = await compressPhoto(f);
          setPhotos((list) => (list.length < maxPhotos ? [...list, p] : list));
        } catch (err) {
          toast.error(`${f.name}: ${(err as Error).message}`);
        }
      }
    } finally {
      setProcessing(false);
    }
  }
  const {
    register,
    formState: { errors },
    watch,
    setValue,
  } = form;
  const selectedRating = watch("rating");

  const inputCls = (hasError: boolean) =>
    cn(
      "w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors",
      "focus:ring-2 focus:ring-ring focus:border-ring placeholder:text-muted-foreground",
      hasError ? "border-destructive" : "border-border",
    );

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border border-border bg-muted/30 p-4 flex flex-col gap-4"
      aria-label="Write a review"
    >
      <h3 className="text-sm font-bold text-foreground">Write a Review</h3>

      {/* Star picker */}
      <div className="flex flex-col gap-1">
        <label className="text-sm font-semibold text-foreground">
          Rating <span className="text-destructive">*</span>
        </label>
        <div className="flex gap-1" role="group" aria-label="Select star rating">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              aria-label={`${star} star${star > 1 ? "s" : ""}`}
              onClick={() => setValue("rating", star, { shouldValidate: true })}
              className="p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
            >
              <Star
                className={cn(
                  "size-6 transition-colors",
                  star <= selectedRating
                    ? "fill-star text-star"
                    : "fill-muted text-border hover:fill-star/40",
                )}
                strokeWidth={star <= selectedRating ? 0 : 1.5}
              />
            </button>
          ))}
        </div>
        {errors.rating && <p className="text-xs text-destructive">{errors.rating.message}</p>}
      </div>

      {/* Display name */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-semibold text-foreground">
            Name <span className="text-destructive">*</span>
          </label>
          <input
            {...register("reviewerName")}
            placeholder="Your name"
            className={inputCls(!!errors.reviewerName)}
          />
          {errors.reviewerName && (
            <p className="text-xs text-destructive">{errors.reviewerName.message}</p>
          )}
        </div>
      </div>

      {/* Title */}
      <div className="flex flex-col gap-1">
        <label className="text-sm font-semibold text-foreground">Review Title (optional)</label>
        <input
          {...register("title")}
          placeholder="Summarise your experience"
          className={inputCls(!!errors.title)}
        />
      </div>

      {/* Body */}
      <div className="flex flex-col gap-1">
        <label className="text-sm font-semibold text-foreground">
          Review <span className="text-destructive">*</span>
        </label>
        <textarea
          {...register("body")}
          rows={4}
          placeholder="What did you like or dislike? How was the quality?"
          className={cn(inputCls(!!errors.body), "resize-none")}
        />
        {errors.body && <p className="text-xs text-destructive">{errors.body.message}</p>}
      </div>

      {/* Photos */}
      {allowPhotos && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-foreground">
            Photos{" "}
            <span className="font-normal text-muted-foreground">(optional, up to {maxPhotos})</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {photos.map((p, i) => (
              <div key={i} className="relative">
                <img
                  src={p.preview}
                  alt=""
                  className="size-20 rounded-lg border border-border object-cover"
                />
                <button
                  type="button"
                  aria-label="Remove photo"
                  onClick={() => setPhotos((list) => list.filter((_, j) => j !== i))}
                  className="absolute -right-1.5 -top-1.5 rounded-full bg-destructive p-0.5 text-destructive-foreground"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
            {photos.length < maxPhotos && (
              <label className="grid size-20 cursor-pointer place-items-center rounded-lg border-2 border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary">
                {processing ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <ImagePlus className="size-5" />
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    void addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">JPG, PNG or WEBP.</p>
        </div>
      )}

      <p className="text-xs text-muted-foreground">Your review will be published right away.</p>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-lg border border-border py-2.5 text-sm font-medium hover:bg-accent transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending || processing}
          className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
        >
          {isPending && <Loader2 className="size-4 animate-spin" />}
          Submit Review
        </button>
      </div>
    </form>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function ReviewsSkeleton() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col gap-2 py-4 border-t border-border first:border-0">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-full bg-muted" />
            <div className="flex flex-col gap-1">
              <div className="h-3 w-24 rounded bg-muted" />
              <div className="h-2.5 w-16 rounded bg-muted" />
            </div>
          </div>
          <div className="h-3 w-20 rounded bg-muted" />
          <div className="h-3 w-full rounded bg-muted" />
          <div className="h-3 w-4/5 rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}
