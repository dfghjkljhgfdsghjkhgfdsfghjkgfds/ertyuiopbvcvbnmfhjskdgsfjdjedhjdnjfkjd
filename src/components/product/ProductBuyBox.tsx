/**
 * PRODUCT BUY BOX — ADS Wholesaler (Flipkart-style product page, right column)
 * ─────────────────────────────────────────────────────────────────────────────
 *   Title · rating pill
 *   ↓82%  ~~7,391~~  Rs. 1,300          ← price of the exact chosen variant
 *   Variant pickers (unavailable combinations greyed out)
 *   Delivery details  — server quote for the shopper's location:
 *                       "Likely delivered in 2–3 days · Rs. 100"
 *   Returns / warranty / guarantee / expiry — the product's configured terms
 *   [ Add to cart | Added ✓ | Go to cart ] [ Buy now ]
 *
 * Nothing here is invented on the client: delivery dates and charges come from
 * getProductDeliveryQuote, policies from the product's admin settings, and
 * "Add to basket" re-checks stock on the server first.
 */

import * as React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  MapPin,
  ShieldCheck,
  ShoppingCart,
  Star,
  Store,
  Truck,
  CalendarClock,
  RotateCcw,
  BadgeCheck,
  Package,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import { useCatalog, useStoreConfig } from "@/providers/StoreProvider";
import { formatPrice, storeConfig } from "@/config/store";
import { ProductVariantSelector } from "@/components/product/ProductVariantSelector";
import { LockedPrice } from "@/components/shop/LockedPrice";
import {
  locationLabel,
  openLocationPicker,
  toDestination,
  useDeliveryLocation,
} from "@/lib/delivery-location";
import { checkCartLine, getProductDeliveryQuote } from "@/lib/delivery-fn";
import {
  findVariant,
  hasVariants as productHasVariants,
  initialSelections,
  optionState,
  reconcile,
  selectionImages,
  type Selections,
  optionImage,
} from "@/lib/variants";
import type { Product, ProductImage, ProductVariant } from "@/lib/products";
import { useAuth } from "@/providers/AuthProvider";
import { RESOLUTION_LABEL, destinationKey, termLines } from "@/lib/fulfilment";

type Props = {
  product: Product;
  /** Option values to start on, e.g. { colour: "Black" } from a split listing card */
  preset?: Record<string, string>;
  /** Selected variant's / colour's photos (null = product photos) */
  onImagesChange?: (images: ProductImage[] | null) => void;
};

export function ProductBuyBox({ product, preset, onImagesChange }: Props) {
  const config = useStoreConfig();
  const { getBrand } = useCatalog();
  const { items, addItem, selectOnly } = useCart();
  const navigate = useNavigate();
  const location = useDeliveryLocation();

  const [selections, setSelections] = React.useState<Selections>(() =>
    initialSelections(product, preset),
  );
  const [touched, setTouched] = React.useState<Set<string>>(new Set());
  const [titleOpen, setTitleOpen] = React.useState(false);
  const [policyOpen, setPolicyOpen] = React.useState(false);
  const [adding, setAdding] = React.useState<null | "cart" | "buy">(null);
  const [justAdded, setJustAdded] = React.useState(false);

  // New product, or another split card of the same product (client navigation) → reset choices.
  const presetKey = JSON.stringify(preset ?? {});
  React.useEffect(() => {
    setSelections(initialSelections(product, preset));
    setTouched(new Set());
    setJustAdded(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- presetKey stands in for preset
  }, [product, presetKey]);

  const brand = getBrand(product.brand);
  const hasVariants = productHasVariants(product);
  const variant: ProductVariant | null = hasVariants ? findVariant(product, selections) : null;
  const comboMissing =
    hasVariants && !variant && product.attributes.every((a) => selections[a.slug]);
  const variantInactive = variant?.isActive === false;

  // Photos follow the selection (colour → its photos; storage → unchanged).
  const images = React.useMemo(
    () => (hasVariants ? selectionImages(product, variant, selections) : null),
    [hasVariants, product, variant, selections],
  );
  const imageKey = images?.map((i) => i.url).join("|") ?? "";
  React.useEffect(() => {
    onImagesChange?.(images);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageKey]);

  // Until a variant is chosen, show the cheapest active variant's price ("from").
  const activeVariants = product.variants.filter((v) => v.isActive !== false);
  const cheapest = hasVariants
    ? activeVariants.reduce((m, v) => (v.price < m.price ? v : m), activeVariants[0]!)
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

  // Stock for the exact choice
  const backorder = !!product.fulfilment?.allowBackorder;
  const stock = variant ? variant.stockQty : hasVariants ? null : product.stockQty;
  const tracked = product.trackInventory && !backorder;
  // Admin "Out of stock" sets the product's own stock to 0 — that covers every variant.
  const productMarkedOut =
    product.trackInventory && product.stockQty !== null && product.stockQty <= 0;
  const noStock =
    productMarkedOut ||
    (product.trackInventory && stock !== null && stock <= 0) ||
    (hasVariants &&
      activeVariants.length > 0 &&
      activeVariants.every((v) => variantNoStock(product, v)));
  const unavailable = variantInactive || comboMissing;
  // Out of stock but "Allow pre-orders" is on → sell it as a pre-order
  const preorder = backorder && noStock && !unavailable;
  const outOfStock = unavailable || (noStock && !backorder);
  const lowThreshold =
    variant?.lowStockThreshold ??
    product.fulfilment?.lowStockThreshold ??
    config.display.lowStockThreshold;
  const lowStock =
    !outOfStock && tracked && stock !== null && lowThreshold !== null && stock <= lowThreshold;

  // Cart state for this exact line
  const inCart = items.find(
    (i) => i.product.id === product.id && (i.variant?.id ?? null) === (variant?.id ?? null),
  );
  React.useEffect(() => {
    if (!justAdded) return;
    const t = setTimeout(() => setJustAdded(false), 2500);
    return () => clearTimeout(t);
  }, [justAdded]);

  // Delivery quote (server) for the shopper's location
  const destination = toDestination(location);
  const deliveryQuery = useQuery({
    queryKey: ["delivery-quote-v2", product.id, variant?.id ?? null, destinationKey(destination)],
    queryFn: () =>
      getProductDeliveryQuote({
        data: { productId: product.id, variantId: variant?.id ?? null, destination: destination! },
      }),
    enabled: !!destination,
    // Admin-controlled delivery charges must refresh whenever this view opens.
    staleTime: 0,
  });
  const quote = destination ? deliveryQuery.data : null;

  function ready(): boolean {
    if (!hasVariants) return true;
    setTouched(new Set(product.attributes.map((a) => a.slug)));
    if (!variant) {
      const missing = product.attributes.find((a) => !selections[a.slug]);
      toast.error(
        missing
          ? `Please select a ${missing.name.toLowerCase()}`
          : "This combination isn't available.",
      );
      return false;
    }
    return true;
  }

  async function add(mode: "cart" | "buy") {
    if (priceHidden) {
      navigate({ to: "/auth", search: { tab: "register" } as never });
      return;
    }
    if (adding) return; // no double submits
    if (mode === "buy" && inCart) {
      selectOnly(product.id, variant?.id);
      navigate({ to: "/checkout", search: { promo: undefined, pay: undefined } });
      return;
    }
    if (!ready()) return;
    setAdding(mode);
    try {
      const want = (inCart?.quantity ?? 0) + 1;
      const check = await checkCartLine({
        data: { productId: product.id, variantId: variant?.id ?? null, quantity: want },
      });
      if (!check.ok) {
        toast.error(check.error);
        setAdding(null);
        return;
      }
      const result = addItem(product, variant, 1);
      if (result === "out_of_stock") {
        toast.error("This item is out of stock.");
        setAdding(null);
        return;
      }
      if (result === "max_reached" && mode === "cart") {
        toast.info("You already have the maximum available quantity in your basket.");
        setAdding(null);
        return;
      }
      if (mode === "buy") {
        // Buy now checks out just this item (the rest stays in the cart)
        selectOnly(product.id, variant?.id);
        navigate({ to: "/checkout", search: { promo: undefined, pay: undefined } });
      } else {
        setJustAdded(true);
        toast.success("Added to basket", {
          action: { label: "View basket", onClick: () => navigate({ to: "/cart" }) },
        });
      }
    } catch (err) {
      console.error("[ProductBuyBox] Add to cart error:", err);
      toast.error("Couldn't add to basket. Please try again.");
    } finally {
      setAdding(null);
    }
  }

  const titleTooLong = product.name.length > 90;
  const policies = product.policies;
  const { user: viewer } = useAuth();
  // Guests: the server zeroes prices (B2B price gate) — never show "$0.00".
  const priceHidden = !viewer || !!product.priceHidden;
  // Signed in but not approved yet → explain instead of asking them to sign in
  const awaitingApproval = !!product.priceHidden && !!viewer;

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
      {priceHidden ? (
        <div className="mt-4 rounded-xl border border-border bg-secondary/60 p-4">
          <LockedPrice size="lg" />
          {awaitingApproval ? (
            <p className="mt-2 text-sm text-amber-800">
              Your business account is being reviewed. Prices and ordering unlock as soon as our team approves it
              (usually within 1 business day).
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Wholesale prices are shown to registered business customers.{" "}
              <Link
                to="/auth"
                search={{ tab: "register" }}
                className="font-semibold text-primary hover:underline"
              >
                Open a free business account
              </Link>
            </p>
          )}
          {product.sku && <p className="mt-2 text-xs text-muted-foreground">SKU: {product.sku}</p>}
        </div>
      ) : (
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
              {hasVariants && !variant && activeVariants.some((v) => v.price !== price) && (
                <span className="mr-1 text-base font-medium text-muted-foreground">from</span>
              )}
              {formatPrice(price, config)}
            </span>
          </div>
          {config.tax.pricesIncludeTax && (
            <p className="mt-1.5 text-xs text-muted-foreground">Inclusive of all taxes</p>
          )}
          {(variant?.sku ?? product.sku) && (
            <p className="mt-1 text-xs text-muted-foreground">SKU: {variant?.sku ?? product.sku}</p>
          )}
          {(outOfStock || lowStock) && (
            <p
              className={cn(
                "mt-2 text-sm font-semibold",
                outOfStock ? "text-destructive" : "text-[#E8590C]",
              )}
            >
              {comboMissing || variantInactive
                ? "This combination is not available"
                : outOfStock
                  ? "Currently out of stock"
                  : `Hurry, only ${stock} left!`}
            </p>
          )}
          {preorder && (
            <p className="mt-2 text-sm font-semibold text-[#2A55E5]">
              Out of stock — available on pre-order. We'll deliver as soon as it's back.
            </p>
          )}
        </div>
      )}

      {/* ── Variants ───────────────────────────────────────────────────── */}
      {hasVariants && (
        <ProductVariantSelector
          attributes={product.attributes}
          selections={selections}
          touched={touched}
          getState={(slug, value) => optionState(product, selections, slug, value)}
          getImage={(slug, value) => optionImage(product, slug, value)}
          onSelect={(slug, value) => {
            setSelections((s) => reconcile(product, { ...s, [slug]: value }, slug));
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
                  Deliver to <span className="font-semibold">{locationLabel(location)}</span>
                </span>
                <span className="flex shrink-0 items-center font-semibold text-[#2A55E5]">
                  Change <ChevronRight className="size-4" />
                </span>
              </>
            ) : (
              <>
                <span className="min-w-0 flex-1">
                  Select your delivery location to see estimated delivery
                </span>
                <ChevronRight className="size-4 shrink-0 text-[#2A55E5]" />
              </>
            )}
          </button>

          {location && (
            <div className="flex items-start gap-2.5 rounded-lg bg-[#F5F6F8] px-3 py-3 text-sm">
              <Truck className="mt-px size-[18px] shrink-0" />
              {deliveryQuery.isLoading ? (
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> Checking delivery…
                </span>
              ) : deliveryQuery.isError ? (
                <span className="text-muted-foreground">Couldn't check delivery right now.</span>
              ) : quote && quote.available ? (
                <span className="min-w-0">
                  <span className="font-semibold">{quote.estimate.label}</span>
                  <span
                    className={cn(
                      "ml-1.5",
                      quote.charge === 0 ? "text-[#1C8D3F]" : "text-muted-foreground",
                    )}
                  >
                    ·{" "}
                    {quote.charge === 0
                      ? "Free delivery"
                      : `${formatPrice(quote.charge, config)} delivery`}
                  </span>
                  {config.shipping.showFreeShippingThresholdMessage &&
                    quote.charge > 0 &&
                    quote.freeShippingAbove !== null && (
                      <span className="block text-xs text-muted-foreground">
                        Free delivery on orders above {formatPrice(quote.freeShippingAbove, config)}
                      </span>
                    )}
                </span>
              ) : quote && !quote.available ? (
                <span className="font-medium text-destructive">{quote.reason}</span>
              ) : null}
            </div>
          )}

          {product.shortDescription && (
            <div className="flex items-center gap-2.5 rounded-lg bg-[#F5F6F8] px-3 py-3 text-sm">
              <Package className="size-[18px] shrink-0" />
              <span className="min-w-0 flex-1">
                Pack size: <span className="font-semibold">{product.shortDescription}</span>
              </span>
            </div>
          )}

          {config.payments.cod.enabled && (
            <div className="flex items-center gap-2.5 rounded-lg bg-[#F5F6F8] px-3 py-3 text-sm">
              <Store className="size-[18px] shrink-0" />
              <span className="min-w-0 flex-1">
                Payment: <span className="font-semibold">{config.payments.cod.label}</span>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* ── Returns · Warranty · Guarantee · Expiry ────────────────────── */}
      {policies && (
        <section className="mt-6">
          <button
            type="button"
            onClick={() => setPolicyOpen((v) => !v)}
            aria-expanded={policyOpen}
            className="flex w-full items-center justify-between"
          >
            <h2 className="text-lg font-semibold text-foreground">
              {policies.warranty.label ? "Returns & warranty" : "Returns & quality guarantee"}
            </h2>
            <span className="grid size-8 place-items-center rounded-lg bg-[#F5F6F8]">
              <ChevronDown
                className={cn("size-4 transition-transform", policyOpen && "rotate-180")}
              />
            </span>
          </button>
          {policyOpen && (
            <div className="mt-2.5 divide-y divide-border rounded-xl border border-border">
              <PolicyRow
                icon={<RotateCcw className="size-[18px]" />}
                title="Return"
                value={
                  policies.returns.returnable
                    ? `${policies.returns.short} · ${RESOLUTION_LABEL[policies.returns.resolution ?? "both"]}`
                    : "Not eligible for return"
                }
                muted={!policies.returns.returnable}
                details={
                  policies.returns.returnable
                    ? [
                        policies.returns.resolution === "refund"
                          ? "You get a refund for the returned item."
                          : policies.returns.resolution === "exchange"
                            ? "You get a replacement (exchange) — no cash refund."
                            : "Choose a refund or an exchange when you request the return.",
                        // Admin → Settings → Returns & Exchange
                        ...(policies.returns.resolution !== "exchange"
                          ? termLines(config.returns?.refundTerms).map((l) => `Refund: ${l}`)
                          : []),
                        ...(policies.returns.resolution !== "refund"
                          ? termLines(config.returns?.exchangeTerms).map((l) => `Exchange: ${l}`)
                          : []),
                        policies.returns.reasons.length > 0 &&
                          `Accepted reasons: ${policies.returns.reasons.join(", ")}.`,
                        policies.returns.conditions.length > 0 &&
                          `${policies.returns.conditions.join(". ")}.`,
                        `Return shipping paid by ${policies.returns.returnShippingPaidBy === "store" ? "us" : "the customer"}.`,
                        policies.returns.note,
                      ]
                    : [policies.returns.note]
                }
              />
              {policies.guarantee.label && (
                <PolicyRow
                  icon={<BadgeCheck className="size-[18px]" />}
                  title="Guarantee"
                  value={policies.guarantee.label}
                  details={[policies.guarantee.terms]}
                />
              )}
              {/* Groceries rarely carry a warranty — only show the row when one exists */}
              {policies.warranty.label && (
                <PolicyRow
                  icon={<ShieldCheck className="size-[18px]" />}
                  title="Warranty"
                  value={policies.warranty.label}
                  details={[policies.warranty.terms]}
                />
              )}
              {policies.expiry.label && (
                <PolicyRow
                  icon={<CalendarClock className="size-[18px]" />}
                  title="Expiry"
                  value={policies.expiry.label}
                  details={[]}
                />
              )}
            </div>
          )}
        </section>
      )}

      {/* ── WhatsApp & Call Now (Admin → Settings → General) ───────────── */}
      <ContactButtons
        productName={
          variant
            ? `${product.name} (${Object.values(variant.attributes).join(" / ")})`
            : product.name
        }
        productId={product.id}
      />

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
        {awaitingApproval ? (
          <p className="col-span-full flex items-center justify-center rounded-xl bg-amber-50 py-3 text-base font-semibold text-amber-800">
            Awaiting account approval
          </p>
        ) : priceHidden ? (
          <Link
            to="/auth"
            search={{ tab: "register" }}
            className="col-span-full flex items-center justify-center rounded-xl bg-primary py-3 text-base font-bold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Register to see price
          </Link>
        ) : inCart && !justAdded ? (
          <button
            type="button"
            onClick={() => navigate({ to: "/cart" })}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#2A55E5] bg-white py-3 text-base font-semibold text-[#2A55E5] transition-colors hover:bg-[#EAF1FF]"
          >
            <ShoppingCart className="size-[18px]" /> Go to basket
          </button>
        ) : (
          <button
            type="button"
            onClick={() => add("cart")}
            disabled={outOfStock || adding !== null}
            aria-live="polite"
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl border py-3 text-base font-semibold transition-colors active:scale-[0.99] disabled:opacity-50",
              justAdded
                ? "border-[#1C8D3F] bg-[#E9F7EE] text-[#1C8D3F]"
                : "border-[#C2C2C2] bg-white text-foreground hover:bg-[#F5F6F8]",
            )}
          >
            {adding === "cart" ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Adding…
              </>
            ) : justAdded ? (
              <>
                <Check className="size-[18px]" /> Added to basket
              </>
            ) : preorder ? (
              "Pre-order to basket"
            ) : (
              "Add to basket"
            )}
          </button>
        )}
        {!priceHidden && (
          <button
            type="button"
            onClick={() => add("buy")}
            disabled={outOfStock || adding !== null}
            className={cn(
              "flex flex-col items-center justify-center rounded-xl py-1.5 font-semibold leading-tight transition-colors active:scale-[0.99] disabled:opacity-50",
              preorder
                ? "bg-[#2A55E5] text-white hover:bg-[#2347C4]"
                : "bg-[#FFD43B] text-foreground hover:bg-[#FFC800]",
            )}
          >
            {adding === "buy" ? (
              <Loader2 className="size-5 animate-spin" />
            ) : outOfStock ? (
              <span className="text-base">
                {comboMissing || variantInactive ? "Unavailable" : "Out of stock"}
              </span>
            ) : (
              <>
                <span className="text-base">{preorder ? "Pre-order now" : "Buy now"}</span>
                <span className="text-xs font-medium">at {formatPrice(price, config)}</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/** Stock only (ignores pre-orders): is this variant sold out? */
function variantNoStock(product: Product, v: ProductVariant): boolean {
  if (!product.trackInventory) return false;
  if (product.stockQty !== null && product.stockQty <= 0) return true;
  return v.stockQty !== null && v.stockQty <= 0;
}

function optionStateOf(product: Product, v: ProductVariant): "in" | "out" {
  if (!product.trackInventory || product.fulfilment?.allowBackorder) return "in";
  if (product.stockQty !== null && product.stockQty <= 0) return "out";
  return v.stockQty === null || v.stockQty > 0 ? "in" : "out";
}

function formatNumber(n: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
}

function PolicyRow({
  icon,
  title,
  value,
  details,
  muted,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  details: (string | null | false | undefined)[];
  muted?: boolean;
}) {
  const lines = details.filter((d): d is string => !!d);
  return (
    <details className="group px-3 py-2.5 [&_summary::-webkit-details-marker]:hidden">
      <summary
        className={cn(
          "flex items-center gap-2.5 text-sm",
          lines.length > 0 ? "cursor-pointer" : "cursor-default",
        )}
      >
        <span className="text-foreground">{icon}</span>
        <span className="w-20 shrink-0 text-muted-foreground">{title}</span>
        <span
          className={cn(
            "min-w-0 flex-1 font-semibold",
            muted && "font-normal text-muted-foreground",
          )}
        >
          {value}
        </span>
        {lines.length > 0 && (
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
        )}
      </summary>
      {lines.length > 0 && (
        <div className="mt-2 space-y-1 pl-[30px] text-xs leading-relaxed text-muted-foreground">
          {lines.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      )}
    </details>
  );
}

// ─── WhatsApp / Call buttons ──────────────────────────────────────────────────

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  );
}

function ContactButtons({ productName, productId }: { productName: string; productId: string }) {
  const config = useStoreConfig();
  // Older cached configs don't have this block yet — fall back to the defaults.
  const buttons = config.contactButtons ?? storeConfig.contactButtons;
  const wa = { ...storeConfig.contactButtons.whatsapp, ...buttons.whatsapp };
  const call = { ...storeConfig.contactButtons.call, ...buttons.call };
  const siteUrl = config.siteUrl;
  const waDigits = wa.number.replace(/\D/g, "");
  const callNumber = call.number.replace(/[^\d+]/g, "");
  const showWa = wa.enabled && waDigits.length >= 7;
  const showCall = call.enabled && callNumber.replace(/\D/g, "").length >= 7;
  if (!showWa && !showCall) return null;

  const url = `${siteUrl.replace(/\/$/, "")}/product/${encodeURIComponent(productId)}`;
  const text = (wa.message || "Hi! I want to order {product}. {url}")
    .replaceAll("{product}", productName)
    .replaceAll("{url}", url)
    .trim();

  return (
    <div className="mt-5 space-y-2.5">
      {showWa && (
        <a
          href={`https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2.5 rounded-full bg-[#25D366] py-3 text-base font-semibold text-white shadow-sm transition-all hover:bg-[#1EBE5A] hover:shadow-md active:scale-[0.98]"
        >
          <WhatsAppIcon className="size-[22px] shrink-0" />
          {wa.label}
        </a>
      )}
      {showCall && (
        <a
          href={`tel:${callNumber}`}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#DC2626] py-3 text-base font-semibold text-white shadow-sm transition-all hover:bg-[#B91C1C] hover:shadow-md active:scale-[0.98]"
        >
          <svg
            className="size-5 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
          </svg>
          <span>
            {call.label} <span className="opacity-90">• {call.number}</span>
          </span>
        </a>
      )}
    </div>
  );
}
