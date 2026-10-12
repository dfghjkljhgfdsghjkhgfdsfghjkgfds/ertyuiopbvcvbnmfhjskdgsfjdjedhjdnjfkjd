/**
 * PRODUCT GALLERY — Battery Mandu (Daraz-style)
 * ─────────────────────────────────────────────────────────────────────────────
 * One large image at a time with a row of thumbnails underneath. Clicking (or
 * hovering, on desktop) a thumbnail shows it large. Swipe or use the arrows to
 * move between images; clicking the large image opens a full-screen viewer.
 * YouTube videos follow the photos: a thumbnail first, the player only loads
 * after a tap (fast pages, no YouTube scripts until needed).
 */

import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Heart, Play, Share2, X } from "lucide-react";
import { youtubeEmbedUrl, youtubeThumb } from "@/lib/youtube";
import { applyMediaOrder, imageKey, videoKey } from "@/lib/media-order";
import { toast } from "sonner";
import { FestiveOfferBadge } from "@/components/shop/FestiveOfferBadge";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/lib/products";

type Props = {
  images: ProductImage[];
  /** YouTube video ids, shown after the photos */
  videos?: string[];
  /** Admin gallery order ("image:<url>" / "video:<id>") */
  mediaOrder?: string[];
  productName: string;
  wishlisted: boolean;
  onToggleWishlist: () => void;
  discountPercent?: number;
  className?: string;
};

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
  videos = [],
  mediaOrder = [],
  productName,
  wishlisted,
  onToggleWishlist,
  discountPercent = 0,
  className,
}: Props) {
  const imgs =
    images.length > 0 || videos.length > 0
      ? images
      : [{ url: "", alt: productName, isPrimary: true }];
  // Slides: photos and videos in the admin's order (default: photos, then videos)
  const slides: Slide[] = applyMediaOrder<Slide>(
    [
      ...imgs.map((img) => ({ kind: "image" as const, img })),
      ...videos.map((id) => ({ kind: "video" as const, id })),
    ],
    (s) => (s.kind === "video" ? videoKey(s.id) : imageKey(s.img.url)),
    mediaOrder,
  );
  // The full-screen viewer only shows photos — map slide index ↔ photo index
  const photoSlides = slides.filter(
    (s): s is { kind: "image"; img: ProductImage } => s.kind === "image",
  );
  const n = slides.length;
  const [viewer, setViewer] = React.useState<number | null>(null);
  const [active, setActive] = React.useState(0);
  const thumbsRef = React.useRef<HTMLDivElement>(null);
  const touchX = React.useRef<number | null>(null);
  // A different variant's photos → start again from the first one.
  const galleryKey = [...imgs.map((i) => i.url), ...videos, ...mediaOrder].join("|");
  React.useEffect(() => {
    setActive(0);
    setViewer(null);
  }, [galleryKey]);

  // Keep the selected thumbnail visible in the strip (without scrolling the page)
  React.useEffect(() => {
    const strip = thumbsRef.current;
    const el = strip?.children[active] as HTMLElement | undefined;
    if (!strip || !el) return;
    if (el.offsetLeft < strip.scrollLeft) strip.scrollLeft = el.offsetLeft;
    else if (el.offsetLeft + el.offsetWidth > strip.scrollLeft + strip.clientWidth)
      strip.scrollLeft = el.offsetLeft + el.offsetWidth - strip.clientWidth;
  }, [active]);

  const go = (i: number) => setActive(((i % n) + n) % n);
  const current = slides[Math.min(active, n - 1)]!;

  return (
    <div className={className}>
      {/* ── Large image ─────────────────────────────────────────────── */}
      <div
        className="group relative aspect-square w-full overflow-hidden bg-[#F1F2F4] md:max-h-[440px] md:rounded-2xl"
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const startX = touchX.current;
          touchX.current = null;
          const endX = e.changedTouches[0]?.clientX;
          if (startX === null || endX === undefined || n < 2) return;
          const dx = endX - startX;
          if (Math.abs(dx) > 40) go(dx < 0 ? active + 1 : active - 1);
        }}
      >
        {current.kind === "video" ? (
          <YouTubeLite key={current.id} id={current.id} title={`${productName} video`} />
        ) : (
          <button
            type="button"
            onClick={() => setViewer(active)}
            className="grid size-full cursor-zoom-in place-items-center"
            aria-label={`View image ${active + 1} of ${n} full screen`}
          >
            {current.img.url ? (
              <img
                key={current.img.url}
                src={imgUrl(current.img.url, 900)}
                alt={current.img.alt || productName}
                loading="eager"
                className="size-full object-contain p-4 mix-blend-multiply animate-in fade-in duration-200 md:p-6"
              />
            ) : (
              <span className="text-sm text-muted-foreground">No image</span>
            )}
          </button>
        )}

        <div
          className={cn(
            "absolute right-3 top-3 flex flex-col gap-2",
            current.kind === "video" && "hidden",
          )}
        >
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
        </div>
        {current.kind === "image" && (
          <FestiveOfferBadge size="md" className="absolute bottom-3 right-3" />
        )}
        {discountPercent > 0 && (
          <span className="absolute left-3 top-3 rounded-md bg-[#26A541] px-2 py-0.5 text-xs font-bold text-white md:hidden">
            {discountPercent}% off
          </span>
        )}

        {n > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(active - 1)}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 hidden size-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow-md transition-opacity hover:bg-white md:grid md:opacity-0 md:group-hover:opacity-100"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => go(active + 1)}
              aria-label="Next image"
              className="absolute right-3 top-1/2 hidden size-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow-md transition-opacity hover:bg-white md:grid md:opacity-0 md:group-hover:opacity-100"
            >
              <ChevronRight className="size-5" />
            </button>
            <span
              className={cn(
                "absolute bottom-3 left-3 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white",
                current.kind === "video" && "hidden",
              )}
            >
              {active + 1} / {n}
            </span>
          </>
        )}
      </div>

      {/* ── Thumbnails ──────────────────────────────────────────────── */}
      {n > 1 && (
        <div
          ref={thumbsRef}
          className="relative mt-3 flex gap-2 overflow-x-auto px-3 pb-1 scrollbar-hide md:px-0"
          role="tablist"
          aria-label="Product photos and videos"
        >
          {slides.map((slide, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={slide.kind === "video" ? "Play video" : `Show image ${i + 1}`}
              onClick={() => setActive(i)}
              // Hover-preview photos only — never switch to a video by hovering
              onMouseEnter={() => slide.kind === "image" && setActive(i)}
              className={cn(
                "relative size-16 shrink-0 overflow-hidden rounded-lg border-2 bg-[#F1F2F4] transition-colors md:size-[72px]",
                i === active ? "border-[#2A55E5]" : "border-transparent hover:border-border",
              )}
            >
              {slide.kind === "video" ? (
                <>
                  <img
                    src={youtubeThumb(slide.id, "mq")}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                  />
                  <span className="absolute inset-0 grid place-items-center bg-black/25">
                    <span className="grid size-6 place-items-center rounded-full bg-[#FF0000] text-white shadow">
                      <Play className="ml-0.5 size-3 fill-current" />
                    </span>
                  </span>
                </>
              ) : (
                slide.img.url && (
                  <img
                    src={imgUrl(slide.img.url, 160)}
                    alt=""
                    loading="lazy"
                    className="size-full object-contain p-1 mix-blend-multiply"
                  />
                )
              )}
            </button>
          ))}
        </div>
      )}

      {/* Portal: the gallery is sticky (its own stacking context), so a fixed
          overlay inside it would sit under the header and buy box. */}
      {viewer !== null &&
        typeof document !== "undefined" &&
        createPortal(
          <Lightbox
            images={photoSlides.map((s) => s.img)}
            start={Math.max(0, photoSlides.indexOf(slides[viewer] as (typeof photoSlides)[number]))}
            name={productName}
            onClose={(i) => {
              const slide = photoSlides[i];
              setActive(slide ? slides.indexOf(slide) : 0);
              setViewer(null);
            }}
          />,
          document.body,
        )}
    </div>
  );
}

type Slide = { kind: "image"; img: ProductImage } | { kind: "video"; id: string };

/**
 * Lightweight YouTube embed: shows the video thumbnail with a play button and
 * only loads YouTube's player when tapped (then it starts playing inline).
 */
function YouTubeLite({ id, title }: { id: string; title: string }) {
  const [playing, setPlaying] = React.useState(false);
  const [thumb, setThumb] = React.useState(() => youtubeThumb(id, "hq"));
  if (playing) {
    return (
      <div className="absolute inset-0 grid place-items-center bg-black">
        <iframe
          src={youtubeEmbedUrl(id)}
          title={title}
          className="aspect-video w-full max-h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`Play ${title}`}
      className="group/play absolute inset-0 grid place-items-center bg-black"
    >
      <img
        src={thumb}
        alt=""
        loading="lazy"
        onError={() => setThumb(youtubeThumb(id, "mq"))}
        className="absolute inset-0 size-full object-contain opacity-90 transition-opacity group-hover/play:opacity-100"
      />
      <span className="relative grid h-12 w-[68px] place-items-center rounded-2xl bg-[#FF0000] text-white shadow-lg transition-transform group-hover/play:scale-110 group-active/play:scale-95">
        <Play className="ml-1 size-6 fill-current" />
      </span>
      <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
        Video
      </span>
    </button>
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
  onClose: (index: number) => void;
}) {
  const [i, setI] = React.useState(start);
  const n = images.length;
  const prev = React.useCallback(() => setI((x) => (x - 1 + n) % n), [n]);
  const next = React.useCallback(() => setI((x) => (x + 1) % n), [n]);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose(i);
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, prev, next, i]);

  React.useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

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
          onClick={() => onClose(i)}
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
                <img
                  src={imgUrl(im.url, 100)}
                  alt=""
                  className="size-full object-contain mix-blend-multiply"
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
