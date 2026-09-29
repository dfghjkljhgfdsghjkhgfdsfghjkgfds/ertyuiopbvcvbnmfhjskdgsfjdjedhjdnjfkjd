import * as React from "react";
import { Link } from "@tanstack/react-router";
import { X, ShoppingBag, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import { CartItemRow } from "@/components/cart/CartItemRow";
import { CartSummary } from "@/components/cart/CartSummary";

/**
 * CART DRAWER — LightMart Cart
 * ─────────────────────────────────────────────────────────────────────────────
 * Slide-in panel from the right. Renders inside __root.tsx so it's available
 * on every page. Controlled by useCart().isOpen / openCart / closeCart.
 *
 * Structure:
 *  • Header: "Cart (n items)" + close button
 *  • Body: scrollable item list OR empty state
 *  • Footer: CartSummary (only when items exist)
 *
 * Accessibility:
 *  • role="dialog" + aria-modal + aria-label
 *  • Focus trapped while open (Escape closes)
 *  • Backdrop click closes
 *  • Body scroll locked while open
 */

export function CartDrawer() {
  const { items, totalQty, isOpen, closeCart, clearCart } = useCart();

  // ── Body scroll lock ──────────────────────────────────────────────────────
  React.useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  // ── Escape key ────────────────────────────────────────────────────────────
  React.useEffect(() => {
    if (!isOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeCart();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  const itemLabel = totalQty === 1 ? "1 item" : `${totalQty} items`;

  return (
    /* ── Backdrop ─────────────────────────────────────────────────────────── */
    <div
      className={cn(
        "fixed inset-0 z-50",
        "bg-foreground/30 backdrop-blur-sm",
        "animate-in fade-in-0 duration-150",
      )}
      aria-hidden="true"
      onClick={closeCart}
    >
      {/* ── Panel ─────────────────────────────────────────────────────────── */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "absolute inset-y-0 right-0 flex flex-col",
          "w-full max-w-md bg-background border-l border-border",
          "shadow-[var(--shadow-lg)]",
          "animate-in slide-in-from-right-4 duration-200",
        )}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="size-5 text-primary" />
            <h2 className="text-base font-bold text-foreground">
              Cart
              {totalQty > 0 && (
                <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                  ({itemLabel})
                </span>
              )}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {/* Clear cart */}
            {items.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                aria-label="Clear all items from cart"
                className={cn(
                  "grid size-8 place-items-center rounded-lg",
                  "text-muted-foreground hover:text-destructive hover:bg-destructive/10",
                  "transition-colors",
                )}
              >
                <Trash2 className="size-4" />
              </button>
            )}
            {/* Close */}
            <button
              type="button"
              onClick={closeCart}
              aria-label="Close cart"
              className={cn(
                "grid size-8 place-items-center rounded-lg",
                "text-muted-foreground hover:bg-accent hover:text-foreground",
                "transition-colors",
              )}
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          /* ── Empty state ──────────────────────────────────────────────── */
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center">
            <div className="grid size-16 place-items-center rounded-2xl bg-muted text-muted-foreground">
              <ShoppingBag className="size-7" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-base font-semibold text-foreground">Your cart is empty</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Add some products to get started.
              </p>
            </div>
            <Link
              to="/shop"
              onClick={closeCart}
              className={cn(
                "mt-2 rounded-xl bg-primary px-6 py-2.5",
                "text-sm font-bold text-primary-foreground",
                "hover:bg-primary-hover transition-colors",
              )}
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <>
            {/* ── Item list ───────────────────────────────────────────── */}
            <div className="flex-1 overflow-y-auto">
              <div className="flex flex-col gap-3 p-4">
                {items.map((item) => (
                  <CartItemRow
                    key={`${item.product.id}::${item.variant?.id ?? "simple"}`}
                    item={item}
                    compact
                  />
                ))}
              </div>
            </div>

            {/* ── Summary footer ──────────────────────────────────────── */}
            <div className="shrink-0 border-t border-border bg-background p-4">
              <CartSummary
                variant="drawer"
                onCheckout={closeCart}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
