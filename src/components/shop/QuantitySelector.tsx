import { Minus, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * QUANTITY SELECTOR — LightMart Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * +/- stepper for selecting product quantity in cart rows, product pages,
 * and any quantity-input context.
 *
 * Behaviour:
 *  - Minimum defaults to 1 (configurable via `min`)
 *  - When `showRemove` is true and qty would go below `min`, the minus
 *    button shows a trash icon and calls `onRemove` instead of `onChange`
 *  - Respects `max` to prevent over-ordering (e.g. stock limit)
 *  - Controlled component — parent owns the value
 *
 * Size variants: sm | md | lg
 *
 * @example
 *   <QuantitySelector value={qty} onChange={setQty} />
 *   <QuantitySelector value={qty} max={stock} onChange={setQty} onRemove={removeItem} showRemove />
 */

type QtySize = "sm" | "md" | "lg";

type QuantitySelectorProps = {
  value: number;
  onChange: (newValue: number) => void;
  min?: number;
  max?: number | null;
  /** Show trash icon on the minus button when qty === min */
  showRemove?: boolean;
  /** Called when the remove/trash button is activated */
  onRemove?: () => void;
  size?: QtySize;
  disabled?: boolean;
  className?: string;
};

const sizeConfig: Record<QtySize, { button: string; text: string; icon: string }> = {
  sm: { button: "size-7  rounded-md", text: "w-7  text-xs", icon: "size-3" },
  md: { button: "size-8  rounded-lg", text: "w-9  text-sm", icon: "size-3.5" },
  lg: { button: "size-10 rounded-xl", text: "w-11 text-base", icon: "size-4" },
};

export function QuantitySelector({
  value,
  onChange,
  min = 1,
  max = null,
  showRemove = false,
  onRemove,
  size = "md",
  disabled = false,
  className,
}: QuantitySelectorProps) {
  const cfg = sizeConfig[size];

  const atMin = value <= min;
  const atMax = max !== null && value >= max;

  function decrement() {
    if (disabled) return;
    if (atMin && showRemove) {
      onRemove?.();
      return;
    }
    if (value > min) onChange(value - 1);
  }

  function increment() {
    if (disabled || atMax) return;
    onChange(value + 1);
  }

  const showTrash = showRemove && atMin;

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-xl border border-border bg-card",
        "shadow-[var(--shadow-xs)]",
        disabled && "opacity-50 pointer-events-none",
        className,
      )}
      role="group"
      aria-label="Quantity"
    >
      {/* Decrement / Remove */}
      <button
        type="button"
        onClick={decrement}
        aria-label={showTrash ? "Remove item" : "Decrease quantity"}
        disabled={disabled || (!showRemove && atMin)}
        className={cn(
          cfg.button,
          "grid place-items-center transition-colors",
          showTrash
            ? "text-destructive hover:bg-destructive/10"
            : atMin
              ? "text-muted-foreground cursor-not-allowed"
              : "text-foreground hover:bg-accent",
        )}
      >
        {showTrash ? (
          <Trash2 className={cfg.icon} />
        ) : (
          <Minus className={cfg.icon} strokeWidth={2.5} />
        )}
      </button>

      {/* Value display */}
      <span
        className={cn(
          "grid place-items-center font-semibold text-foreground select-none tabular-nums",
          cfg.text,
        )}
        aria-live="polite"
        aria-atomic="true"
      >
        {value}
      </span>

      {/* Increment */}
      <button
        type="button"
        onClick={increment}
        aria-label="Increase quantity"
        disabled={disabled || atMax}
        className={cn(
          cfg.button,
          "grid place-items-center transition-colors",
          atMax
            ? "text-muted-foreground cursor-not-allowed"
            : "text-foreground hover:bg-accent",
        )}
      >
        <Plus className={cfg.icon} strokeWidth={2.5} />
      </button>
    </div>
  );
}
