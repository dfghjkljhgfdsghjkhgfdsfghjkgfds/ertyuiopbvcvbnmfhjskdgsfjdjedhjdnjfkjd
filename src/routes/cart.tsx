import { createFileRoute, Link } from "@tanstack/react-router";
import { ShoppingBag, ArrowLeft } from "lucide-react";
import { useCart } from "@/lib/cart";
import { CartItemRow } from "@/components/cart/CartItemRow";
import { CartSummary } from "@/components/cart/CartSummary";
import { storeConfig } from "@/config/store";
import { cn } from "@/lib/utils";

/**
 * CART PAGE — LightMart (/cart)
 * ─────────────────────────────────────────────────────────────────────────────
 * Full-page cart view. Same data as the CartDrawer but with a wider layout:
 *
 * Desktop:
 *   [← Back]  [Cart heading]
 *   [Item list (2/3 width)]  |  [Order summary sidebar (1/3 width)]
 *
 * Mobile:
 *   [Cart heading]
 *   [Item list, full width]
 *   [Order summary, full width below]
 *
 * The CartDrawer remains available on this page too (openCart() still works).
 */

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: `Cart — ${storeConfig.name}` },
      { name: "description", content: "Review your selected items and proceed to checkout." },
      { property: "og:title", content: `Cart — ${storeConfig.name}` },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { items, totalQty } = useCart();
  const itemLabel = totalQty === 1 ? "1 item" : `${totalQty} items`;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-4 md:px-6 md:pt-6">

      {/* ── Page heading ─────────────────────────────────────────────── */}
      <div className="mb-6 flex items-center gap-3">
        <Link
          to="/shop"
          aria-label="Continue shopping"
          className={cn(
            "grid size-9 place-items-center rounded-lg border border-border",
            "text-muted-foreground hover:bg-accent hover:text-foreground transition-colors",
          )}
        >
          <ArrowLeft className="size-4.5" />
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            Shopping Cart
          </h1>
          {totalQty > 0 && (
            <p className="text-sm text-muted-foreground">{itemLabel}</p>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        /* ── Empty state ──────────────────────────────────────────────── */
        <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
          <div className="grid size-20 place-items-center rounded-2xl bg-muted text-muted-foreground">
            <ShoppingBag className="size-9" strokeWidth={1.5} />
          </div>
          <div className="max-w-xs">
            <p className="text-xl font-bold text-foreground">Your cart is empty</p>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              Looks like you haven't added anything yet. Browse our catalogue to get started.
            </p>
          </div>
          <Link
            to="/shop"
            className={cn(
              "mt-2 rounded-xl bg-primary px-8 py-3",
              "text-base font-bold text-primary-foreground",
              "hover:bg-primary-hover active:scale-[0.98] transition-all shadow-[var(--shadow-sm)]",
            )}
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        /* ── Cart content ─────────────────────────────────────────────── */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">

          {/* Item list */}
          <div className="flex flex-col gap-3">
            {items.map((item) => (
              <CartItemRow
                key={`${item.product.id}::${item.variant?.id ?? "simple"}`}
                item={item}
                compact={false}
              />
            ))}
          </div>

          {/* Order summary sidebar */}
          <div className="lg:sticky lg:top-[120px] lg:self-start">
            <CartSummary variant="page" />
          </div>
        </div>
      )}
    </div>
  );
}
