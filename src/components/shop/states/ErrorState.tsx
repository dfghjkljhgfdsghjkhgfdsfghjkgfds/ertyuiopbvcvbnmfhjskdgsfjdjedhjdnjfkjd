import { AlertTriangle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * ERROR STATE — ADS Wholesaler Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Displayed when a data fetch or action fails. Provides a clear error message
 * and optional retry button. Never exposes raw error stack traces to users.
 *
 * @example
 *   <ErrorState message="Could not load products." onRetry={refetch} />
 */

type ErrorStateProps = {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
};

export function ErrorState({
  title = "Something went wrong",
  message = "We couldn't load this content. Please try again.",
  onRetry,
  retryLabel = "Try again",
  className,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 py-16 px-6 text-center",
        className,
      )}
      role="alert"
      aria-live="assertive"
    >
      {/* Icon */}
      <div className="grid size-16 place-items-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-7" strokeWidth={1.5} />
      </div>

      {/* Text */}
      <div className="max-w-xs">
        <p className="text-base font-semibold text-foreground">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{message}</p>
      </div>

      {/* Retry */}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={cn(
            "mt-2 inline-flex h-9 items-center gap-2 rounded-lg border border-border",
            "bg-card px-5 text-sm font-semibold text-foreground",
            "hover:bg-accent transition-colors",
          )}
        >
          <RefreshCw className="size-3.5" />
          {retryLabel}
        </button>
      )}
    </div>
  );
}
