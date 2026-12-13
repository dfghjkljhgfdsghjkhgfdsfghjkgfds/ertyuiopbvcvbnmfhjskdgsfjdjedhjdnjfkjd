import { imgUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";
import type { ProductAttribute, AttributeOption } from "@/lib/products";
import type { OptionState } from "@/lib/variants";

/**
 * PRODUCT VARIANT SELECTOR — ADS Wholesaler Product Detail Page
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders interactive attribute pickers for each product attribute.
 *
 * Attribute rendering rules:
 *   • Values with their own photos (option photo, or a variant's photo) →
 *     image tiles: photo on top, name underneath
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
  /** Availability of each value given the other choices (default: available) */
  getState?: (attributeSlug: string, value: string) => OptionState;
  /** Photo for a value (option photo, else a matching variant's photo) */
  getImage?: (attributeSlug: string, value: string) => string | undefined;
  className?: string;
};

export function ProductVariantSelector({
  attributes,
  selections,
  touched,
  onSelect,
  getState = () => "available",
  getImage = () => undefined,
  className,
}: ProductVariantSelectorProps) {
  if (attributes.length === 0) return null;

  return (
    <div className={cn("flex flex-col gap-5", className)}>
      {attributes.map((attr) => {
        const selected = selections[attr.slug];
        const isInvalid = touched.has(attr.slug) && !selected;
        const images = attr.options.map((o) => getImage(attr.slug, o.value));
        // Image tiles when at least one value has its own photo — and the photos differ
        const tile =
          new Set(images.filter(Boolean)).size > 1 ||
          (images.filter(Boolean).length === 1 && attr.options.length === 1);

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
            <div className={cn("flex flex-wrap", tile ? "gap-2.5" : "gap-2")}>
              {attr.options.map((opt, oi) => (
                <OptionButton
                  key={opt.value}
                  option={opt}
                  state={getState(attr.slug, opt.value)}
                  isSelected={selected === opt.value}
                  onSelect={() => onSelect(attr.slug, opt.value)}
                  image={images[oi]}
                  tile={tile}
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
  state: OptionState;
  isSelected: boolean;
  onSelect: () => void;
  /** Photo for this value (option photo, else a matching variant's photo) */
  image?: string | undefined;
  /** Render as an image tile (used when any value of the option has a photo) */
  tile?: boolean;
};

function OptionButton({ option, state, isSelected, onSelect, image, tile }: OptionButtonProps) {
  const hasSwatch = !!option.swatch;
  // Combinations that don't exist can't be picked; sold-out ones can (to see
  // details) but are struck through.
  const unavailable = state === "unavailable";
  const soldOut = state === "out_of_stock";
  const title = unavailable
    ? `${option.label} — not available with your other choices`
    : soldOut
      ? `${option.label} — out of stock`
      : option.label;

  // Image tile: photo on top, name underneath (Daraz / Amazon style)
  if (tile) {
    return (
      <button
        type="button"
        onClick={onSelect}
        disabled={unavailable}
        title={title}
        aria-label={title}
        aria-pressed={isSelected}
        className={cn(
          "group relative flex w-[76px] flex-col items-center gap-1 rounded-xl border-2 bg-card p-1 text-center transition-all duration-150 sm:w-[84px]",
          "disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-40",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          "hover:-translate-y-0.5 hover:shadow-[var(--shadow-sm)] active:scale-95",
          isSelected
            ? "border-primary shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-primary)_18%,transparent)]"
            : "border-border hover:border-primary/50",
        )}
      >
        <span className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-lg bg-white">
          {image ? (
            <img
              src={imgUrl(image, 96)}
              alt=""
              loading="lazy"
              className={cn("size-full object-contain p-1", soldOut && "opacity-50 grayscale")}
            />
          ) : hasSwatch ? (
            <span
              aria-hidden
              className="size-9 rounded-full border border-black/10"
              style={{ background: option.swatch }}
            />
          ) : (
            <span aria-hidden className="text-lg font-bold text-muted-foreground">
              {option.label.slice(0, 2)}
            </span>
          )}
          {isSelected && (
            <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground shadow">
              <svg viewBox="0 0 12 12" className="size-2.5" fill="none" aria-hidden="true">
                <path
                  d="M2 6l3 3 5-5"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          )}
        </span>
        <span
          className={cn(
            "line-clamp-2 w-full px-0.5 text-[11px] leading-tight",
            isSelected ? "font-semibold text-primary" : "font-medium text-foreground",
            soldOut && "text-muted-foreground line-through",
          )}
        >
          {option.label}
        </span>
      </button>
    );
  }

  if (hasSwatch) {
    // Colour swatch circle
    return (
      <button
        type="button"
        onClick={onSelect}
        disabled={unavailable}
        title={title}
        aria-label={title}
        aria-pressed={isSelected}
        className={cn(
          "relative size-8 rounded-full border-2 transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-30",
          soldOut && "opacity-50",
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
      disabled={unavailable}
      title={title}
      aria-pressed={isSelected}
      className={cn(
        "flex items-center gap-2 rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-all duration-150",
        "disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-40",
        soldOut && "text-muted-foreground line-through decoration-1",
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
