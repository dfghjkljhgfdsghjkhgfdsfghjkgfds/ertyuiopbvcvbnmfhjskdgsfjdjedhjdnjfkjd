import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * LOCKED PRICE — shown instead of a price to guests (B2B wholesale rule).
 * Prices are withheld by the server; this is only the call-to-action.
 *
 *   size "block" = full-width button for product cards
 */
export function LockedPrice({
  size = "sm",
  className,
  asButton = true,
}: {
  size?: "sm" | "md" | "lg" | "block";
  className?: string;
  /** false = render a plain span (when already inside a link) */
  asButton?: boolean;
}) {
  const cls = cn(
    "inline-flex items-center justify-center gap-1.5 font-semibold",
    size === "block"
      ? "h-10 w-full rounded-lg border border-border bg-secondary text-[13px] text-foreground"
      : "rounded-full border border-primary/30 bg-brand-soft text-primary",
    size === "sm" && "px-2.5 py-1 text-[11px]",
    size === "md" && "px-3 py-1.5 text-xs",
    size === "lg" && "px-4 py-2 text-sm",
    className,
  );
  const body = (
    <>
      <Lock className={size === "lg" || size === "block" ? "size-3.5" : "size-3"} aria-hidden />
      Register to see price
    </>
  );
  if (!asButton) return <span className={cls}>{body}</span>;
  return (
    <Link
      to="/auth"
      search={{ tab: "register" }}
      onClick={(e) => e.stopPropagation()}
      className={cn(cls, "transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground")}
    >
      {body}
    </Link>
  );
}
