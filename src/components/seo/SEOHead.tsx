import { useEffect } from "react";

/**
 * SEO HEAD COMPONENT — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Manages SEO meta tags for better search engine optimization
 * Optimized for batteries, inverters, and lights e-commerce
 */

type SEOHeadProps = {
  title?: string;
  description?: string;
  keywords?: string;
  canonical?: string;
  ogImage?: string;
  ogType?: "website" | "product" | "article";
  productSchema?: {
    name: string;
    description: string;
    image: string;
    price: number;
    currency: string;
    availability: "InStock" | "OutOfStock";
    brand: string;
    sku: string;
  };
};

const DEFAULT_TITLE = "ADS Wholesaler - Wholesale Grocery Supplier for Texas Businesses";
const DEFAULT_DESCRIPTION =
  "Wholesale groceries for Texas restaurants, cafés, convenience stores and grocers — produce, dairy, meat, pantry staples, beverages and household supplies by the case.";
const DEFAULT_KEYWORDS =
  "wholesale grocery texas, grocery distributor, restaurant supply, bulk groceries, wholesale produce, foodservice supplier, case pricing";
const SITE_URL = "https://www.adswholesaler.com";

export function SEOHead({
  title,
  description = DEFAULT_DESCRIPTION,
  keywords = DEFAULT_KEYWORDS,
  canonical,
  ogImage = `${SITE_URL}/og-image.jpg`,
  ogType = "website",
  productSchema,
}: SEOHeadProps) {
  const fullTitle = title ? `${title} | ADS Wholesaler` : DEFAULT_TITLE;
  const canonicalUrl = canonical || SITE_URL;

  useEffect(() => {
    // Update document title
    document.title = fullTitle;

    // Update meta tags
    updateMetaTag("description", description);
    updateMetaTag("keywords", keywords);

    // Open Graph tags
    updateMetaTag("og:title", fullTitle, "property");
    updateMetaTag("og:description", description, "property");
    updateMetaTag("og:image", ogImage, "property");
    updateMetaTag("og:url", canonicalUrl, "property");
    updateMetaTag("og:type", ogType, "property");
    updateMetaTag("og:site_name", "ADS Wholesaler", "property");

    // Twitter Card tags
    updateMetaTag("twitter:card", "summary_large_image");
    updateMetaTag("twitter:title", fullTitle);
    updateMetaTag("twitter:description", description);
    updateMetaTag("twitter:image", ogImage);

    // Canonical link
    updateCanonical(canonicalUrl);

    // Structured data (Product schema)
    if (productSchema) {
      updateProductSchema(productSchema);
    }
  }, [fullTitle, description, keywords, canonicalUrl, ogImage, ogType, productSchema]);

  return null; // This component doesn't render anything
}

// Helper function to update meta tags
function updateMetaTag(name: string, content: string, attribute: "name" | "property" = "name") {
  let element = document.querySelector(`meta[${attribute}="${name}"]`);

  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, name);
    document.head.appendChild(element);
  }

  element.setAttribute("content", content);
}

// Helper function to update canonical link
function updateCanonical(url: string) {
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement;

  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    document.head.appendChild(link);
  }

  link.href = url;
}

// Helper function to add Product structured data
function updateProductSchema(product: SEOHeadProps["productSchema"]) {
  if (!product) return;

  // Remove existing product schema
  const existingScript = document.querySelector(
    'script[type="application/ld+json"][data-schema="product"]',
  );
  if (existingScript) {
    existingScript.remove();
  }

  const schema = {
    "@context": "https://schema.org/",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.image,
    brand: {
      "@type": "Brand",
      name: product.brand,
    },
    sku: product.sku,
    offers: {
      "@type": "Offer",
      url: window.location.href,
      priceCurrency: product.currency,
      price: product.price,
      availability: `https://schema.org/${product.availability}`,
      seller: {
        "@type": "Organization",
        name: "ADS Wholesaler",
      },
    },
  };

  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.setAttribute("data-schema", "product");
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
}

// Organization Schema (add this globally)
export function addOrganizationSchema() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: "ADS Wholesaler",
    description:
      "Wholesale grocery supplier for Texas businesses",
    url: SITE_URL,
    logo: `${SITE_URL}/images/logoo.png`,
    image: `${SITE_URL}/og-image.jpg`,
    priceRange: "$$",
    address: {
      "@type": "PostalAddress",
      addressRegion: "TX",
      addressCountry: "US",
    },
    sameAs: [
      // Add your social media links
    ],
  };

  const existingScript = document.querySelector(
    'script[type="application/ld+json"][data-schema="organization"]',
  );
  if (existingScript) return;

  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.setAttribute("data-schema", "organization");
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
}
