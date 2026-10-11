/**
 * PRODUCT GALLERY — Battery Mandu (Flipkart-style)
 * ─────────────────────────────────────────────────────────────────────────────
 * Desktop: images in a two-column grid of rounded grey tiles (a single image
 * spans the full width); wishlist + share float on the first tile.
 * Mobile: swipeable carousel with dots and a discount tag.
 * Clicking any image opens a full-screen viewer with thumbnails.
 */

import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { ChevronLeft, ChevronRight, Heart, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { FestiveOfferBadge } from "@/components/shop/FestiveOfferBadge";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/lib/products";

type Props = {
  images: ProductImage[];
  productName: string;
  wishlisted: boolean;
  onToggleWishlist: () => void;
  discountPercent?: number;
  className?: string;
};

const MAX_TILES = 6;

async function shareProduct(title: string) {
  const url = window.location.href;
  try {
    if (navigator.share) await navigator.share({ title, url });
    else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard");
    }
  } catch {
    // share sheet dismissed
  }
}

export function ProductGallery({
  images,
  productName,
  wishlisted,
  onToggleWishlist,
  discountPercent = 0,
  className,
}: Props) {
  const imgs = images.length > 0 ? images : [{ url: "", alt: productName, isPrimary: true }];
  const [viewer, setViewer] = React.useState<number | null>(null);
  const [slide, setSlide] = React.useState(0);
  // A different variant's photos → start again from the first one.
  const imageKey = imgs.map((i) => i.url).join("|");
  React.useEffect(() => {
    setSlide(0);
    setViewer(null);
  }, [imageKey]);

  const tiles = imgs.slice(0, MAX_TILES);
  const hidden = imgs.length - tiles.length;
  const single = imgs.length === 1;

  const actions = (
    <>
      <RoundBtn
        label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
        onClick={onToggleWishlist}
      >
        <Heart
          className={cn(
            "size-[18px]",
            wishlisted ? "fill-[#FF4343] text-[#FF4343]" : "text-foreground",
          )}
          strokeWidth={wishlisted ? 0 : 1.8}
        />
      </RoundBtn>
      <RoundBtn label="Share" onClick={() => shareProduct(productName)}>
        <Share2 className="size-[17px] text-foreground" strokeWidth={1.8} />
      </RoundBtn>
    </>
  );

  return (
    <div className={className}>
      {/* ── Desktop grid ─────────────────────────────────────────────── */}
      <div className={cn("hidden gap-3 md:grid", single ? "grid-cols-1" : "grid-cols-2")}>
        {tiles.map((img, i) => (
          <div
            key={i}
            className={cn(
              "relative overflow-hidden rounded-2xl bg-[#F1F2F4]",
              single ? "aspect-square max-h-[560px]" : "aspect-[3/4]",
            )}
          >
            <button
              type="button"
              onClick={() => setViewer(i)}
              className="group grid size-full place-items-center"
              aria-label={`View image ${i + 1} of ${imgs.length}`}
            >
              {img.url ? (
                <img
                  src={imgUrl(img.url, 800)}
                  alt={img.alt || productName}
                  loading={i < 2 ? "eager" : "lazy"}
                  className="size-full object-contain p-4 mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <span className="text-sm text-muted-foreground">No image</span>
              )}
              {i === tiles.length - 1 && hidden > 0 && (
                <span className="absolute inset-0 grid place-items-center bg-black/45 text-2xl font-bold text-white">
                  +{hidden} more
                </span>
              )}
            </button>
            {i === 0 && <div className="absolute right-3 top-3 flex flex-col gap-2">{actions}</div>}
            {i === 0 && <FestiveOfferBadge size="md" className="absolute bottom-3 right-3" />}
          </div>
        ))}
      </div>

      {/* ── Mobile carousel ──────────────────────────────────────────── */}
      <div className="relative md:hidden">
        <div
          onScroll={(e) => {
            const el = e.currentTarget;
            setSlide(Math.round(el.scrollLeft / el.clientWidth));
          }}
          className="flex snap-x snap-mandatory overflow-x-auto scrollbar-hide"
        >
          {imgs.map((img, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setViewer(i)}
              className="aspect-square w-full shrink-0 snap-center bg-[#F1F2F4]"
              aria-label={`View image ${i + 1}`}
            >
              {img.url && (
                <img
                  src={imgUrl(img.url, 800)}
                  alt={img.alt || productName}
                  loading={i === 0 ? "eager" : "lazy"}
                  className="size-full object-contain p-6 mix-blend-multiply"
                />
              )}
            </button>
          ))}
        </div>
        <div className="absolute right-3 top-3 flex flex-col gap-2">{actions}</div>
        <FestiveOfferBadge size="sm" className="absolute bottom-3 right-3" />
        {discountPercent > 0 && (
          <span className="absolute left-3 top-3 rounded-md bg-[#26A541] px-2 py-0.5 text-xs font-bold text-white">
            {discountPercent}% off
          </span>
        )}
        {imgs.length > 1 && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {imgs.map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === slide ? "w-4 bg-foreground" : "w-1.5 bg-foreground/25",
                )}
              />
            ))}
          </div>
        )}
      </div>

      {viewer !== null && (
        <Lightbox images={imgs} start={viewer} name={productName} onClose={() => setViewer(null)} />
      )}
    </div>
  );
}

function RoundBtn({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-10 place-items-center rounded-full border border-black/5 bg-white shadow-[0_1px_4px_rgba(0,0,0,0.12)] transition-transform hover:scale-105 active:scale-95"
    >
      {children}
    </button>
  );
}

// ─── Full-screen viewer ───────────────────────────────────────────────────────

function Lightbox({
  images,
  start,
  name,
  onClose,
}: {
  images: ProductImage[];
  start: number;
  name: string;
  onClose: () => void;
}) {
  const [i, setI] = React.useState(start);
  const n = images.length;
  const prev = React.useCallback(() => setI((x) => (x - 1 + n) % n), [n]);
  const next = React.useCallback(() => setI((x) => (x + 1) % n), [n]);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    }
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose, prev, next]);

  const img = images[i]!;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${name} images`}
      className="fixed inset-0 z-[100] flex flex-col bg-white"
    >
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm text-muted-foreground">
          {i + 1} / {n}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-full p-2 hover:bg-muted"
        >
          <X className="size-5" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4">
        {img.url && (
          <img
            src={imgUrl(img.url, 1000)}
            alt={img.alt || name}
            className="max-h-full max-w-full object-contain"
          />
        )}
        {n > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous image"
              className="absolute left-3 rounded-full bg-white p-2 shadow-md hover:bg-muted"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next image"
              className="absolute right-3 rounded-full bg-white p-2 shadow-md hover:bg-muted"
            >
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>
      {n > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto px-4 py-3">
          {images.map((im, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setI(idx)}
              aria-label={`Image ${idx + 1}`}
              className={cn(
                "size-14 shrink-0 overflow-hidden rounded-lg border-2 bg-[#F1F2F4]",
                idx === i ? "border-[#2A55E5]" : "border-transparent",
              )}
            >
              {im.url && (
                <img src={imgUrl(im.url, 100)} alt="" className="size-full object-contain mix-blend-multiply" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
