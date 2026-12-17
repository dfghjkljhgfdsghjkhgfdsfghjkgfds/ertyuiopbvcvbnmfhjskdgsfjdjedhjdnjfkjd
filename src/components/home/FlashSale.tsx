import * as React from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgePercent, Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import { getStorefrontOnSaleProducts } from "@/lib/storefront-data";
import { getDiscountPercent, type Product } from "@/lib/products";
import { ProductCard } from "@/components/shop/ProductCard";
import { ScrollArrows } from "@/components/home/HomeSections";
import { useAuth } from "@/providers/AuthProvider";

/**
 * HOT DEALS TODAY — sits right under the hero. An orange "Deals of the Day" card on the left
 * (sign-up push for guests, shop-the-deals for buyers) and the biggest on-sale products
 * scrolling beside it. Guests see the deals; prices stay locked (server-side price gate).
 */

/** Counts down to the end of today (visitor's local time). Rendered after mount only. */
function DealsCountdown({ className }: { className?: string }) {
  const [left, setLeft] = React.useState<number | null>(null);
  React.useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(24, 0, 0, 0);
      setLeft(Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const parts = [
    { v: left === null ? 0 : Math.floor(left / 3600), label: "Hours" },
    { v: left === null ? 0 : Math.floor((left % 3600) / 60), label: "Min" },
    { v: left === null ? 0 : left % 60, label: "Sec" },
  ];
  return (
    <div className={cn("relative mt-3 flex gap-1 md:mt-4 md:gap-2", className)} role="timer" aria-label="Time left today">
      {parts.map((p) => (
        <div key={p.label} className="grid w-[34px] place-items-center rounded-md bg-white py-1 text-[#153153] shadow-sm md:w-[54px] md:rounded-xl md:py-2">
          <span className="text-sm font-extrabold leading-none tabular-nums md:text-xl">
            {left === null ? "--" : String(p.v).padStart(2, "0")}
          </span>
          <span className="mt-0.5 text-[6px] font-semibold uppercase tracking-wide md:mt-1 md:text-[9px] text-[#153153]/70">{p.label}</span>
        </div>
      ))}
    </div>
  );
}

export function FlashSale({
  className,
  initialProducts,
}: {
  className?: string;
  initialProducts?: Product[] | null;
}) {
  const { user } = useAuth();
  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ["flash-sale"],
    queryFn: () => getStorefrontOnSaleProducts({ data: 12 }) as Promise<Product[]>,
    staleTime: 60_000,
    ...(initialProducts ? { initialData: initialProducts } : {}),
  });

  const scroller = React.useRef<HTMLDivElement>(null);

  if (products.length === 0) return null;

  // Biggest real discount we can show (guests get no prices, so it may be 0)
  const maxOff = products.reduce(
    (m, p) => (p.priceHidden ? m : Math.max(m, getDiscountPercent(p))),
    0,
  );

  return (
    <section id="flash-sale" aria-labelledby="hot-deals-title" className={cn("scroll-mt-40", className)}>
      {/* Header */}
      <div className="mb-4 flex items-end justify-between gap-4 md:mb-6">
        <div className="min-w-0">
          <h2
            id="hot-deals-title"
            className="flex items-center gap-1.5 whitespace-nowrap text-xl font-extrabold tracking-tight text-[#153153] sm:gap-2 sm:text-2xl md:text-3xl"
          >
            <Flame className="size-5 shrink-0 fill-primary text-primary sm:size-6 md:size-7" aria-hidden />
            <span>
              Hot Deals <span className="text-primary">Today</span>
            </span>
          </h2>
          <span aria-hidden className="mt-2 block h-1 w-14 rounded-full bg-primary" />
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Link
            to="/specials"
            className="group inline-flex items-center gap-1 whitespace-nowrap text-xs font-bold text-[#153153] hover:text-primary sm:gap-1.5 sm:text-sm"
          >
            View All Deals
            <ArrowRight className="size-4 text-primary transition-transform group-hover:translate-x-1" />
          </Link>
          <ScrollArrows target={scroller} />
        </div>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-6">
        {/* Deals of the Day — mobile: text left + picture right; desktop: text on top, full-width picture below */}
        <div className="relative flex min-h-[130px] shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-[#ff6a13] to-[#f56808] text-white md:w-[420px] md:flex-col lg:w-[480px] xl:w-[600px]">
          <span aria-hidden className="absolute -right-6 -top-10 size-28 rounded-full bg-white/10" />

          <div className="relative z-10 flex w-[56%] flex-col p-4 sm:p-5 md:w-full md:p-6 md:pb-2">
            {/* Badge + heading on the left; desktop timer on the top-right beside them */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="hidden w-fit items-center gap-1.5 rounded-full bg-[#ffc619] px-3 py-1 text-xs font-bold text-[#153153] md:inline-flex">
                  <BadgePercent className="size-3.5" aria-hidden /> Special Offer
                </span>
                <h3 className="text-base font-extrabold leading-tight md:mt-3 md:text-2xl xl:text-[1.75rem]">
                  Deals of the Day
                </h3>
              </div>
              <DealsCountdown className="mt-0 hidden md:flex" />
            </div>

            {/* Mobile only: timer under the heading */}
            <DealsCountdown className="md:hidden" />

            {/* Desktop: subtitle on the left, button on the right */}
            <div className="mt-2 hidden flex-wrap items-end justify-between gap-3 md:flex">
              <p className="text-base leading-snug text-white/95">
                {maxOff > 0 ? (
                  <>
                    Save up to <span className="font-bold text-[#ffd23f]">{maxOff}% off</span>
                    <br />
                    on wholesale lines
                  </>
                ) : (
                  <>
                    Wholesale deals,
                    <br />
                    <span className="font-bold text-[#ffd23f]">unlocked for your business</span>
                  </>
                )}
              </p>
              {user ? (
                <Link
                  to="/specials"
                  className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-[#153153] px-6 text-sm font-bold text-white transition-colors hover:bg-[#0e2340]"
                >
                  Shop Now <ArrowRight className="size-4" />
                </Link>
              ) : (
                <Link
                  to="/auth"
                  search={{ tab: "register" }}
                  className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-[#153153] px-6 text-sm font-bold text-white transition-colors hover:bg-[#0e2340]"
                >
                  Open free account <ArrowRight className="size-4" />
                </Link>
              )}
            </div>
          </div>

          {/* Mobile: the button is hidden, so the whole card links to the deals */}
          <Link to="/specials" aria-label="Shop today's deals" className="absolute inset-0 z-20 md:hidden" />
          <img
            src="/images/today deal.png"
            alt=""
            aria-hidden
            loading="lazy"
            className="pointer-events-none absolute bottom-0 right-0 h-full w-[50%] object-cover object-center md:relative md:mt-auto md:h-[210px] md:w-full md:object-cover md:object-[center_80%] lg:h-[230px] xl:h-[250px]"
          />
        </div>

        {/* Products — horizontally scrollable, three visible on wide screens */}
        <div
          ref={scroller}
          className="no-scrollbar -mx-4 flex min-w-0 flex-1 snap-x items-start gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 md:py-2 sm:px-0 md:gap-5"
        >
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              className="w-[170px] shrink-0 snap-start sm:w-[210px] xl:w-[calc((100%-2.5rem)/3)]"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
