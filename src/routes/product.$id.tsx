import * as React from "react";
import { cardKey, splitVariantCards } from "@/lib/variants";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useCatalog } from "@/providers/StoreProvider";
import { getStorefrontPublishedProducts } from "@/lib/storefront-data";
import { formatPrice, storeConfig } from "@/config/store";
import { loadBootstrap } from "@/lib/bootstrap-query";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  clampDescription,
  jsonLdScript,
  productImageUrls,
  productJsonLd,
} from "@/lib/seo";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductBuyBox } from "@/components/product/ProductBuyBox";
import { useWishlist } from "@/lib/wishlist";
import { getDiscountPercent } from "@/lib/products";
import { ProductTabs } from "@/components/product/ProductTabs";
import { ProductBreadcrumb } from "@/components/product/ProductBreadcrumb";
import { ProductCard } from "@/components/shop/ProductCard";
import { SectionHeading } from "@/components/shop/SectionHeading";
import { useStoreConfig } from "@/providers/StoreProvider";
import { useQuery } from "@tanstack/react-query";
import type { Product } from "@/lib/products";

/**
 * PRODUCT DETAIL PAGE — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Flipkart-inspired product page structure:
 *
 * ┌──────────────────────────────────────────────────────────┐
 * │  Breadcrumb                                              │
 * ├─────────────────────────┬────────────────────────────────┤
 * │  Image Gallery          │  Info Panel                    │
 * │  (thumbnails + main)    │  (price, variants, CTA, meta)  │
 * ├─────────────────────────┴────────────────────────────────┤
 * │  Product Tabs (Highlights / Specs / Description /Reviews)│
 * ├──────────────────────────────────────────────────────────┤
 * │  Related Products  (same category)                       │
 * ├──────────────────────────────────────────────────────────┤
 * │  Similar Products  (same brand, different products)      │
 * └──────────────────────────────────────────────────────────┘
 *
 * Products are now fetched from the database when USE_DB=true so that
 * admin panel changes are immediately visible on the storefront.
 */

// ─── Server functions ─────────────────────────────────────────────────────────

const getStorefrontProduct = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const USE_DB = process.env["USE_DB"] !== "false";
    if (!USE_DB) {
      const { getProduct } = await import("@/lib/products");
      return (await import("@/lib/price-gate.server")).gatePrices(getProduct(id) ?? null);
    }
    const { dbGetProduct } = await import("@/lib/db/repositories/products.repo");
    return (await import("@/lib/price-gate.server")).gatedCachedRead("dbGetProduct", [id], () =>
      dbGetProduct(id),
    );
  });

const getStorefrontProductSpecifications = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const USE_DB = process.env["USE_DB"] !== "false";
    if (!USE_DB) return [];
    const { dbGetProductSpecifications } = await import("@/lib/db/repositories/catalog-write.repo");
    return dbGetProductSpecifications(id);
  });

const getStorefrontRelated = createServerFn({ method: "GET" })
  .validator((input: { categorySlug: string; productId: string; limit: number }) => input)
  .handler(async ({ data: { categorySlug, productId, limit } }) => {
    const USE_DB = process.env["USE_DB"] !== "false";
    if (!USE_DB) {
      const { getPublishedProducts } = await import("@/lib/products");
      return (await import("@/lib/price-gate.server")).gatePrices(
        getPublishedProducts()
          .filter((p) => p.isPublished && p.id !== productId && p.categorySlug === categorySlug)
          .slice(0, limit),
      );
    }
    const { dbGetProductsByCategory } = await import("@/lib/db/repositories/products.repo");
    const products = await (await import("@/lib/price-gate.server")).gatedCachedRead("dbGetProductsByCategory", [categorySlug], () =>
      dbGetProductsByCategory(categorySlug),
    );
    return products.filter((p) => p.id !== productId).slice(0, limit);
  });

const getStorefrontByBrand = createServerFn({ method: "GET" })
  .validator((input: { brandId: string; productId: string }) => input)
  .handler(async ({ data: { brandId, productId } }) => {
    const USE_DB = process.env["USE_DB"] !== "false";
    if (!USE_DB) {
      const { getProductsByBrand } = await import("@/lib/products");
      return (await import("@/lib/price-gate.server")).gatePrices(
        getProductsByBrand(brandId)
          .filter((p) => p.id !== productId)
          .slice(0, 4),
      );
    }
    const { dbGetProductsByBrand } = await import("@/lib/db/repositories/products.repo");
    const products = await (await import("@/lib/price-gate.server")).gatedCachedRead("dbGetProductsByBrand", [brandId], () => dbGetProductsByBrand(brandId));
    return products.filter((p) => p.id !== productId).slice(0, 4);
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/product/$id")({
  // Optional option pre-selection from split listing cards, e.g. ?colour=Black
  validateSearch: (s: Record<string, unknown>): Record<string, string> =>
    Object.fromEntries(
      Object.entries(s)
        .filter(([k, v]) => /^[a-z0-9-]{1,40}$/.test(k) && typeof v === "string" && v.length <= 80)
        .slice(0, 6),
    ) as Record<string, string>,
  loader: async ({ params, context }) => {
    const [product, specifications, boot] = await Promise.all([
      getStorefrontProduct({ data: params.id }),
      getStorefrontProductSpecifications({ data: params.id }),
      loadBootstrap(context.queryClient),
    ]);
    if (!product) throw notFound();
    return { product, specifications, boot };
  },

  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: `Product not found — ${storeConfig.name}` },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const { product, boot } = loaderData;
    const brand = product.brand ? boot?.brands.find((b) => b.id === product.brand) : null;
    const cat = boot?.categories.find((c) => c.slug === product.categorySlug);
    const config = boot?.config ?? storeConfig;
    const storeName = config.name;
    const url = absoluteUrl(config.siteUrl, `/product/${product.id}`);
    // Auto SEO when the product has none: "<name> Wholesale" is how buyers search.
    const withBrand =
      brand && !product.name.toLowerCase().includes(brand.name.toLowerCase())
        ? `${brand.name} ${product.name}`
        : product.name;
    const title = product.seo?.title || `${withBrand} Wholesale | ${storeName}`;
    const description = clampDescription(
      product.seo?.description ||
        `Buy ${withBrand} wholesale for your business. ${
          product.shortDescription?.trim() ||
          `Case-pack ${cat ? cat.label.toLowerCase() : "groceries"} at wholesale prices.`
        } Delivery across Texas from ${storeName}.`,
    );

    return {
      meta: [
        { title },
        { name: "description", content: description },
        ...(product.seo?.keywords ? [{ name: "keywords", content: product.seo.keywords }] : []),
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { property: "og:url", content: url },
        ...productImageUrls(product)
          .slice(0, 1)
          .map((src) => ({ property: "og:image", content: src })),
        ...(product.priceHidden
          ? []
          : [
              { property: "product:price:amount", content: String(product.price) },
              { property: "product:price:currency", content: config.currencyCode },
            ]),
        ...(product.isPublished ? [] : [{ name: "robots", content: "noindex" }]),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        jsonLdScript(productJsonLd(product, config, brand, cat, description)),
        jsonLdScript(
          breadcrumbJsonLd(config.siteUrl, [
            { name: "Home", path: "/" },
            ...(cat
              ? [{ name: cat.label, path: `/shop?cat=${encodeURIComponent(cat.slug)}` }]
              : []),
            { name: product.name, path: `/product/${product.id}` },
          ]),
        ),
      ],
    };
  },

  component: ProductPage,
});

// ─── Page component ───────────────────────────────────────────────────────────

function ProductPage() {
  const preset = Route.useSearch();
  const { product, specifications } = Route.useLoaderData();
  const config = useStoreConfig();
  const { getBrand } = useCatalog();
  const { toggleItem, isWishlisted } = useWishlist();
  // The buy box swaps in the selected variant's / colour's photos.
  // Tagged with the product id so photos never leak to the next product page
  // (a reset effect here would run after the buy box's and wipe its photos).
  const [picked, setPicked] = React.useState<{ id: string; images: Product["images"] | null }>({
    id: product.id,
    images: null,
  });
  const variantImages = picked.id === product.id ? picked.images : null;
  const setVariantImages = React.useCallback(
    (images: Product["images"] | null) => setPicked({ id: product.id, images }),
    [product.id],
  );

  // Related: same category, exclude current
  const { data: related = [] } = useQuery<Product[]>({
    queryKey: ["product-related", product.id, product.categorySlug],
    queryFn: () =>
      getStorefrontRelated({
        data: {
          categorySlug: product.categorySlug,
          productId: product.id,
          limit: config.display.relatedProductsCount,
        },
      }),
    staleTime: 60_000,
  });

  // Similar: same brand, different product
  const { data: similar = [] } = useQuery<Product[]>({
    queryKey: ["product-similar", product.id, product.brand],
    queryFn: async () => {
      if (product.brand) {
        const byBrand = await getStorefrontByBrand({
          data: { brandId: product.brand, productId: product.id },
        });
        if (byBrand.length > 0) return byBrand;
      }
      // Fallback: show other published products
      const all = await getStorefrontPublishedProducts({ data: undefined });
      return all
        .filter((p) => p.id !== product.id && p.categorySlug !== product.categorySlug)
        .slice(0, 4);
    },
    staleTime: 60_000,
  });

  return (
    <div className="mx-auto max-w-7xl pb-24 md:px-6 md:pb-16">
      {/* ── Breadcrumb ─────────────────────────────────────────────── */}
      <ProductBreadcrumb product={product} className="px-4 py-3 md:px-0" />

      {/* ── Hero: Gallery (left, scrolls) + Buy box (right, sticky) ── */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,_11fr)_minmax(0,_9fr)] md:gap-8 lg:gap-10">
        <ProductGallery
          images={variantImages ?? product.images}
          videos={product.videos ?? []}
          mediaOrder={product.mediaOrder ?? []}
          productName={product.name}
          wishlisted={isWishlisted(product.id)}
          onToggleWishlist={() => toggleItem(product)}
          discountPercent={getDiscountPercent(product)}
          className="md:sticky md:top-[84px] md:self-start"
        />
        <div className="px-4 md:sticky md:top-[84px] md:self-start md:px-0">
          <ProductBuyBox
            key={product.id}
            product={product}
            preset={preset}
            onImagesChange={setVariantImages}
          />
        </div>
      </div>

      {/* ── Product Tabs (target of "All details") ─────────────────── */}
      <div className="px-4 md:px-0">
        <ProductTabs
          product={product}
          specifications={specifications}
          className="mt-8 scroll-mt-24"
        />
      </div>

      {/* ── Related Products ───────────────────────────────────────── */}
      {related.length > 0 && (
        <section aria-label="Related products" className="mt-10 px-4 md:px-0">
          <SectionHeading
            title="You May Also Like"
            subtitle="More from this category"
            viewAllHref={`/shop?cat=${product.categorySlug}`}
            viewAllLabel="View all"
            size="md"
            className="mb-4"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {splitVariantCards(related).map((p) => (
              <ProductCard key={cardKey(p)} product={p} variant="default" />
            ))}
          </div>
        </section>
      )}

      {/* ── Similar Products ───────────────────────────────────────── */}
      {similar.length > 0 && (
        <section aria-label="Similar products" className="mt-10 px-4 md:px-0">
          <SectionHeading
            title="Similar Products"
            subtitle={
              product.brand
                ? `More from ${getBrand(product.brand)?.name ?? "this brand"}`
                : "You might also want"
            }
            viewAllHref="/shop"
            viewAllLabel="Browse all"
            size="md"
            className="mb-4"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {splitVariantCards(similar).map((p) => (
              <ProductCard key={cardKey(p)} product={p} variant="default" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
