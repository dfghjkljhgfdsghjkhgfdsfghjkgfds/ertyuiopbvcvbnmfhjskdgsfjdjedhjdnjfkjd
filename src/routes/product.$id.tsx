import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getCategoryBySlug } from "@/config/categories";
import { getBrandById } from "@/lib/brands";
import { storeConfig } from "@/config/store";
import { ProductImageGallery } from "@/components/product/ProductImageGallery";
import { ProductInfoPanel } from "@/components/product/ProductInfoPanel";
import { ProductTabs } from "@/components/product/ProductTabs";
import { ProductBreadcrumb } from "@/components/product/ProductBreadcrumb";
import { ProductCard } from "@/components/shop/ProductCard";
import { SectionHeading } from "@/components/shop/SectionHeading";
import { useStoreConfig } from "@/providers/StoreProvider";
import { useQuery } from "@tanstack/react-query";
import type { Product } from "@/lib/products";

/**
 * PRODUCT DETAIL PAGE — LightMart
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
    const USE_DB = process.env["USE_DB"] === "true";
    if (!USE_DB) {
      const { getProduct } = await import("@/lib/products");
      return getProduct(id) ?? null;
    }
    const { dbGetProduct } = await import("@/lib/db/repositories/products.repo");
    return dbGetProduct(id);
  });

const getStorefrontRelated = createServerFn({ method: "GET" })
  .validator((input: { categorySlug: string; productId: string; limit: number }) => input)
  .handler(async ({ data: { categorySlug, productId, limit } }) => {
    const USE_DB = process.env["USE_DB"] === "true";
    if (!USE_DB) {
      const { getPublishedProducts } = await import("@/lib/products");
      return getPublishedProducts()
        .filter((p) => p.isPublished && p.id !== productId && p.categorySlug === categorySlug)
        .slice(0, limit);
    }
    const { dbGetProductsByCategory } = await import("@/lib/db/repositories/products.repo");
    const products = await dbGetProductsByCategory(categorySlug);
    return products.filter((p) => p.id !== productId).slice(0, limit);
  });

const getStorefrontByBrand = createServerFn({ method: "GET" })
  .validator((input: { brandId: string; productId: string }) => input)
  .handler(async ({ data: { brandId, productId } }) => {
    const USE_DB = process.env["USE_DB"] === "true";
    if (!USE_DB) {
      const { getProductsByBrand } = await import("@/lib/products");
      return getProductsByBrand(brandId).filter((p) => p.id !== productId).slice(0, 4);
    }
    const { dbGetProductsByBrand } = await import("@/lib/db/repositories/products.repo");
    const products = await dbGetProductsByBrand(brandId);
    return products.filter((p) => p.id !== productId).slice(0, 4);
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/product/$id")({
  loader: async ({ params }) => {
    const product = await getStorefrontProduct({ data: params.id });
    if (!product) throw notFound();
    return { product };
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
    const { product } = loaderData;
    const brand = product.brand ? getBrandById(product.brand) : null;
    const cat = getCategoryBySlug(product.categorySlug);
    const title = `${product.name}${brand ? ` — ${brand.name}` : ""} | ${storeConfig.name}`;
    const description =
      product.shortDescription ||
      `Buy ${product.name} at ${storeConfig.name}. ${cat ? `Browse more ${cat.label}.` : ""}`;

    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        ...(product.images[0] ? [{ property: "og:image", content: product.images[0].url }] : []),
      ],
    };
  },

  component: ProductPage,
});

// ─── Page component ───────────────────────────────────────────────────────────

function ProductPage() {
  const { product } = Route.useLoaderData();
  const config = useStoreConfig();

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
      const { getPublishedProducts } = await import("@/lib/products");
      return getPublishedProducts()
        .filter((p) => p.id !== product.id && p.categorySlug !== product.categorySlug)
        .slice(0, 4);
    },
    staleTime: 60_000,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
      {/* ── Breadcrumb ─────────────────────────────────────────────── */}
      <ProductBreadcrumb product={product} className="py-3" />

      {/* ── Hero: Gallery + Info ───────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,_5fr)_minmax(0,_6fr)] md:gap-8 lg:grid-cols-[minmax(0,_5fr)_minmax(0,_5fr)]">
        {/* Left: Image gallery — sticky on desktop */}
        <div className="md:sticky md:top-[120px] md:self-start">
          <ProductImageGallery images={product.images} productName={product.name} />
        </div>

        {/* Right: Info panel */}
        <div>
          <ProductInfoPanel product={product} />
        </div>
      </div>

      {/* ── Product Tabs ───────────────────────────────────────────── */}
      <ProductTabs product={product} className="mt-8" />

      {/* ── Related Products ───────────────────────────────────────── */}
      {related.length > 0 && (
        <section aria-label="Related products" className="mt-10">
          <SectionHeading
            title="You May Also Like"
            subtitle="More from this category"
            viewAllHref={`/shop?cat=${product.categorySlug}`}
            viewAllLabel="View all"
            size="md"
            className="mb-4"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} variant="default" />
            ))}
          </div>
        </section>
      )}

      {/* ── Similar Products ───────────────────────────────────────── */}
      {similar.length > 0 && (
        <section aria-label="Similar products" className="mt-10">
          <SectionHeading
            title="Similar Products"
            subtitle={
              product.brand
                ? `More from ${getBrandById(product.brand)?.name ?? "this brand"}`
                : "You might also want"
            }
            viewAllHref="/shop"
            viewAllLabel="Browse all"
            size="md"
            className="mb-4"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {similar.map((p) => (
              <ProductCard key={p.id} product={p} variant="default" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
