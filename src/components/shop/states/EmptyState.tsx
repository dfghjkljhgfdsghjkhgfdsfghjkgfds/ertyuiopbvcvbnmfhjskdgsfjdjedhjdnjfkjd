import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

/**
 * EMPTY STATE — LightMart Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Used when a list, search, or page section has no content to show.
 * Provides a clear visual with optional icon, message, and action CTA.
 *
 * @example
 *   <EmptyState
 *     icon={<ShoppingBag className="size-10" />}
 *     title="Your cart is empty"
 *     description="Add some products to get started."
 *     actionLabel="Browse products"
 *     actionHref="/shop"
 *   />
 */

type EmptyStateProps = {
  /** Lucide icon node or any SVG */
  icon?: ReactNode;
  title: string;
  description?: string;
  /** Primary CTA button label */
  actionLabel?: string;
  /** Route path for the CTA */
  actionHref?: string;
  /** Callback for the CTA (used instead of actionHref for non-nav actions) */
  onAction?: () => void;
  /** Additional className on the outer wrapper */
  className?: string;
};

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 py-16 px-6 text-center",
        className,
      )}
      role="status"
      aria-label={title}
    >
      {/* Icon */}
      {icon && (
        <div className="grid size-16 place-items-center rounded-2xl bg-muted text-muted-foreground">
          {icon}
        </div>
      )}

      {/* Text */}
      <div className="max-w-xs">
        <p className="text-base font-semibold text-foreground">{title}</p>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{description}</p>
        )}
      </div>

      {/* Action */}
      {actionLabel && (
        actionHref ? (
          <Link
            to={actionHref}
            className="mt-2 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
          >
            {actionLabel}
          </Link>
        ) : onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="mt-2 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
          >
            {actionLabel}
          </button>
        ) : null
      )}
    </div>
  );
}
