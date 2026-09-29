import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * BUTTON — LightMart Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * All colours reference semantic CSS tokens — never raw values.
 * Changing --primary in styles.css updates every primary button automatically.
 *
 * Variants:
 *   primary    — main CTA, filled brand colour
 *   secondary  — lower-emphasis action, tinted surface
 *   outline    — bordered, transparent background
 *   ghost      — no border, subtle hover
 *   destructive — delete / irreversible actions
 *   link       — inline text action
 *
 * Sizes:
 *   sm  — compact pill (filter chips, inline actions)
 *   md  — default interactive element
 *   lg  — hero CTA buttons
 *   xl  — prominent full-width actions (Add to Cart, Buy Now)
 *   icon — square icon-only button
 */
const buttonVariants = cva(
  // Base — shared across all variants
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold",
    "cursor-pointer select-none",
    "transition-all duration-150 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
    "disabled:pointer-events-none disabled:opacity-40 disabled:cursor-not-allowed",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        /**
         * Primary — brand CTA. Used for "Add to Cart", "Buy Now", main actions.
         * Colour controlled entirely by --primary token in styles.css.
         */
        primary: [
          "bg-primary text-primary-foreground",
          "hover:bg-primary-hover",
          "active:scale-[0.98]",
          "shadow-sm",
        ],

        /**
         * Secondary — for secondary actions. Tinted but not as prominent.
         */
        secondary: [
          "bg-secondary text-secondary-foreground border border-border",
          "hover:bg-accent hover:border-border",
          "active:scale-[0.98]",
        ],

        /**
         * Outline — bordered with transparent background.
         * Used for "View All", sort/filter buttons.
         */
        outline: [
          "bg-card text-foreground border border-border",
          "hover:bg-accent hover:border-primary/30",
          "active:scale-[0.98]",
          "shadow-[var(--shadow-xs)]",
        ],

        /**
         * Ghost — no border or background until hover.
         * Used for icon buttons, nav items, inline actions.
         */
        ghost: [
          "bg-transparent text-foreground",
          "hover:bg-accent hover:text-accent-foreground",
          "active:scale-[0.98]",
        ],

        /**
         * Destructive — delete, remove, irreversible actions.
         */
        destructive: [
          "bg-destructive text-destructive-foreground",
          "hover:bg-destructive/90",
          "active:scale-[0.98]",
          "shadow-sm",
        ],

        /**
         * Link — inline text style. No padding, no background.
         */
        link: [
          "bg-transparent text-primary underline-offset-4",
          "hover:underline",
          "p-0 h-auto",
        ],
      },

      size: {
        /**
         * sm — filter chips, compact inline actions
         */
        sm: "h-8 px-3 text-xs rounded-lg [&_svg]:size-3.5",

        /**
         * md — default button (most UI buttons)
         */
        md: "h-9 px-4 text-sm rounded-lg [&_svg]:size-4",

        /**
         * lg — prominent section CTAs
         */
        lg: "h-11 px-6 text-sm rounded-xl [&_svg]:size-4",

        /**
         * xl — hero actions: "Add to Cart", "Buy Now"
         */
        xl: "h-13 px-8 text-base rounded-xl [&_svg]:size-5",

        /**
         * icon — square, icon-only. Combine with any variant.
         */
        icon: "h-9 w-9 rounded-lg [&_svg]:size-4",

        /**
         * icon-sm — small square icon button
         */
        "icon-sm": "h-7 w-7 rounded-md [&_svg]:size-3.5",

        /**
         * icon-lg — large square icon button
         */
        "icon-lg": "h-11 w-11 rounded-xl [&_svg]:size-5",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render as a child element (e.g. wrap a Link) */
  asChild?: boolean;
  /** Show a loading spinner and disable the button */
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        disabled={loading || props.disabled}
        aria-busy={loading}
        {...props}
      >
        {loading ? (
          <>
            <svg
              className="animate-spin [&_svg]:size-auto"
              style={{ width: "1em", height: "1em" }}
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12" cy="12" r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>
            <span>{children}</span>
          </>
        ) : (
          children
        )}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
