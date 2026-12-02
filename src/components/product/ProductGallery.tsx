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
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Play,
  RotateCcw,
  Share2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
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
        className="group relative aspect-square w-full overflow-hidden bg-[#F1F2F4] md:aspect-auto md:h-[460px] md:rounded-2xl"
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
            className="relative block size-full cursor-zoom-in"
            aria-label={`View image ${active + 1} of ${n} full screen`}
          >
            {current.img.url ? (
              <img
                key={current.img.url}
                src={imgUrl(current.img.url, 900)}
                alt={current.img.alt || productName}
                loading="eager"
                className="absolute inset-0 size-full object-contain p-4 mix-blend-multiply animate-in fade-in duration-200 md:p-6"
              />
            ) : (
              <span className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
                No image
              </span>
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

const MAX_ZOOM = 4;

/**
 * Full-screen photo viewer.
 *  • Photo shown whole (never cropped) on a dark background, in high resolution
 *  • Zoom: click / double-tap toggles 2.5× at that spot, mouse wheel, pinch,
 *    + / − buttons; drag to pan while zoomed
 *  • Swipe (phones), arrow keys and thumbnails to move between photos
 */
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
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [loaded, setLoaded] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{
    x: number;
    y: number;
    px: number;
    py: number;
    moved: boolean;
  } | null>(null);
  const pinch = React.useRef<{ d: number; z: number } | null>(null);
  const swipeX = React.useRef<number | null>(null);
  const lastTap = React.useRef(0);
  const n = images.length;

  const reset = React.useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);
  const show = React.useCallback(
    (to: number) => {
      setI(((to % n) + n) % n);
      setLoaded(false);
      reset();
    },
    [n, reset],
  );
  const prev = React.useCallback(() => show(i - 1), [show, i]);
  const next = React.useCallback(() => show(i + 1), [show, i]);

  /** Zoom to `z`, keeping the point under (cx, cy) — stage coordinates — still. */
  const zoomAt = React.useCallback(
    (z: number, cx?: number, cy?: number) => {
      const target = Math.min(MAX_ZOOM, Math.max(1, z));
      if (target === 1) {
        reset();
        return;
      }
      const el = stageRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const ox = (cx ?? r.width / 2) - r.width / 2;
      const oy = (cy ?? r.height / 2) - r.height / 2;
      setPan((p) => {
        const k = target / zoom;
        return { x: ox - (ox - p.x) * k, y: oy - (oy - p.y) * k };
      });
      setZoom(target);
    },
    [zoom, reset],
  );

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose(i);
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "+" || e.key === "=") zoomAt(zoom + 0.75);
      else if (e.key === "-") zoomAt(zoom - 0.75);
      else if (e.key === "0") reset();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, prev, next, i, zoom, zoomAt, reset]);

  React.useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  // Wheel zoom (non-passive so the page behind doesn't scroll)
  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoom, zoomAt]);

  const img = images[i]!;
  const local = (clientX: number, clientY: number) => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  };
  const toggleZoomAt = (clientX: number, clientY: number) => {
    const p = local(clientX, clientY);
    if (zoom > 1) reset();
    else zoomAt(2.5, p.x, p.y);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${name} images`}
      className="fixed inset-0 z-[100] flex flex-col bg-neutral-950/95 text-white backdrop-blur-sm animate-in fade-in duration-150"
    >
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold tabular-nums">
          {i + 1} / {n}
        </span>
        <p className="min-w-0 flex-1 truncate text-sm text-white/80">{name}</p>
        <div className="flex items-center gap-1">
          <ViewerBtn label="Zoom out" onClick={() => zoomAt(zoom - 0.75)} disabled={zoom <= 1}>
            <ZoomOut className="size-5" />
          </ViewerBtn>
          <span className="hidden w-12 text-center text-xs tabular-nums text-white/70 sm:inline">
            {Math.round(zoom * 100)}%
          </span>
          <ViewerBtn
            label="Zoom in"
            onClick={() => zoomAt(zoom + 0.75)}
            disabled={zoom >= MAX_ZOOM}
          >
            <ZoomIn className="size-5" />
          </ViewerBtn>
          <ViewerBtn label="Reset zoom" onClick={reset} disabled={zoom === 1}>
            <RotateCcw className="size-[18px]" />
          </ViewerBtn>
          <ViewerBtn label="Close" onClick={() => onClose(i)}>
            <X className="size-5" />
          </ViewerBtn>
        </div>
      </div>

      {/* Stage */}
      <div
        ref={stageRef}
        className={cn(
          "relative flex min-h-0 flex-1 touch-none select-none items-center justify-center overflow-hidden",
          zoom > 1 ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in",
        )}
        onPointerDown={(e) => {
          if (e.pointerType === "touch") return; // touch: pinch / swipe below
          drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false };
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || e.pointerType === "touch") return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
          if (zoom > 1) setPan({ x: d.px + dx, y: d.py + dy });
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          setDragging(false);
          if (!d || e.pointerType === "touch" || d.moved) return;
          const onImage = (e.target as HTMLElement).tagName === "IMG";
          if (onImage) toggleZoomAt(e.clientX, e.clientY);
          else if (zoom === 1 && e.target === e.currentTarget) onClose(i);
        }}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            const a = e.touches[0]!;
            const b = e.touches[1]!;
            pinch.current = {
              d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
              z: zoom,
            };
            swipeX.current = null;
          } else if (e.touches.length === 1) {
            const t = e.touches[0]!;
            swipeX.current = zoom === 1 ? t.clientX : null;
            drag.current = { x: t.clientX, y: t.clientY, px: pan.x, py: pan.y, moved: false };
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2 && pinch.current) {
            const a = e.touches[0]!;
            const b = e.touches[1]!;
            const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
            const mid = local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
            zoomAt(pinch.current.z * (d / pinch.current.d), mid.x, mid.y);
          } else if (e.touches.length === 1 && drag.current && zoom > 1) {
            const t = e.touches[0]!;
            drag.current.moved = true;
            setPan({
              x: drag.current.px + t.clientX - drag.current.x,
              y: drag.current.py + t.clientY - drag.current.y,
            });
          }
        }}
        onTouchEnd={(e) => {
          if (pinch.current && e.touches.length < 2) {
            pinch.current = null;
            return;
          }
          const t = e.changedTouches[0];
          const startX = swipeX.current;
          swipeX.current = null;
          drag.current = null;
          if (!t) return;
          if (startX !== null && n > 1 && Math.abs(t.clientX - startX) > 50) {
            if (t.clientX < startX) next();
            else prev();
            return;
          }
          // Double-tap toggles zoom
          const now = Date.now();
          if (now - lastTap.current < 300) {
            toggleZoomAt(t.clientX, t.clientY);
            lastTap.current = 0;
          } else lastTap.current = now;
        }}
      >
        {!loaded && img.url && (
          <span className="absolute size-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        )}
        {img.url && (
          <img
            key={img.url}
            src={imgUrl(img.url, 1400)}
            alt={img.alt || name}
            draggable={false}
            onLoad={() => setLoaded(true)}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transition: dragging || pinch.current ? "none" : "transform 180ms ease-out",
            }}
            className={cn(
              "max-h-[calc(100%-1.5rem)] max-w-[calc(100%-1.5rem)] rounded-lg bg-white object-contain p-2 shadow-2xl transition-opacity sm:p-4",
              loaded ? "opacity-100" : "opacity-0",
            )}
          />
        )}
        {n > 1 && zoom === 1 && (
          <>
            <button
              type="button"
              onPointerUp={(e) => e.stopPropagation()}
              onClick={prev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/25"
            >
              <ChevronLeft className="size-6" />
            </button>
            <button
              type="button"
              onPointerUp={(e) => e.stopPropagation()}
              onClick={next}
              aria-label="Next image"
              className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/25"
            >
              <ChevronRight className="size-6" />
            </button>
          </>
        )}
        {zoom === 1 && loaded && (
          <p className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-[11px] text-white/80 sm:block">
            Click the photo or scroll to zoom · Esc to close
          </p>
        )}
      </div>

      {/* Thumbnails */}
      {n > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto px-4 py-3">
          {images.map((im, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => show(idx)}
              aria-label={`Image ${idx + 1}`}
              aria-current={idx === i}
              className={cn(
                "size-14 shrink-0 overflow-hidden rounded-lg border-2 bg-white transition-opacity md:size-16",
                idx === i
                  ? "border-[#4F7BFF] opacity-100"
                  : "border-transparent opacity-60 hover:opacity-100",
              )}
            >
              {im.url && (
                <img src={imgUrl(im.url, 100)} alt="" className="size-full object-contain p-1" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ViewerBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-9 place-items-center rounded-full text-white transition hover:bg-white/15 disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}
