import { cn } from "@/lib/utils";
import type { ProductAttribute, AttributeOption } from "@/lib/products";

/**
 * PRODUCT VARIANT SELECTOR — LightMart Product Detail Page
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders interactive attribute pickers for each product attribute.
 *
 * Attribute rendering rules:
 *   • If option has a `swatch` (hex colour) → render a colour circle
 *   • Otherwise → render a text pill button
 *
 * Behaviour:
 *   • Each attribute group is independent — user picks one option per group
 *   • Selected value shown with primary ring + active bg
 *   • Invalid (touched but nothing selected) groups show a red message
 *   • Parent controls the `selections` map (attributeSlug → selectedValue)
 *
 * @example
 *   <ProductVariantSelector
 *     attributes={product.attributes}
 *     selections={selections}
 *     touched={touched}
 *     onSelect={(slug, value) => setSelections(s => ({ ...s, [slug]: value }))}
 *   />
 */

type ProductVariantSelectorProps = {
  attributes: ProductAttribute[];
  /** Map of attributeSlug → currently selected option value */
  selections: Record<string, string>;
  /** Set of attribute slugs the user has interacted with (for validation) */
  touched: Set<string>;
  onSelect: (attributeSlug: string, value: string) => void;
  className?: string;
};

export function ProductVariantSelector({
  attributes,
  selections,
  touched,
  onSelect,
  className,
}: ProductVariantSelectorProps) {
  if (attributes.length === 0) return null;

  return (
    <div className={cn("flex flex-col gap-5", className)}>
      {attributes.map((attr) => {
        const selected = selections[attr.slug];
        const isInvalid = touched.has(attr.slug) && !selected;

        return (
          <div key={attr.slug}>
            {/* Label row */}
            <div className="mb-2 flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                {attr.name}
                {selected && (
                  <span className="ml-1.5 font-normal text-muted-foreground">
                    : {attr.options.find((o) => o.value === selected)?.label}
                  </span>
                )}
              </span>
            </div>

            {/* Options */}
            <div className="flex flex-wrap gap-2">
              {attr.options.map((opt) => (
                <OptionButton
                  key={opt.value}
                  option={opt}
                  isSelected={selected === opt.value}
                  onSelect={() => onSelect(attr.slug, opt.value)}
                />
              ))}
            </div>

            {/* Validation message */}
            {isInvalid && (
              <p className="mt-1.5 text-xs font-medium text-destructive" role="alert">
                Please select a {attr.name.toLowerCase()}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Option Button ────────────────────────────────────────────────────────────

type OptionButtonProps = {
  option: AttributeOption;
  isSelected: boolean;
  onSelect: () => void;
};

function OptionButton({ option, isSelected, onSelect }: OptionButtonProps) {
  const hasSwatch = !!option.swatch;

  if (hasSwatch) {
    // Colour swatch circle
    return (
      <button
        type="button"
        onClick={onSelect}
        title={option.label}
        aria-label={option.label}
        aria-pressed={isSelected}
        className={cn(
          "relative size-8 rounded-full border-2 transition-all duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
          "hover:scale-110 active:scale-95",
          isSelected
            ? "border-primary shadow-[0_0_0_2px_var(--color-primary)]"
            : "border-border hover:border-primary/50",
        )}
      >
        <span
          className="block size-full rounded-full"
          style={{ background: option.swatch }}
          aria-hidden="true"
        />
        {isSelected && (
          /* White checkmark tick */
          <span className="absolute inset-0 flex items-center justify-center">
            <svg viewBox="0 0 12 12" className="size-3" fill="none" aria-hidden="true">
              <path
                d="M2 6l3 3 5-5"
                stroke="white"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        )}
      </button>
    );
  }

  // Text pill
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      className={cn(
        "rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-all duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "hover:border-primary/50 active:scale-95",
        isSelected
          ? "border-primary bg-primary/10 text-primary font-semibold shadow-[var(--shadow-xs)]"
          : "border-border bg-card text-foreground",
      )}
    >
      {option.label}
    </button>
  );
}
