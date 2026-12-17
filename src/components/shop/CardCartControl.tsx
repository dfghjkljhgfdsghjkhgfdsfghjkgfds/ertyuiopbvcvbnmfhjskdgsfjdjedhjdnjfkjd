import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Lock, Minus, Plus, ShoppingCart } from "lucide-react";
import type { Product } from "@/lib/products";
import { cardSearch, isProductOutOfStock } from "@/lib/variants";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";

/**
 * CARD CART CONTROL — the add / quantity control shared by product cards,
 * list rows and the quick-order page.
 *
 *   not in basket → "Add to basket" button
 *   in basket     → [ – ] [ qty ] [ + ] — the number can be typed (e.g. 12 cases)
 *   guest         → "Sign in for price"
 *
 * Products with options (sizes) send the buyer to the product page to choose.
 */

export function useCardCart(product: Product) {
  const { addItem, items, updateQty, removeItem } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const line = items.find((i) => i.product.id === product.id && !i.variant);
  const quantity = items.filter((i) => i.product.id === product.id).reduce((n, i) => n + i.quantity, 0);
  const hasOptions = product.variants.length > 0;
  const soldOut = isProductOutOfStock(product);
  const locked = !user || !!product.priceHidden;

  function add(qty = 1) {
    if (locked) {
      void navigate({ to: "/auth", search: { tab: "register" } as never });
      return;
    }
    if (soldOut) {
      toast.error("This item is out of stock.");
      return;
    }
    if (hasOptions) {
      void navigate({ to: "/product/$id", params: { id: product.id }, search: cardSearch(product) });
      return;
    }
    const wasEmpty = quantity === 0;
    const result = addItem(product, null, qty);
    if (result === "out_of_stock") toast.error("This item is out of stock.");
    else if (result === "max_reached") toast.info("You already have all available stock in your basket.");
    else if (wasEmpty) toast.success("Added to basket");
  }

  function setQty(qty: number) {
    if (!line) return;
    if (qty <= 0) removeItem(product.id, null);
    else updateQty(product.id, null, qty);
  }

  return { line, quantity, hasOptions, soldOut, locked, add, setQty };
}

const stop = (e: React.SyntheticEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

type CardCartControlProps = {
  product: Product;
  /** "full" = full-width (grid cards); "inline" = fixed width (list rows) */
  layout?: "full" | "inline";
  className?: string;
};

export function CardCartControl({ product, layout = "full", className }: CardCartControlProps) {
  const { line, quantity, hasOptions, soldOut, locked, add, setQty } = useCardCart(product);
  const navigate = useNavigate();
  const { user } = useAuth();
  const width = layout === "full" ? "w-full" : "w-36";

  if (!!product.priceHidden && user) {
    // Signed in, but the business account isn't approved yet
    return (
      <p
        className={cn(
          "flex h-9 items-center gap-1.5 text-[13px] font-semibold text-amber-700",
          layout === "full" ? "w-full border-t border-border pt-2" : "",
          className,
        )}
      >
        <Lock className="size-3.5" aria-hidden />
        Awaiting approval
      </p>
    );
  }

  if (locked) {
    return (
      // A button, not a link: cards are already links and <a> can't nest.
      <button
        type="button"
        onClick={(e) => {
          stop(e);
          void navigate({ to: "/auth", search: { tab: "register" } as never });
        }}
        aria-label={`Register to see price for ${product.name}`}
        className={cn(
          "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-primary px-2 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary-hover active:scale-[0.98] sm:text-[13px]",
          width,
          className,
        )}
      >
        Register to see price
      </button>
    );
  }

  if (quantity > 0 && line) {
    return (
      <QtyStepper
        value={line.quantity}
        onChange={setQty}
        label={product.name}
        className={cn(width, className)}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        stop(e);
        add(1);
      }}
      disabled={soldOut}
      aria-label={`Add ${product.name} to basket`}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-primary text-[13px] font-bold text-primary-foreground transition-colors hover:bg-primary-hover active:scale-[0.98] disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground",
        width,
        className,
      )}
    >
      <ShoppingCart className="size-4" />
      {soldOut ? "Out of stock" : hasOptions ? "Choose size" : "Add to basket"}
    </button>
  );
}

type QtyStepperProps = {
  value: number;
  onChange: (qty: number) => void;
  /** Product name, for screen-reader labels */
  label: string;
  className?: string;
};

/** – / typed number / + control. Typing 0 removes the line. */
export function QtyStepper({ value, onChange, label, className }: QtyStepperProps) {
  const [draft, setDraft] = React.useState(String(value));
  React.useEffect(() => setDraft(String(value)), [value]);

  function commit() {
    const n = Number.parseInt(draft, 10);
    if (Number.isNaN(n) || n < 0) setDraft(String(value));
    else if (n !== value) onChange(n);
  }

  return (
    <div
      onClick={stop}
      className={cn(
        "flex h-10 items-stretch overflow-hidden rounded-lg border-2 border-primary bg-card text-primary",
        className,
      )}
    >
      <button
        type="button"
        onClick={(e) => {
          stop(e);
          onChange(value - 1);
        }}
        aria-label={value <= 1 ? `Remove ${label} from basket` : `One less ${label}`}
        className="grid w-9 shrink-0 place-items-center hover:bg-primary/10"
      >
        <Minus className="size-4" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 4))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setDraft(String(value));
            e.currentTarget.blur();
          }
        }}
        onFocus={(e) => e.currentTarget.select()}
        aria-label={`Quantity of ${label} in basket`}
        className="min-w-0 flex-1 bg-transparent text-center text-sm font-bold tabular-nums text-foreground outline-none focus:bg-primary/5"
      />
      <button
        type="button"
        onClick={(e) => {
          stop(e);
          onChange(value + 1);
        }}
        aria-label={`One more ${label}`}
        className="grid w-9 shrink-0 place-items-center hover:bg-primary/10"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
