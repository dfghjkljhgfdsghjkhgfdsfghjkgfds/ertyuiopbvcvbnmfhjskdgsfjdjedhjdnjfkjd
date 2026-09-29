import { Banknote, CreditCard, Smartphone, Wallet, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { getAvailablePaymentMethods } from "@/lib/payments";
import type { PaymentMethodId } from "@/lib/payments";

/**
 * PAYMENT SELECTOR — LightMart Checkout
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders available payment methods as selectable cards.
 * Only methods where `available === true` in payments.ts are shown.
 * Unavailable methods are listed but visually disabled with a "Coming soon" badge.
 *
 * Props:
 *   selected  — currently selected PaymentMethodId
 *   onChange  — called with the new id when user changes selection
 *   disabled  — disable all options (while processing the order)
 */

// ─── Icon registry ─────────────────────────────────────────────────────────────

const iconMap = {
  "banknote":    Banknote,
  "credit-card": CreditCard,
  "smartphone":  Smartphone,
  "wallet":      Wallet,
} as const;

// ─── Component ────────────────────────────────────────────────────────────────

type PaymentSelectorProps = {
  selected:  PaymentMethodId;
  onChange:  (id: PaymentMethodId) => void;
  disabled?: boolean;
  className?: string;
};

// Show all methods — available ones are selectable, unavailable show "Coming soon"
import { paymentMethods } from "@/lib/payments";

export function PaymentSelector({
  selected,
  onChange,
  disabled = false,
  className,
}: PaymentSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Payment method"
      className={cn("flex flex-col gap-3", className)}
    >
      {paymentMethods.map((method) => {
        const Icon      = iconMap[method.icon];
        const isSelected = selected === method.id;
        const isDisabled = disabled || !method.available;

        return (
          <label
            key={method.id}
            className={cn(
              "flex cursor-pointer items-start gap-4 rounded-xl border p-4 transition-all duration-150",
              isSelected
                ? "border-primary bg-primary/5 shadow-[var(--shadow-sm)]"
                : "border-border bg-card hover:border-primary/30 hover:bg-accent/50",
              isDisabled && "cursor-not-allowed opacity-60",
            )}
          >
            <input
              type="radio"
              name="payment_method"
              value={method.id}
              checked={isSelected}
              disabled={isDisabled}
              onChange={() => !isDisabled && onChange(method.id)}
              className="mt-0.5 accent-primary cursor-pointer"
            />

            {/* Icon */}
            <div
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-lg",
                isSelected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
              )}
            >
              <Icon className="size-5" strokeWidth={1.75} />
            </div>

            {/* Label + description */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-foreground">{method.label}</span>
                {!method.available && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                    Coming soon
                  </span>
                )}
                {method.available && isSelected && (
                  <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-bold text-success uppercase tracking-wide">
                    Selected
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                {method.description}
              </p>
            </div>
          </label>
        );
      })}

      {/* Security note */}
      <div className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
        <Lock className="size-3 shrink-0" />
        <span>Your payment information is processed securely.</span>
      </div>
    </div>
  );
}
