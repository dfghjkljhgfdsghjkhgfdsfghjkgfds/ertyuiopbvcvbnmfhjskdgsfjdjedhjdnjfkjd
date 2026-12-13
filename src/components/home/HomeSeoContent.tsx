/**
 * HOMEPAGE SEO CONTENT — grocery wholesale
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
    title: `${name} — Wholesale Grocery Supplier for Texas Businesses`,
    description: `${name} supplies Texas restaurants, cafés, convenience stores and grocers with fresh produce, dairy, meat, pantry staples, beverages and household goods by the case. Register free to see wholesale prices.`,
    h1: `${name} — B2B wholesale groceries delivered across Texas`,
  };
}

export const HOME_FAQ = (name: string) => [
  {
    q: `Who can buy from ${name}?`,
    a: "We sell wholesale to businesses — restaurants, cafés, food trucks, caterers, convenience stores, grocers and offices. Create a free business account to see prices and order.",
  },
  {
    q: "Why can't I see prices?",
    a: "Wholesale prices are only shown to registered business customers. Register or sign in and every price on the site unlocks instantly.",
  },
  {
    q: "Where do you deliver?",
    a: "We deliver across Texas on scheduled routes. Your delivery day and any delivery charge are shown at checkout for your address.",
  },
  {
    q: "How do I pay?",
    a: "Pay on delivery by cash or business check. Card payments are coming soon.",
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
          Wholesale groceries for Texas businesses
        </h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">{name}</strong> is a B2B grocery supplier for
            Texas restaurants, cafés, convenience stores, caterers and independent grocers. Order{" "}
            <strong>fresh produce</strong>, <strong>dairy &amp; eggs</strong>,{" "}
            <strong>meat &amp; seafood</strong>, <strong>pantry staples</strong>, beverages and
            household supplies by the case — all in one delivery.
          </p>
          <p>
            Register free to unlock wholesale case pricing, then reorder your regulars in a few taps.
            {config.shipping.codAvailable ? " Pay on delivery by cash or business check." : ""}
            {free ? ` Orders above ${formatPrice(free)} qualify for free delivery.` : ""}
          </p>
        </div>

        {categories.length > 0 && (
          <>
            <h3 className="mt-5 text-sm font-bold text-foreground">Popular departments</h3>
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
