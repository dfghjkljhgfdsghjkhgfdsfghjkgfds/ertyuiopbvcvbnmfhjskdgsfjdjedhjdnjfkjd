import { useNavigate } from "@tanstack/react-router";
import { ShoppingBasket } from "lucide-react";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";

/**
 * CART BUTTON — ADS Wholesaler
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

  const label = isEmpty ? "Open basket" : `Open basket, ${totalQty} item${totalQty === 1 ? "" : "s"}`;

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
        <ShoppingBasket className="size-5.5" strokeWidth={2} />
        {!isEmpty && (
          <span
            key={displayQty}
            aria-hidden="true"
            className={cn(
              "badge-pop absolute -right-0.5 -top-0.5",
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

  // Pill variant — used in desktop header: orange button, "Basket" label, white count badge
  return (
    <button
      type="button"
      onClick={openCart}
      aria-label={label}
      className={cn(
        "flex items-center gap-2.5 rounded-xl bg-primary px-4 py-2.5",
        "text-sm font-bold text-primary-foreground shadow-[var(--shadow-sm)]",
        "transition-all duration-150 hover:bg-primary-hover",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "active:scale-95",
        className,
      )}
    >
      <ShoppingBasket className="size-5 shrink-0" strokeWidth={2} />
      <span>Basket</span>
      {!isEmpty && (
        <span key={displayQty} className="badge-pop grid size-6 min-w-6 place-items-center rounded-full bg-white px-1 text-xs font-extrabold leading-none text-primary tabular-nums">
          {displayQty}
        </span>
      )}
    </button>
  );
}
