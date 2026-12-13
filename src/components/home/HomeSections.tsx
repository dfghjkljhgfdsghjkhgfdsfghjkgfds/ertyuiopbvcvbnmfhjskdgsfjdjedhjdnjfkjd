import * as React from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  Box,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Gift,
  Headset,
  Leaf,
  Percent,
  Phone,
  RotateCcw,
  ShieldCheck,
  Star,
  Truck,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { imgUrl } from "@/lib/image-url";
import { useCatalog, useStoreConfig } from "@/providers/StoreProvider";

// ─── Shared section header ────────────────────────────────────────────────────

export function SectionTitle({
  title,
  subtitle,
  href,
  linkLabel = "View all",
  className,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  href?: string | undefined;
  linkLabel?: string;
  className?: string;
  /** Extra controls on the right (e.g. scroll arrows) */
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("mb-4 flex items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <h2 className="text-xl font-extrabold tracking-tight text-foreground md:text-2xl">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {href && (
          <Link
            to={href as "/"}
            className="group inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline"
          >
            {linkLabel}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
        {children}
      </div>
    </div>
  );
}

/** Round prev/next buttons for horizontal scrollers */
export function ScrollArrows({ target }: { target: React.RefObject<HTMLDivElement | null> }) {
  const scroll = (dir: number) =>
    target.current?.scrollBy({ left: dir * target.current.clientWidth * 0.8, behavior: "smooth" });
  const btn =
    "hidden size-9 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-primary sm:grid";
  return (
    <>
      <button type="button" onClick={() => scroll(-1)} aria-label="Scroll left" className={btn}>
        <ChevronLeft className="size-4" />
      </button>
      <button type="button" onClick={() => scroll(1)} aria-label="Scroll right" className={btn}>
        <ChevronRight className="size-4" />
      </button>
    </>
  );
}

// ─── Shop by category ─────────────────────────────────────────────────────────

export function CategoryShowcase({ className }: { className?: string }) {
  const { categories } = useCatalog();
  const scroller = React.useRef<HTMLDivElement>(null);
  if (categories.length === 0) return null;
  return (
    <section aria-label="Shop by category" className={className}>
      <SectionTitle title="Shop by category" href="/categories" linkLabel="All categories">
        <ScrollArrows target={scroller} />
      </SectionTitle>
      <div
        ref={scroller}
        className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 md:gap-4"
      >
        {categories.map((c) => (
          <Link
            key={c.id}
            to="/shop"
            search={{ cat: c.slug }}
            className="group flex w-[88px] shrink-0 snap-start flex-col items-center text-center sm:w-[108px] lg:w-[118px]"
          >
            <span className="relative block aspect-square w-full overflow-hidden rounded-full border-2 border-transparent bg-secondary transition-colors group-hover:border-primary">
              {c.image && (
                <img
                  src={imgUrl(c.image, 240)}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
              )}
            </span>
            <span className="mt-2 line-clamp-2 text-xs font-semibold leading-tight text-foreground group-hover:text-primary sm:text-[13px]">
              {c.label}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

// ─── Service strip (Admin → Settings → Homepage trust bar) ───────────────────

const TRUST_ICONS: Record<string, LucideIcon> = {
  truck: Truck,
  shield: ShieldCheck,
  returns: RotateCcw,
  support: Headset,
  percent: Percent,
  card: CreditCard,
  gift: Gift,
  clock: Clock,
  star: Star,
  zap: Zap,
  leaf: Leaf,
  box: Box,
  phone: Phone,
  wallet: Wallet,
};

export function TrustStrip({ className }: { className?: string }) {
  const config = useStoreConfig();
  const items = (config.display.trustBar ?? []).filter((t) => t.enabled && t.title).slice(0, 4);
  if (items.length === 0) return null;
  return (
    <section
      aria-label="Our service"
      className={cn("rounded-2xl border border-border bg-card", className)}
    >
      <ul className="grid grid-cols-2 divide-border lg:grid-cols-4 lg:divide-x">
        {items.map((t, i) => {
          const Icon = TRUST_ICONS[t.icon] ?? BadgeCheck;
          return (
            <li key={i} className="flex items-center gap-3 px-4 py-3.5">
              <Icon className="size-6 shrink-0 text-primary" strokeWidth={1.8} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-foreground">{t.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{t.sub}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
