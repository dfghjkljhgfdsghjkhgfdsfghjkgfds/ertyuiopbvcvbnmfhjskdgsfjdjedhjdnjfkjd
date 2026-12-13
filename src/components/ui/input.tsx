import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * INPUT — ADS Wholesaler Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Base text input. All colours reference semantic tokens.
 */
const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          // Layout
          "flex h-10 w-full",
          // Shape
          "rounded-lg border border-input bg-card",
          // Typography
          "px-3 py-2 text-sm text-foreground",
          // Placeholder
          "placeholder:text-muted-foreground",
          // Focus
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 focus-visible:border-primary/50",
          // Transitions
          "transition-colors duration-150",
          // File input
          "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
          // Disabled
          "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted",
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
