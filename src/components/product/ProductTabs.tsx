import * as React from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { RatingStars } from "@/components/shop/RatingStars";
import type { Product, ProductAttribute } from "@/lib/products";

/**
 * PRODUCT TABS — LightMart Product Detail Page
 * ─────────────────────────────────────────────────────────────────────────────
 * Tabbed panel below the product hero containing:
 *   1. Highlights  — marketing bullet points from shortDescription + tags
 *   2. Specs       — attribute table (name/value pairs from product.attributes)
 *   3. Description — full longDescription text
 *   4. Reviews     — star summary + mock review cards (real reviews: future)
 */

type ProductTabsProps = {
  product: Product;
  className?: string;
};

type TabKey = "highlights" | "specs" | "description" | "reviews";

const TAB_LABELS: Record<TabKey, string> = {
  highlights:  "Highlights",
  specs:       "Specifications",
  description: "Description",
  reviews:     "Reviews",
};

export function ProductTabs({ product, className }: ProductTabsProps) {
  const [active, setActive] = React.useState<TabKey>("highlights");

  const tabs: TabKey[] = ["highlights", "specs", "description", "reviews"];

  return (
    <div className={cn("rounded-xl border border-border bg-card overflow-hidden", className)}>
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
        {active === "highlights" && (
          <HighlightsPanel product={product} />
        )}
        {active === "specs" && (
          <SpecsPanel attributes={product.attributes} />
        )}
        {active === "description" && (
          <DescriptionPanel description={product.longDescription} />
        )}
        {active === "reviews" && (
          <ReviewsPanel product={product} />
        )}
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
      <p className="text-sm text-muted-foreground">
        No highlights available for this product.
      </p>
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

function SpecsPanel({ attributes }: { attributes: ProductAttribute[] }) {
  if (attributes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No specifications available for this product.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse" aria-label="Product specifications">
        <tbody>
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
        </tbody>
      </table>
    </div>
  );
}

// ─── Description ─────────────────────────────────────────────────────────────

function DescriptionPanel({ description }: { description: string }) {
  if (!description) {
    return (
      <p className="text-sm text-muted-foreground">
        No description available for this product.
      </p>
    );
  }

  return (
    <div className="prose prose-sm max-w-none text-foreground">
      {description.split("\n").map((paragraph, i) => (
        paragraph.trim() ? (
          <p key={i} className="mb-3 text-sm leading-relaxed text-foreground last:mb-0">
            {paragraph}
          </p>
        ) : null
      ))}
    </div>
  );
}

// ─── Reviews ─────────────────────────────────────────────────────────────────

const MOCK_REVIEWS = [
  {
    id: "r1",
    author: "Aarav S.",
    rating: 5,
    date: "2 weeks ago",
    title: "Excellent quality",
    body: "Very happy with this purchase. Works exactly as described and the build quality is great.",
  },
  {
    id: "r2",
    author: "Priya M.",
    rating: 4,
    date: "1 month ago",
    title: "Good value for money",
    body: "Works well for my needs. Installation was straightforward. Would recommend.",
  },
  {
    id: "r3",
    author: "Bikash K.",
    rating: 4,
    date: "3 months ago",
    title: "Solid product",
    body: "Good build, nice finish, and efficient. Minor packaging issue but product was intact.",
  },
];

function ReviewsPanel({ product }: { product: Product }) {
  // Rating distribution (mock for now)
  const ratingBuckets = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: stars === 5 ? Math.round(product.ratingsCount * 0.55)
         : stars === 4 ? Math.round(product.ratingsCount * 0.28)
         : stars === 3 ? Math.round(product.ratingsCount * 0.10)
         : stars === 2 ? Math.round(product.ratingsCount * 0.04)
         : Math.round(product.ratingsCount * 0.03),
  }));

  return (
    <div className="flex flex-col gap-6">
      {/* Summary */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-8">
        {/* Overall rating */}
        <div className="flex flex-col items-center gap-1 min-w-[100px]">
          <span className="text-5xl font-extrabold text-foreground tabular-nums">
            {product.rating.toFixed(1)}
          </span>
          <RatingStars rating={product.rating} showCount={false} size="md" />
          <span className="text-xs text-muted-foreground">
            {product.ratingsCount.toLocaleString()} ratings
          </span>
        </div>

        {/* Bar breakdown */}
        <div className="flex flex-1 flex-col gap-1.5">
          {ratingBuckets.map(({ stars, count }) => (
            <div key={stars} className="flex items-center gap-2 text-xs">
              <span className="flex items-center gap-0.5 w-5 shrink-0 text-muted-foreground">
                {stars}
                <Star className="size-2.5 fill-star text-star" strokeWidth={0} />
              </span>
              <div className="flex-1 h-1.5 rounded-full bg-border overflow-hidden">
                <div
                  className="h-full rounded-full bg-star"
                  style={{
                    width: product.ratingsCount > 0
                      ? `${(count / product.ratingsCount) * 100}%`
                      : "0%",
                  }}
                />
              </div>
              <span className="w-6 shrink-0 text-right text-muted-foreground tabular-nums">
                {count}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="h-px bg-border" />

      {/* Review cards */}
      <div className="flex flex-col gap-4">
        {MOCK_REVIEWS.map((review) => (
          <article key={review.id} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <div className="grid size-7 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {review.author[0]}
              </div>
              <span className="text-sm font-semibold text-foreground">{review.author}</span>
              <span className="text-xs text-muted-foreground ml-auto">{review.date}</span>
            </div>
            <RatingStars rating={review.rating} showCount={false} size="xs" />
            <p className="text-sm font-semibold text-foreground">{review.title}</p>
            <p className="text-sm text-muted-foreground leading-relaxed">{review.body}</p>
          </article>
        ))}
      </div>

      <p className="text-xs text-muted-foreground text-center">
        Review display is illustrative. Real reviews will load from the database.
      </p>
    </div>
  );
}
