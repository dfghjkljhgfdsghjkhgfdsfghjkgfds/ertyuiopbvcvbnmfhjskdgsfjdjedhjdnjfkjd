import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * SECTION HEADING — LightMart Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Reusable section title + optional "View all" link for homepage sections,
 * category rows, and any grouped content.
 *
 * @example
 *   <SectionHeading title="Top Products" viewAllHref="/shop" />
 *   <SectionHeading title="New Arrivals" subtitle="Just landed" viewAllHref="/shop" />
 *   <SectionHeading title="Filters" size="sm" />
 */

type SectionHeadingSize = "sm" | "md" | "lg";

type SectionHeadingProps = {
  title: string;
  /** Optional supporting line below the title */
  subtitle?: string;
  /** If set, renders a "View all" / "See more" link */
  viewAllHref?: string;
  /** Custom label for the view-all link. Defaults to "View all →" */
  viewAllLabel?: string;
  size?: SectionHeadingSize;
  /** Extra className on the outer wrapper */
  className?: string;
};

const titleClass: Record<SectionHeadingSize, string> = {
  sm: "text-sm  font-semibold text-foreground",
  md: "text-lg  font-bold    text-foreground tracking-tight",
  lg: "text-2xl font-extrabold text-foreground tracking-tight",
};

const subtitleClass: Record<SectionHeadingSize, string> = {
  sm: "text-xs text-muted-foreground",
  md: "text-sm text-muted-foreground",
  lg: "text-base text-muted-foreground",
};

export function SectionHeading({
  title,
  subtitle,
  viewAllHref,
  viewAllLabel,
  size = "md",
  className,
}: SectionHeadingProps) {
  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      {/* Title + subtitle */}
      <div className="min-w-0">
        <h2 className={titleClass[size]}>{title}</h2>
        {subtitle && (
          <p className={cn("mt-0.5", subtitleClass[size])}>{subtitle}</p>
        )}
      </div>

      {/* View all link */}
      {viewAllHref && (
        <Link
          to={viewAllHref}
          className={cn(
            "flex shrink-0 items-center gap-0.5 font-semibold text-primary",
            "hover:underline underline-offset-2 transition-colors",
            size === "sm" ? "text-xs" : "text-sm",
          )}
        >
          {viewAllLabel ?? "View all"}
          <ChevronRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}
