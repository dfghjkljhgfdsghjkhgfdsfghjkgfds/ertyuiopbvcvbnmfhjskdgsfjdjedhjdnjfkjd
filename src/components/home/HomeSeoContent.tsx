/**
 * HOMEPAGE SEO CONTENT — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * A short, readable "about the store" block + FAQ at the bottom of the
 * homepage. Search engines rank pages on visible text and internal links, and
 * a homepage made only of banners and product tiles gives them very little to
 * work with. The FAQ is also emitted as FAQPage JSON-LD from routes/index.tsx.
 *
 * Edit the copy here (keep it honest — only things the store really offers).
 */

import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/config/store";
import { useCatalog, useStoreConfig } from "@/providers/StoreProvider";

export function homeSeoDefaults(name: string) {
  return {
    title: `${name} — Inverters, Batteries, Lithium & LED Lights Online in Nepal`,
    description: `Shop inverters, inverter batteries, lithium batteries, solar, online UPS, LED wall & outdoor lights, CCTV and switches at ${name}. Genuine brands, best prices and fast delivery across Nepal.`,
    h1: `${name} — Buy Inverters, Batteries, Lithium Batteries & LED Lights Online in Nepal`,
  };
}

export const HOME_FAQ = (name: string) => [
  {
    q: `What does ${name} sell?`,
    a: `${name} sells inverters, inverter and tubular batteries, lithium batteries, solar products, online UPS, LED wall lights, outdoor and gate lights, festival lights, CCTV cameras, switches and other electrical products.`,
  },
  {
    q: "Do you deliver all over Nepal?",
    a: "Yes. We deliver inside Kathmandu valley and to other cities across Nepal. Delivery time and charges are shown at checkout for your address.",
  },
  {
    q: "Which inverter and battery should I buy for my home?",
    a: "Add up the watts of the appliances you want to run during a power cut, then pick an inverter rated above that load and a battery big enough for the hours you need. Our team can help you choose — contact us with your load and backup hours.",
  },
  {
    q: "Are the products genuine and under warranty?",
    a: "We sell genuine branded products. Warranty terms are listed on each product page.",
  },
];

export function HomeSeoContent({ className }: { className?: string }) {
  const config = useStoreConfig();
  const { categories } = useCatalog();
  const name = config.name;
  const free = config.shipping.freeShippingThreshold;
  const faq = HOME_FAQ(name);

  return (
    <section
      aria-labelledby="home-about-title"
      className={cn(
        "grid gap-6 rounded-2xl border border-border bg-card p-5 sm:p-7 lg:grid-cols-[1.15fr_1fr] lg:gap-10",
        className,
      )}
    >
      <div>
        <h2
          id="home-about-title"
          className="text-lg font-extrabold tracking-tight text-foreground sm:text-xl"
        >
          Inverters, batteries &amp; lights — shop online in Nepal
        </h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">{name}</strong> is an online store for power
            backup and lighting. Find home and office <strong>inverters</strong>, long-life{" "}
            <strong>inverter batteries</strong>, <strong>lithium batteries</strong> and solar
            products to stay ready for load-shedding, plus modern <strong>LED wall lights</strong>,
            outdoor and gate lights, festival lights, CCTV cameras and switches.
          </p>
          <p>
            Compare prices and specifications, read customer reviews and order in a few taps.
            {config.shipping.codAvailable ? " Pay with cash on delivery or online." : ""}
            {free ? ` Orders above ${formatPrice(free)} qualify for free delivery.` : ""}
          </p>
        </div>

        {categories.length > 0 && (
          <>
            <h3 className="mt-5 text-sm font-bold text-foreground">Popular categories</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {categories.slice(0, 14).map((c) => (
                <li key={c.id}>
                  <Link
                    to="/shop"
                    search={{ cat: c.slug } as never}
                    className="inline-block rounded-full border border-border px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    {c.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/blog"
                  className="inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  Buying guides &amp; blog
                </Link>
              </li>
            </ul>
          </>
        )}
      </div>

      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-foreground sm:text-xl">
          Frequently asked questions
        </h2>
        <div className="mt-3 divide-y divide-border rounded-xl border border-border">
          {faq.map((item, i) => (
            <details key={item.q} className="group px-4 py-3" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                <h3 className="text-sm font-semibold">{item.q}</h3>
                <ChevronDown
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
