/**
 * SEO HELPERS — ADS Wholesaler (client-safe)
 * ─────────────────────────────────────────────────────────────────────────────
 * Canonical URLs and schema.org JSON-LD used by route `head()` functions so
 * crawlers get correct, server-rendered SEO data on every page.
 */

import type { StoreConfig } from "@/config/store";
import type { Product } from "@/lib/products";
import type { StorefrontBrand, StorefrontCategory } from "@/lib/storefront-data";

/** Absolute URL for a path on the store's public domain (Admin → Settings → Website URL). */
export function absoluteUrl(siteUrl: string, path = "/"): string {
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Plain text trimmed to Google's ~160 character snippet, cut at a word. */
export function clampDescription(text: string, max = 160): string {
  const t = text
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).replace(/[\s,.;:—-]+$/, "")}…`;
}

/** A `<script type="application/ld+json">` entry for a route's head `scripts`. */
export function jsonLdScript(data: unknown) {
  // Escape "<" so product text can never close the script tag
  return {
    type: "application/ld+json",
    children: JSON.stringify(data).replace(/</g, "\\u003c"),
  };
}

/** Social profile links (unique). */
const sameAs = (config: StoreConfig) => [
  ...new Set(
    Object.values(config.social)
      .filter((v): v is string => !!v && /^https?:\/\//.test(v))
      .map((v) => v.trim()),
  ),
];

/** US phone numbers in international form: "(512) 555-0123" → "+1-5125550123". */
export function intlPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d+]/g, "");
  if (!digits) return null;
  if (digits.startsWith("+")) return digits;
  const local = digits.replace(/^001|^1(?=\d{10}$)/, "");
  return local.length === 10 ? `+1-${local}` : digits;
}

/** Best-effort structured address from one US address line: "123 Main St, Austin, TX 78701". */
function postalAddress(line: string) {
  const m = /,\s*([^,]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)\s*$/.exec(line);
  const locality = m?.[1]?.trim();
  const region = m?.[2];
  const postalCode = m?.[3];
  return {
    "@type": "PostalAddress",
    streetAddress: line,
    ...(locality ? { addressLocality: locality } : {}),
    ...(region ? { addressRegion: region } : {}),
    ...(postalCode ? { postalCode } : {}),
    addressCountry: "US",
  };
}

/** Names people type for the brand (joined / lower-case / site host). */
export function brandAlternateNames(name: string, siteUrl: string): string[] {
  const joined = name.replace(/\s+/g, "");
  const host = siteUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");
  return [...new Set([joined, joined.toLowerCase(), host])].filter(
    (n) => n && n !== name,
  );
}

/**
 * Store / organisation + website (homepage): an online wholesale grocery store with
 * address, phone and opening hours for brand and local searches.
 */
export function storeJsonLd(config: StoreConfig, logoUrl: string | null, description?: string) {
  const url = absoluteUrl(config.siteUrl);
  const phone = intlPhone(config.contact.phone);
  const logo = logoUrl
    ? /^https?:\/\//.test(logoUrl)
      ? logoUrl
      : absoluteUrl(config.siteUrl, logoUrl)
    : absoluteUrl(config.siteUrl, "/images/logoo.png");
  const alt = brandAlternateNames(config.name, config.siteUrl);
  const social = sameAs(config);
  return [
    {
      "@context": "https://schema.org",
      "@type": ["OnlineStore", "GroceryStore"],
      "@id": `${url}#store`,
      name: config.name,
      ...(alt.length ? { alternateName: alt } : {}),
      description: description || config.tagline,
      url,
      logo,
      image: logo,
      ...(config.contact.email ? { email: config.contact.email } : {}),
      ...(phone ? { telephone: phone } : {}),
      ...(config.contact.address ? { address: postalAddress(config.contact.address) } : {}),
      ...(config.contact.hours ? { openingHours: config.contact.hours } : {}),
      areaServed: { "@type": "State", name: "Texas" },
      currenciesAccepted: config.currencyCode,
      paymentAccepted: "Cash, business check",
      priceRange: "$",
      ...(phone
        ? {
            contactPoint: {
              "@type": "ContactPoint",
              contactType: "customer service",
              telephone: phone,
              areaServed: "US",
              availableLanguage: ["en", "es"],
            },
          }
        : {}),
      ...(social.length ? { sameAs: social } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${url}#website`,
      name: config.name,
      ...(alt.length ? { alternateName: alt } : {}),
      url,
      inLanguage: "en-US",
      publisher: { "@id": `${url}#store` },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${absoluteUrl(config.siteUrl, "/shop")}?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ];
}

/** FAQ rich result for a list of visible questions & answers. */
export function faqJsonLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((it) => ({
      "@type": "Question",
      name: it.q,
      acceptedAnswer: { "@type": "Answer", text: it.a },
    })),
  };
}

export function breadcrumbJsonLd(siteUrl: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(siteUrl, item.path),
    })),
  };
}

/** Product links on category/brand pages, helping crawlers understand listing order. */
export function productListJsonLd(siteUrl: string, products: Product[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: product.name,
      url: absoluteUrl(siteUrl, `/product/${product.id}`),
      ...(productImageUrls(product)[0] ? { image: productImageUrls(product)[0] } : {}),
    })),
  };
}

/** All photo URLs for a product: gallery first, then colour/option and variant photos. */
export function productImageUrls(p: Product): string[] {
  const urls = [
    ...p.images.map((img) => img.url),
    ...p.attributes.flatMap((a) => a.options.flatMap((o) => o.images ?? [])),
    ...p.variants.flatMap((v) => v.imageUrls ?? []),
  ];
  return [...new Set(urls.filter(Boolean))];
}

const activeVariants = (p: Product) => p.variants.filter((v) => v.isActive !== false);

function inStock(p: Product): boolean {
  const variants = activeVariants(p);
  if (p.trackInventory && !p.fulfilment?.allowBackorder && p.stockQty !== null && p.stockQty <= 0)
    return false;
  if (variants.length > 0) return variants.some((v) => v.stockQty === null || v.stockQty > 0);
  return (
    !p.trackInventory || p.stockQty === null || p.stockQty > 0 || !!p.fulfilment?.allowBackorder
  );
}

/** Product rich result (price, stock, brand, rating) for Google Shopping / search. */
export function productJsonLd(
  p: Product,
  config: StoreConfig,
  brand: StorefrontBrand | null | undefined,
  category: StorefrontCategory | null | undefined,
  description: string,
) {
  const url = absoluteUrl(config.siteUrl, `/product/${p.id}`);
  const variants = activeVariants(p);
  const prices = variants.length > 0 ? variants.map((v) => v.price) : [p.price];
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const availability = inStock(p) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  const seller = { "@type": "Organization", name: config.name };
  // Price valid for a year — Google warns when this is missing
  const priceValidUntil = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: p.name,
    description,
    url,
    image: productImageUrls(p),
    ...(p.sku ? { sku: p.sku } : {}),
    ...(brand ? { brand: { "@type": "Brand", name: brand.name } } : {}),
    ...(category ? { category: category.label } : {}),
    offers:
      low === high
        ? {
            "@type": "Offer",
            url,
            price: low,
            priceCurrency: config.currencyCode,
            availability,
            itemCondition: "https://schema.org/NewCondition",
            priceValidUntil,
            seller,
          }
        : {
            "@type": "AggregateOffer",
            url,
            lowPrice: low,
            highPrice: high,
            offerCount: prices.length,
            priceCurrency: config.currencyCode,
            availability,
            seller,
          },
    ...(p.ratingsCount > 0 && p.rating > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(p.rating.toFixed(1)),
            reviewCount: p.ratingsCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };
}
