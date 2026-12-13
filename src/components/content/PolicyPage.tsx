/**
 * POLICY PAGE — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Shared layout for Shipping / Return / Privacy / Terms pages. Content comes
 * from Admin → Settings → Pages. `policyHead` builds the SEO tags.
 */

import { Link } from "@tanstack/react-router";
import {
  FileText,
  MessageCircle,
  Phone,
  RotateCcw,
  Shield,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { CONTENT_PAGES, type ContentPageKey } from "@/config/pages";
import { storeConfig, type StoreConfig } from "@/config/store";
import type { StorefrontBootstrap } from "@/lib/storefront-data";
import { absoluteUrl, breadcrumbJsonLd, jsonLdScript } from "@/lib/seo";
import { useStoreConfig } from "@/providers/StoreProvider";
import { openSellerChat } from "@/components/chat/chat-events";
import { RichText, fillPlaceholders, richTextHeadings } from "./RichText";

const ICONS: Record<ContentPageKey, LucideIcon> = {
  shipping: Truck,
  returns: RotateCcw,
  privacy: Shield,
  terms: FileText,
};

/** Placeholder values for {store} {email} {phone} {address} {hours} */
export function contentVars(config: StoreConfig) {
  return {
    store: config.name,
    email: config.contact.email ?? "our support email",
    phone: config.contact.phone ?? "our support number",
    address: config.contact.address ?? "our store",
    hours: config.contact.hours ?? "business hours",
  };
}

export function policyHead(key: ContentPageKey, boot: StorefrontBootstrap | null | undefined) {
  const config = boot?.config ?? storeConfig;
  const page = config.pages[key];
  const path = CONTENT_PAGES.find((p) => p.key === key)?.path ?? "/";
  const vars = contentVars(config);
  const title = `${fillPlaceholders(page.title, vars)} — ${config.name}`;
  const description = fillPlaceholders(page.intro, vars) || title;
  const url = absoluteUrl(config.siteUrl, path);
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: [
      jsonLdScript(
        breadcrumbJsonLd(config.siteUrl, [
          { name: "Home", path: "/" },
          { name: page.title, path },
        ]),
      ),
    ],
  };
}

export function PolicyPage({ pageKey }: { pageKey: ContentPageKey }) {
  const config = useStoreConfig();
  const vars = contentVars(config);
  const page = config.pages[pageKey];
  const body = fillPlaceholders(page.body, vars);
  const headings = richTextHeadings(body);
  const Icon = ICONS[pageKey];
  const others = CONTENT_PAGES.filter((p) => p.key !== pageKey);

  return (
    <div className="bg-background pb-16">
      {/* Header */}
      <div className="border-b border-orange-100 bg-gradient-to-br from-orange-50 via-amber-50 to-background">
        <div className="mx-auto max-w-6xl px-4 py-10 md:px-6 md:py-14">
          <nav aria-label="Breadcrumb" className="mb-4 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">
              Home
            </Link>
            <span className="mx-1.5">/</span>
            <span className="text-foreground">{page.title}</span>
          </nav>
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg md:size-14">
              <Icon className="size-6 md:size-7" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-4xl">
                {fillPlaceholders(page.title, vars)}
              </h1>
              {page.intro && (
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground md:text-base">
                  {fillPlaceholders(page.intro, vars)}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-8 md:px-6 lg:grid-cols-[220px_1fr] lg:pt-10">
        {/* On this page */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-6">
            {headings.length > 1 && (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  On this page
                </p>
                <ul className="space-y-1.5 border-l border-border text-sm">
                  {headings.map((h) => (
                    <li key={h.id}>
                      <a
                        href={`#${h.id}`}
                        className="-ml-px block border-l-2 border-transparent pl-3 text-slate-600 hover:border-primary hover:text-foreground"
                      >
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                More policies
              </p>
              <ul className="space-y-1.5 text-sm">
                {others.map((p) => (
                  <li key={p.key}>
                    <Link to={p.path} className="text-slate-600 hover:text-primary">
                      {config.pages[p.key].title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>

        <div className="min-w-0 space-y-8">
          <article className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-8">
            <RichText source={body} />
          </article>

          {/* Help box */}
          <div className="flex flex-col gap-4 rounded-2xl border border-orange-100 bg-orange-50/60 p-5 md:flex-row md:items-center md:justify-between md:p-6">
            <div>
              <p className="font-semibold text-foreground">Still have questions?</p>
              <p className="text-sm text-muted-foreground">Our team is happy to help.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openSellerChat({ title: page.title })}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
              >
                <MessageCircle className="size-4" /> Chat with us
              </button>
              {config.contact.phone && (
                <a
                  href={`tel:${config.contact.phone.replace(/[^\d+]/g, "")}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-accent"
                >
                  <Phone className="size-4" /> {config.contact.phone}
                </a>
              )}
              <Link
                to="/contact"
                className="inline-flex items-center rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-accent"
              >
                Contact page
              </Link>
            </div>
          </div>

          {/* Other policies on mobile */}
          <div className="flex flex-wrap gap-2 lg:hidden">
            {others.map((p) => (
              <Link
                key={p.key}
                to={p.path}
                className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-slate-600"
              >
                {config.pages[p.key].title}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
