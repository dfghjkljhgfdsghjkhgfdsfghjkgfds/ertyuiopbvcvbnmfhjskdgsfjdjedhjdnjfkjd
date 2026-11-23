/**
 * PROMO STRIP — Battery Mandu Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Clickable promotional offer banner below the hero carousel.
 * Image comes from admin → Offers (display.offerImageUrl); the old default GIF
 * is swapped for the Dashain "Battery Mandu" banner.
 */

import type { CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { cn } from "@/lib/utils";
import { useSiteTheme } from "@/lib/theme";
import { WinterPromoBanner } from "./WinterArt";

const DEFAULT_OFFER_IMAGE = "/offers/battery-mandu-dashain.png";
const DEFAULT_OFFER_LINK = "/shop?q=battery";
/** Previous default — treated as "not customised" so the new banner shows. */
const LEGACY_DEFAULT = "/offer1.gif";

type OfferBanner = { imageUrl: string; linkUrl: string };
const DEFAULT_BANNER: OfferBanner = { imageUrl: DEFAULT_OFFER_IMAGE, linkUrl: DEFAULT_OFFER_LINK };

// Public server function: banner image + where it links (Admin → Offers)
const getOfferBanner = createServerFn({ method: "GET" }).handler(async (): Promise<OfferBanner> => {
  try {
    const { getServerStoreConfig } = await import("@/lib/orders");
    const config = await getServerStoreConfig(); // cached
    const url = config.display.offerImageUrl;
    return {
      imageUrl: !url || url === LEGACY_DEFAULT ? DEFAULT_OFFER_IMAGE : url,
      linkUrl: config.display.offerLinkUrl || DEFAULT_OFFER_LINK,
    };
  } catch {
    // Fallback to default if DB fails
    return DEFAULT_BANNER;
  }
});

/** "/shop?cat=x" → { to: "/shop", search: { cat: "x" } } for an in-app <Link>. */
function splitHref(href: string): { to: string; search: Record<string, string> } | null {
  if (!href.startsWith("/") || href.startsWith("//")) return null;
  const u = new URL(href, "http://local");
  return { to: u.pathname, search: Object.fromEntries(u.searchParams) };
}

// ─── Banner motion ───────────────────────────────────────────────────────────
// The default banner is a flat 1200×172 image. Parts of it are re-drawn as
// "sprites" (same image, cropped via background-position) and animated on top,
// so the artwork itself moves — no separate assets needed. Boxes are in the
// image's own pixel space.

const IMG_W = 1200;
const IMG_H = 172;

type Box = { x: number; y: number; w: number; h: number };

function boxStyle({ x, y, w, h }: Box): CSSProperties {
  return {
    left: `${(x / IMG_W) * 100}%`,
    top: `${(y / IMG_H) * 100}%`,
    width: `${(w / IMG_W) * 100}%`,
    height: `${(h / IMG_H) * 100}%`,
  };
}

function Sprite({
  src,
  box,
  className,
  delay = 0,
}: {
  src: string;
  box: Box;
  className: string;
  delay?: number;
}) {
  return (
    <span
      aria-hidden
      className={cn("pointer-events-none absolute bg-no-repeat", className)}
      style={{
        ...boxStyle(box),
        backgroundImage: `url(${src})`,
        backgroundSize: `${(IMG_W / box.w) * 100}% ${(IMG_H / box.h) * 100}%`,
        backgroundPosition: `${(box.x / (IMG_W - box.w)) * 100}% ${(box.y / (IMG_H - box.h)) * 100}%`,
        animationDelay: `${delay}s`,
      }}
    />
  );
}

function Flame({ x, y, delay = 0 }: { x: number; y: number; delay?: number }) {
  return (
    <span
      aria-hidden
      className="promo-flame pointer-events-none absolute rounded-full mix-blend-screen"
      style={{
        ...boxStyle({ x: x - 22, y: y - 22, w: 44, h: 44 }),
        background:
          "radial-gradient(circle, rgba(255,240,170,0.95) 0%, rgba(255,170,40,0.55) 35%, transparent 70%)",
        animationDelay: `${delay}s`,
      }}
    />
  );
}

const STRING_BULBS = [
  { x: 1098, y: 12 },
  { x: 1118, y: 20 },
  { x: 1138, y: 25 },
  { x: 1158, y: 27 },
  { x: 1178, y: 24 },
  { x: 1196, y: 18 },
  { x: 1120, y: 140 },
  { x: 1150, y: 150 },
];

function BannerMotion({ src }: { src: string }) {
  return (
    <>
      {/* Mega Sale badge — pop */}
      <Sprite src={src} box={{ x: 28, y: 10, w: 210, h: 152 }} className="promo-pop" />
      {/* Battery mascot — hop */}
      <Sprite src={src} box={{ x: 255, y: 14, w: 118, h: 152 }} className="promo-hop" delay={0.3} />
      {/* Kites — sway */}
      <Sprite src={src} box={{ x: 208, y: 0, w: 50, h: 72 }} className="promo-sway" />
      <Sprite src={src} box={{ x: 1012, y: 0, w: 76, h: 52 }} className="promo-sway" delay={1.1} />
      {/* Diya flames — flicker */}
      <Flame x={248} y={130} />
      <Flame x={828} y={140} delay={0.4} />
      {/* String lights — twinkle */}
      {STRING_BULBS.map((b, i) => (
        <span
          key={i}
          aria-hidden
          className="animate-twinkle pointer-events-none absolute rounded-full mix-blend-screen"
          style={{
            ...boxStyle({ x: b.x - 6, y: b.y - 6, w: 12, h: 12 }),
            background:
              "radial-gradient(circle, rgba(255,245,190,1) 0%, rgba(255,200,80,0.6) 45%, transparent 75%)",
            animationDelay: `${(i % 4) * 0.35}s`,
          }}
        />
      ))}
      {/* Shop Now — pulse + glow ring */}
      <span
        aria-hidden
        className="promo-ring pointer-events-none absolute rounded-full"
        style={boxStyle({ x: 1012, y: 72, w: 174, h: 58 })}
      />
      <Sprite src={src} box={{ x: 1006, y: 66, w: 186, h: 70 }} className="promo-button" />
      {/* Looping shine across the whole banner */}
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="promo-sweep absolute inset-y-0 left-0 w-1/5 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      </span>
    </>
  );
}

type PromoStripProps = {
  className?: string;
};

export function PromoStrip({ className }: PromoStripProps) {
  // Fetch the offer banner from server (public, no auth)
  const { data: banner = DEFAULT_BANNER } = useQuery({
    queryKey: ["storefront", "offerBanner"],
    queryFn: () => getOfferBanner(),
    staleTime: 60_000, // Cache for 1 minute
  });
  const imageUrl = banner.imageUrl;
  const internal = splitHref(banner.linkUrl);
  // Winter theme swaps the built-in Dashain artwork; a custom admin image still wins.
  const winterArt = useSiteTheme() === "winter" && imageUrl === DEFAULT_OFFER_IMAGE;

  const classes = cn(
    "group relative block overflow-hidden rounded-xl shadow-[0_6px_20px_-8px_rgba(179,15,31,0.45)]",
    "ring-1 ring-orange-200/70 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-10px_rgba(179,15,31,0.55)]",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    className,
  );
  const content = winterArt ? (
    <>
      <WinterPromoBanner />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
      />
    </>
  ) : (
    <>
      <img
        src={imageUrl}
        alt="Mega Sale — Battery Mandu batteries & inverters Dashain offer"
        width={1200}
        height={172}
        loading="eager"
        decoding="async"
        className="block aspect-[1200/172] h-auto w-full object-cover"
      />
      {imageUrl === DEFAULT_OFFER_IMAGE && <BannerMotion src={imageUrl} />}

      {/* light sweep on hover */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
      />
    </>
  );

  return internal ? (
    <Link
      to={internal.to as "/"}
      search={internal.search as never}
      aria-label="Special offers"
      className={classes}
    >
      {content}
    </Link>
  ) : (
    <a
      href={banner.linkUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Special offers"
      className={classes}
    >
      {content}
    </a>
  );
}
