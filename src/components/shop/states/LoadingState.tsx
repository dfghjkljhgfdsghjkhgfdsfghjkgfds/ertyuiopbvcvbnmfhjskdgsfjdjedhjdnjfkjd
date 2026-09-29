import { cn } from "@/lib/utils";

/**
 * LOADING STATE — LightMart Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Full-section loading indicator for use when a whole page section is loading.
 * For inline loading within buttons use the Button `loading` prop.
 * For product grid loading use <ProductGridSkeleton> from LoadingSkeleton.tsx.
 *
 * @example
 *   <LoadingState />
 *   <LoadingState label="Loading products…" size="lg" />
 */

type LoadingSize = "sm" | "md" | "lg";

type LoadingStateProps = {
  label?: string;
  size?: LoadingSize;
  className?: string;
};

const spinnerSize: Record<LoadingSize, string> = {
  sm: "size-5 border-2",
  md: "size-8 border-[3px]",
  lg: "size-12 border-4",
};

const labelSize: Record<LoadingSize, string> = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
};

export function LoadingState({
  label = "Loading…",
  size = "md",
  className,
}: LoadingStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 py-16 px-6",
        className,
      )}
      role="status"
      aria-label={label}
      aria-live="polite"
    >
      {/* Spinner */}
      <div
        className={cn(
          "rounded-full border-border border-t-primary animate-spin",
          spinnerSize[size],
        )}
        aria-hidden="true"
      />
      {/* Label */}
      <p className={cn("text-muted-foreground font-medium", labelSize[size])}>
        {label}
      </p>
    </div>
  );
}
