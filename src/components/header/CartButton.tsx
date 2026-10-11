import { useNavigate } from "@tanstack/react-router";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";

/**
 * CART BUTTON — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Cart icon button with a live item-count badge.
 * Opens the cart page (/cart).
 *
 * Variants:
 *   icon    — icon only, badge overlaid (compact header / mobile)
 *   pill    — icon + count label in a pill (desktop header default)
 *
 * All colours are design tokens — no hard-coded values.
 */

type CartButtonVariant = "icon" | "pill";

type CartButtonProps = {
  variant?: CartButtonVariant;
  className?: string;
};

export function CartButton({ variant = "pill", className }: CartButtonProps) {
  const { totalQty } = useCart();
  const navigate = useNavigate();
  const openCart = () => navigate({ to: "/cart" });

  const isEmpty = totalQty === 0;
  const displayQty = totalQty > 99 ? "99+" : String(totalQty);

  const label = isEmpty ? "Open cart" : `Open cart, ${totalQty} item${totalQty === 1 ? "" : "s"}`;

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={openCart}
        aria-label={label}
        className={cn(
          "relative grid size-10 place-items-center rounded-lg",
          "text-muted-foreground transition-all duration-150",
          "hover:bg-accent hover:text-foreground active:scale-95",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <ShoppingBag className="size-5.5" strokeWidth={2} />
        {!isEmpty && (
          <span
            aria-hidden="true"
            className={cn(
              "absolute -right-0.5 -top-0.5",
              "flex h-5 min-w-5 items-center justify-center rounded-full",
              "bg-primary text-primary-foreground",
              "px-1 text-[10px] font-bold leading-none shadow-sm",
            )}
          >
            {displayQty}
          </span>
        )}
      </button>
    );
  }

  // Pill variant — used in desktop header
  return (
    <button
      type="button"
      onClick={openCart}
      aria-label={label}
      className={cn(
        "flex items-center gap-2 rounded-xl px-3.5 py-2.5",
        "text-sm font-semibold transition-all duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "active:scale-95",
        isEmpty
          ? [
              "bg-secondary border border-border text-foreground",
              "hover:bg-accent hover:border-border/60",
            ]
          : [
              "bg-primary text-primary-foreground shadow-[var(--shadow-sm)]",
              "hover:bg-primary-hover",
            ],
        className,
      )}
    >
      {/* Icon */}
      <ShoppingBag className="size-4.5 shrink-0" strokeWidth={2} />

      {/* Label / count */}
      {isEmpty ? (
        <span>Cart</span>
      ) : (
        <span className="flex items-center gap-1.5">
          <span className="tabular-nums">{displayQty}</span>
          <span className="hidden sm:inline font-normal opacity-80">
            {totalQty === 1 ? "item" : "items"}
          </span>
        </span>
      )}
    </button>
  );
}
