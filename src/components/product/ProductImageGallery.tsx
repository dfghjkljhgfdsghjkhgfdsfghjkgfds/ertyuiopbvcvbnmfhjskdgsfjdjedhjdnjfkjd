import * as React from "react";
import { ZoomIn, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/lib/products";

/**
 * PRODUCT IMAGE GALLERY — LightMart Product Detail Page
 * ─────────────────────────────────────────────────────────────────────────────
 * DESKTOP:
 *   • Vertical thumbnail strip on the left (scrollable when > 5 images)
 *   • Large main viewer on the right
 *   • Click thumbnail → switches main image
 *   • CSS zoom on hover (transform scale)
 *   • Prev / Next arrows on the main viewer
 *
 * MOBILE:
 *   • Full-width horizontal scroll carousel
 *   • Dot indicators at bottom
 *   • Swipe friendly (native scroll-snap)
 *
 * Both modes show the current image count indicator.
 */

type ProductImageGalleryProps = {
  images: ProductImage[];
  productName: string;
  className?: string;
};

export function ProductImageGallery({ images, productName, className }: ProductImageGalleryProps) {
  const [activeIdx, setActiveIdx] = React.useState(0);
  const [zoomed, setZoomed] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  // Normalise: always have at least one entry
  const imgs = images.length > 0 ? images : [{ url: "", alt: productName, isPrimary: true }];
  const active = imgs[activeIdx] ?? imgs[0]!;
  const count = imgs.length;

  function prev() {
    setActiveIdx((i) => (i - 1 + count) % count);
    setZoomed(false);
  }

  function next() {
    setActiveIdx((i) => (i + 1) % count);
    setZoomed(false);
  }

  // Keyboard navigation when gallery is focused
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    }
    if (e.key === "Escape") setZoomed(false);
  }

  // Sync mobile scroll when activeIdx changes programmatically
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const child = el.children[activeIdx] as HTMLElement | undefined;
    child?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [activeIdx]);

  return (
    <div className={cn("w-full", className)}>
      {/* ── DESKTOP GALLERY ──────────────────────────────────────────── */}
      <div className="hidden md:flex gap-3">
        {/* Thumbnail strip */}
        {count > 1 && (
          <div className="flex flex-col gap-2 overflow-y-auto scrollbar-hide max-h-[480px] w-16 shrink-0">
            {imgs.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setActiveIdx(idx);
                  setZoomed(false);
                }}
                aria-label={`View image ${idx + 1}`}
                aria-current={idx === activeIdx ? "true" : undefined}
                className={cn(
                  "size-14 shrink-0 overflow-hidden rounded-lg border-2 transition-all duration-150",
                  "bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  idx === activeIdx
                    ? "border-primary shadow-[var(--shadow-sm)]"
                    : "border-border hover:border-primary/40",
                )}
              >
                <img
                  src={img.url}
                  alt={img.alt || `${productName} image ${idx + 1}`}
                  width={56}
                  height={56}
                  loading="lazy"
                  className="size-full object-contain p-1"
                />
              </button>
            ))}
          </div>
        )}

        {/* Main viewer */}
        <div
          className="relative flex-1 overflow-hidden rounded-xl bg-accent/20 border border-border"
          role="img"
          aria-label={active.alt || productName}
          tabIndex={0}
          onKeyDown={handleKeyDown}
        >
          {/* Image with zoom toggle */}
          <div
            className={cn(
              "flex aspect-square w-full cursor-zoom-in items-center justify-center p-6",
              "transition-transform duration-300",
              zoomed && "cursor-zoom-out",
            )}
            onClick={() => setZoomed((z) => !z)}
          >
            <img
              src={active.url}
              alt={active.alt || productName}
              width={600}
              height={600}
              loading="eager"
              decoding="async"
              className={cn(
                "max-h-full max-w-full object-contain transition-transform duration-300",
                zoomed ? "scale-150" : "scale-100 group-hover:scale-105",
              )}
            />
          </div>

          {/* Zoom hint */}
          {!zoomed && (
            <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-lg bg-card/80 px-2 py-1 text-xs font-medium text-muted-foreground backdrop-blur-sm">
              <ZoomIn className="size-3" />
              Click to zoom
            </div>
          )}

          {/* Nav arrows (only when multiple images) */}
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  prev();
                }}
                aria-label="Previous image"
                className={cn(
                  "absolute left-2 top-1/2 -translate-y-1/2 z-10",
                  "grid size-8 place-items-center rounded-full",
                  "bg-card/80 text-foreground border border-border backdrop-blur-sm",
                  "hover:bg-card transition-colors shadow-[var(--shadow-sm)]",
                )}
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  next();
                }}
                aria-label="Next image"
                className={cn(
                  "absolute right-2 top-1/2 -translate-y-1/2 z-10",
                  "grid size-8 place-items-center rounded-full",
                  "bg-card/80 text-foreground border border-border backdrop-blur-sm",
                  "hover:bg-card transition-colors shadow-[var(--shadow-sm)]",
                )}
              >
                <ChevronRight className="size-4" />
              </button>
            </>
          )}

          {/* Image counter */}
          {count > 1 && (
            <div className="absolute bottom-3 left-3 rounded-lg bg-card/80 px-2 py-1 text-xs font-semibold text-foreground backdrop-blur-sm">
              {activeIdx + 1} / {count}
            </div>
          )}
        </div>
      </div>

      {/* ── MOBILE GALLERY ───────────────────────────────────────────── */}
      <div className="md:hidden">
        {/* Scroll carousel */}
        <div
          ref={scrollRef}
          className={cn(
            "flex overflow-x-auto scrollbar-hide snap-x snap-mandatory",
            "rounded-xl bg-accent/20 border border-border",
          )}
          aria-label={`${productName} images`}
          onScroll={(e) => {
            const el = e.currentTarget;
            const idx = Math.round(el.scrollLeft / el.clientWidth);
            setActiveIdx(idx);
          }}
        >
          {imgs.map((img, idx) => (
            <div
              key={idx}
              className="aspect-square w-full shrink-0 snap-center flex items-center justify-center p-6"
              aria-hidden={idx !== activeIdx}
            >
              <img
                src={img.url}
                alt={img.alt || `${productName} image ${idx + 1}`}
                width={400}
                height={400}
                loading={idx === 0 ? "eager" : "lazy"}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          ))}
        </div>

        {/* Dot indicators */}
        {count > 1 && (
          <div className="mt-2 flex justify-center gap-1.5">
            {imgs.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveIdx(idx)}
                aria-label={`Go to image ${idx + 1}`}
                className={cn(
                  "rounded-full transition-all duration-200",
                  idx === activeIdx
                    ? "w-4 h-1.5 bg-primary"
                    : "size-1.5 bg-border hover:bg-muted-foreground",
                )}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
