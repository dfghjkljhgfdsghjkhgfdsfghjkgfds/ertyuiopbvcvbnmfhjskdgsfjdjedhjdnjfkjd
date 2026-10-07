/**
 * PRODUCT BUY BOX — LightMart (Flipkart-style product page, right column)
 * ─────────────────────────────────────────────────────────────────────────────
 *   Title (2 lines, "…more") · rating pill
 *   ↓82%  ~~7,391~~  Rs. 1,300          ← discount is the visual anchor
 *   Variant pickers
 *   Delivery details  (location · delivery date · seller)
 *   Shop with peace of mind  (returns · COD · support)
 *   All details  → full specs / description / reviews below
 *   [ Add to cart ] [ Buy now at Rs. X ]   ← sticky on desktop, fixed on mobile
 */

import * as React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, MapPin, Star, Store, Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import { useCatalog, useStoreConfig } from "@/providers/StoreProvider";
import { formatPrice } from "@/config/store";
import { ProductVariantSelector } from "@/components/product/ProductVariantSelector";
import { openLocationPicker, useDeliveryLocation } from "@/lib/delivery-location";
import type { Product, ProductVariant } from "@/lib/products";

type Props = { product: Product };

export function ProductBuyBox({ product }: Props) {
  const config = useStoreConfig();
  const { getBrand } = useCatalog();
  const { addItem, openCart } = useCart();
  const navigate = useNavigate();
  const location = useDeliveryLocation();

  const [selections, setSelections] = React.useState<Record<string, string>>({});
  const [touched, setTouched] = React.useState<Set<string>>(new Set());
  const [titleOpen, setTitleOpen] = React.useState(false);
  const [peaceOpen, setPeaceOpen] = React.useState(true);

  const brand = getBrand(product.brand);
  const hasVariants = product.attributes.length > 0 && product.variants.length > 0;

  const variant: ProductVariant | null = React.useMemo(() => {
    if (!hasVariants) return null;
    return (
      product.variants.find((v) =>
        product.attributes.every((a) => v.attributes[a.slug] === selections[a.slug]),
      ) ?? null
    );
  }, [hasVariants, product.variants, product.attributes, selections]);

  // Until a variant is chosen, show the cheapest variant's price ("from").
  const cheapest = hasVariants
    ? product.variants.reduce((m, v) => (v.price < m.price ? v : m), product.variants[0]!)
    : null;
  const priced = variant ?? cheapest;
  const price = priced?.price ?? product.price;
  const mrp = priced ? priced.compareAtPrice : product.compareAtPrice;
  const pct =
    mrp && mrp > price
      ? Math.round(((mrp - price) / mrp) * 100)
      : !priced && product.discountPercent
        ? product.discountPercent
        : 0;

  const stock = variant ? variant.stockQty : hasVariants ? null : product.stockQty;
  const outOfStock = product.trackInventory && stock !== null && stock <= 0;
  const lowStock =
    !outOfStock &&
    product.trackInventory &&
    stock !== null &&
    config.display.lowStockThreshold !== null &&
    stock <= config.display.lowStockThreshold;

  // Delivery promise
  const deliveryDate = new Date(
    Date.now() + config.shipping.deliveryMaxDays * 864e5,
  ).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
  const freeDelivery =
    product.shipping.freeShipping ||
    config.shipping.defaultShippingCost === null ||
    (config.shipping.freeShippingThreshold !== null &&
      price >= config.shipping.freeShippingThreshold);

  function ready(): boolean {
    if (!hasVariants) return true;
    setTouched(new Set(product.attributes.map((a) => a.slug)));
    return !!variant;
  }

  function addToCart() {
    if (!ready()) return;
    addItem(product, variant, 1);
    openCart();
  }

  function buyNow() {
    if (!ready()) return;
    addItem(product, variant, 1);
    navigate({ to: "/checkout", search: { promo: undefined, pay: undefined } });
  }

  const titleTooLong = product.name.length > 90;

  return (
    <div className="flex flex-col">
      {/* ── Title + rating ─────────────────────────────────────────────── */}
      <div className="space-y-2">
        {brand && (
          <Link
            to="/shop"
            search={{ brand: brand.id }}
            className="text-sm font-medium text-muted-foreground hover:text-[#2A55E5]"
          >
            {brand.name}
          </Link>
        )}
        <h1 className="text-lg font-normal leading-snug text-foreground md:text-xl">
          <span className={cn(!titleOpen && titleTooLong && "line-clamp-2")}>{product.name}</span>
          {titleTooLong && (
            <button
              type="button"
              onClick={() => setTitleOpen((v) => !v)}
              className="ml-1 text-base font-semibold text-[#2A55E5]"
            >
              {titleOpen ? "less" : "more"}
            </button>
          )}
        </h1>
        {product.ratingsCount > 0 ? (
          <a
            href="#product-details"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#F1F2F4] px-2 py-1 text-sm"
          >
            <span className="font-semibold">{product.rating.toFixed(1)}</span>
            <Star className="size-3.5 fill-[#1C8D3F] text-[#1C8D3F]" />
            <span className="h-3.5 w-px bg-border" />
            <span className="text-muted-foreground">{product.ratingsCount.toLocaleString()}</span>
          </a>
        ) : (
          <span className="inline-block text-xs text-muted-foreground">No ratings yet</span>
        )}
      </div>

      {/* ── Price ──────────────────────────────────────────────────────── */}
      <div className="mt-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {pct > 0 && (
            <span className="flex items-baseline text-[26px] font-bold leading-none text-[#1C8D3F] md:text-[30px]">
              <span aria-hidden className="mr-0.5 text-[0.8em]">
                ↓
              </span>
              {pct}%<span className="sr-only"> off</span>
            </span>
          )}
          {mrp && mrp > price && (
            <span className="text-lg text-muted-foreground line-through decoration-1 md:text-xl">
              <span className="sr-only">MRP </span>
              {formatNumber(mrp, config.locale)}
            </span>
          )}
          <span className="text-[26px] font-bold leading-none text-foreground md:text-[30px]">
            {hasVariants && !variant && (
              <span className="mr-1 text-base font-medium text-muted-foreground">from</span>
            )}
            {formatPrice(price, config)}
          </span>
        </div>
        {config.tax.pricesIncludeTax && (
          <p className="mt-1.5 text-xs text-muted-foreground">Inclusive of all taxes</p>
        )}
        {(outOfStock || lowStock) && (
          <p
            className={cn(
              "mt-2 text-sm font-semibold",
              outOfStock ? "text-destructive" : "text-[#E8590C]",
            )}
          >
            {outOfStock ? "Currently out of stock" : `Hurry, only ${stock} left!`}
          </p>
        )}
      </div>

      {/* ── Variants ───────────────────────────────────────────────────── */}
      {hasVariants && (
        <ProductVariantSelector
          attributes={product.attributes}
          selections={selections}
          touched={touched}
          onSelect={(slug, value) => {
            setSelections((s) => ({ ...s, [slug]: value }));
            setTouched((t) => new Set([...t, slug]));
          }}
          className="mt-5"
        />
      )}

      {/* ── Delivery details ───────────────────────────────────────────── */}
      <section className="mt-6">
        <h2 className="mb-2.5 text-lg font-semibold text-foreground">Delivery details</h2>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={openLocationPicker}
            className="flex w-full items-center gap-2.5 rounded-lg bg-[#EAF1FF] px-3 py-3 text-left text-sm"
          >
            <MapPin className="size-[18px] shrink-0 text-foreground" />
            {location ? (
              <>
                <span className="min-w-0 flex-1 truncate">
                  Deliver to <span className="font-semibold">{location.city}</span>
                  {location.pincode && location.pincode !== "N/A" ? ` - ${location.pincode}` : ""}
                </span>
                <span className="flex shrink-0 items-center font-semibold text-[#2A55E5]">
                  Change <ChevronRight className="size-4" />
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold">Location not set</span>
                <span className="flex items-center font-semibold text-[#2A55E5]">
                  Select delivery location <ChevronRight className="size-4" />
                </span>
              </>
            )}
          </button>
          <div className="flex items-center gap-2.5 rounded-lg bg-[#F5F6F8] px-3 py-3 text-sm">
            <Truck className="size-[18px] shrink-0" />
            <span>
              Delivery by <span className="font-semibold">{deliveryDate}</span>
              <span
                className={cn("ml-1.5", freeDelivery ? "text-[#1C8D3F]" : "text-muted-foreground")}
              >
                {freeDelivery
                  ? "· Free"
                  : `· ${formatPrice(config.shipping.defaultShippingCost ?? 0, config)}`}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2.5 rounded-lg bg-[#F5F6F8] px-3 py-3 text-sm">
            <Store className="size-[18px] shrink-0" />
            <span className="min-w-0 flex-1">
              Seller: <span className="font-semibold">{config.name}</span>
              <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-[#1C8D3F] px-1 text-[11px] font-semibold text-white">
                Verified
              </span>
            </span>
            {!freeDelivery && config.shipping.freeShippingThreshold !== null && (
              <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
                Free above {formatPrice(config.shipping.freeShippingThreshold, config)}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* ── Shop with peace of mind ────────────────────────────────────── */}
      <section className="mt-6">
        <button
          type="button"
          onClick={() => setPeaceOpen((v) => !v)}
          aria-expanded={peaceOpen}
          className="flex w-full items-center justify-between"
        >
          <h2 className="text-lg font-semibold text-foreground">Shop with peace of mind</h2>
          <span className="grid size-8 place-items-center rounded-lg bg-[#F5F6F8]">
            <ChevronDown className={cn("size-4 transition-transform", peaceOpen && "rotate-180")} />
          </span>
        </button>
        {peaceOpen && (
          <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl border border-border p-3">
            <PeaceTile
              icon={<ReturnIcon days={config.shipping.returnDays} />}
              label={
                config.shipping.returnDays > 0
                  ? `${config.shipping.returnDays}-Day Return`
                  : "No Returns"
              }
            />
            <PeaceTile
              icon={<CodIcon />}
              label={config.payments.cod.enabled ? "Cash on Delivery" : "Secure Payment"}
            />
            <PeaceTile icon={<SupportIcon />} label="Customer support" />
          </div>
        )}
      </section>

      {/* ── All details ────────────────────────────────────────────────── */}
      <a href="#product-details" className="mt-6 flex items-center justify-between rounded-xl py-1">
        <span>
          <span className="block text-lg font-semibold text-foreground">All details</span>
          <span className="block text-sm text-muted-foreground">
            Features, description and more
          </span>
        </span>
        <span className="grid size-8 place-items-center rounded-lg bg-[#F5F6F8]">
          <ChevronDown className="size-4" />
        </span>
      </a>

      {/* ── Actions: sticky at the bottom of the column / fixed on mobile ── */}
      <div
        className={cn(
          "z-30 grid grid-cols-2 gap-2.5 bg-card",
          "fixed inset-x-0 bottom-0 border-t border-border px-3 py-2.5 shadow-[0_-2px_10px_rgba(0,0,0,0.06)]",
          "md:sticky md:bottom-0 md:mt-6 md:border-0 md:px-0 md:py-3 md:shadow-none",
        )}
      >
        <button
          type="button"
          onClick={addToCart}
          disabled={outOfStock}
          className="rounded-xl border border-[#C2C2C2] bg-white py-3 text-base font-semibold text-foreground transition-colors hover:bg-[#F5F6F8] active:scale-[0.99] disabled:opacity-50"
        >
          Add to cart
        </button>
        <button
          type="button"
          onClick={buyNow}
          disabled={outOfStock}
          className="flex flex-col items-center justify-center rounded-xl bg-[#FFD43B] py-1.5 font-semibold leading-tight text-foreground transition-colors hover:bg-[#FFC800] active:scale-[0.99] disabled:opacity-50"
        >
          {outOfStock ? (
            <span className="text-base">Out of stock</span>
          ) : (
            <>
              <span className="text-base">Buy now</span>
              <span className="text-xs font-medium">at {formatPrice(price, config)}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function formatNumber(n: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
}

function PeaceTile({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 py-1 text-center">
      {icon}
      <span className="text-xs font-medium leading-tight text-foreground">{label}</span>
    </div>
  );
}

// ─── Peace-of-mind icons (Flipkart-style line art with blue accent) ─────────

const ink = {
  stroke: "#2B2B2B",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  fill: "none",
} as const;

function ReturnIcon({ days }: { days: number }) {
  return (
    <svg viewBox="0 0 40 40" className="size-9" aria-hidden>
      <path d="M9 14h22v17a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2z" {...ink} fill="#F5F6F8" />
      <path d="M9 14l3-6h16l3 6M20 8v6" {...ink} />
      <path d="M16 24.5h7a3 3 0 0 0 0-6h-5" {...ink} />
      <path d="M19.5 16.5l-2 2 2 2" {...ink} />
      <circle cx="30" cy="30" r="7" fill="#2A55E5" />
      <text x="30" y="33.2" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">
        {days > 0 ? days : "–"}
      </text>
    </svg>
  );
}

function CodIcon() {
  return (
    <svg viewBox="0 0 40 40" className="size-9" aria-hidden>
      <rect x="5" y="10" width="26" height="16" rx="2.5" {...ink} fill="#F5F6F8" />
      <circle cx="18" cy="18" r="4" {...ink} />
      <path d="M9 14h2M25 22h2" {...ink} />
      <path d="M12 33c2.5-3 5-4 8-4h6.5a2 2 0 0 0 0-4H21" {...ink} />
      <path d="M26.5 29.5l6.5-3.5a2 2 0 0 1 2 3.4L26 35H12" {...ink} />
      <circle cx="31" cy="11" r="5" fill="#2A55E5" />
      <path d="M29 11h4M31 9v4" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" />
    </svg>
  );
}

function SupportIcon() {
  return (
    <svg viewBox="0 0 40 40" className="size-9" aria-hidden>
      <path d="M9 22v-3a11 11 0 0 1 22 0v3" {...ink} />
      <rect x="6.5" y="20.5" width="6" height="9" rx="2" {...ink} fill="#F5F6F8" />
      <rect x="27.5" y="20.5" width="6" height="9" rx="2" {...ink} fill="#F5F6F8" />
      <path d="M30.5 29.5c0 3-3 4.5-7.5 4.5" {...ink} />
      <rect x="18.5" y="32" width="5" height="3.5" rx="1.5" fill="#2A55E5" />
    </svg>
  );
}
