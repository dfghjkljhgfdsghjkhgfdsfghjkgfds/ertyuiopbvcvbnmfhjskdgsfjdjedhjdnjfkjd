import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ProductListingLayout } from "@/components/shop/ProductListingLayout";
import { filterProducts, sortProducts, paginateProducts, deriveFilterOptions } from "@/lib/listing";
import { listingSearchSchema, PRODUCTS_PER_PAGE } from "@/lib/listingSchema";
import { useCatalog } from "@/providers/StoreProvider";
import { storeConfig } from "@/config/store";
import { loadBootstrap } from "@/lib/bootstrap-query";
import { absoluteUrl, breadcrumbJsonLd, jsonLdScript, productListJsonLd } from "@/lib/seo";
import type { Product } from "@/lib/products";

/**
 * SHOP / LISTING ROUTE — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Single route that powers ALL product listing surfaces:
 *
 *   /shop                        → All products
 *   /shop?cat=bulbs              → Category page
 *   /shop?cat=bulbs&sub=e27-bulbs → Subcategory page
 *   /shop?q=led+strip            → Search results
 *   /shop?brand=lumina           → Brand page
 *   /shop?cat=led-lights&sort=price-asc&minPrice=500 → Filtered + sorted
 *
 * All filtering, sorting and pagination happens in pure functions from
 * src/lib/listing.ts — no logic lives inside the component.
 * The UI is assembled by ProductListingLayout — no layout code here.
 *
 * Products are now fetched from the database when USE_DB=true so that
 * admin panel changes are immediately reflected here.
 */

// ─── Server function ──────────────────────────────────────────────────────────

const getAllStorefrontProducts = createServerFn({ method: "GET" }).handler(async () => {
  const USE_DB = process.env["USE_DB"] !== "false";
  if (!USE_DB) {
    const { getPublishedProducts } = await import("@/lib/products");
    return getPublishedProducts();
  }
  const { dbGetPublishedProducts } = await import("@/lib/db/repositories/products.repo");
  return (await import("@/lib/server-cache")).cachedRead("dbGetPublishedProducts", [], () =>
    dbGetPublishedProducts(),
  );
});

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/shop")({
  validateSearch: listingSearchSchema,
  loader: async ({ context }) => {
    const [boot, products] = await Promise.all([
      loadBootstrap(context.queryClient),
      getAllStorefrontProducts(),
    ]);
    return { boot, products };
  },

  // Derive SEO head from search params
  head: ({ match, loaderData }) => {
    const search = match.search;
    // Categories / brands from admin data (DB-backed)
    const boot = loaderData?.boot;
    const getCategoryBySlug = (slug: string) => boot?.categories.find((c) => c.slug === slug);
    const getBrandById = (id: string) => boot?.brands.find((b) => b.id === id);
    const storeName = boot?.config.name ?? storeConfig.name;
    const siteUrl = boot?.config.siteUrl ?? storeConfig.siteUrl;

    let title = `Shop — ${storeName}`;
    let description = `Browse all ${storeName} lighting & electrical products.`;

    if (search.cat) {
      const cat = getCategoryBySlug(search.cat);
      if (cat) {
        title = `${cat.label} — ${storeName}`;
        description = `Shop ${cat.label} at ${storeName}. Browse ${cat.subcategories.length > 0 ? cat.subcategories.map((s) => s.label).join(", ") : "our full range"}.`;
      }
    } else if (search.brand) {
      const brand = getBrandById(search.brand);
      if (brand) {
        title = `${brand.name} — ${storeName}`;
        description = brand.tagline ?? `Browse ${brand.name} products at ${storeName}.`;
      }
    } else if (search.q) {
      title = `Search: "${search.q}" — ${storeName}`;
      description = `Search results for "${search.q}" at ${storeName}.`;
    }

    // Canonical keeps only the params that define a distinct page (category,
    // subcategory, brand, page). Sorting / price filters point back to it.
    const params = new URLSearchParams();
    if (search.cat) params.set("cat", search.cat);
    if (search.sub) params.set("sub", search.sub);
    if (search.brand && !search.cat) params.set("brand", search.brand);
    if (search.page && search.page > 1) params.set("page", String(search.page));
    const qs = params.toString();
    const url = absoluteUrl(
      boot?.config.siteUrl ?? storeConfig.siteUrl,
      `/shop${qs ? `?${qs}` : ""}`,
    );

    const contextProducts = filterProducts(loaderData?.products ?? [], search);
    const listedProducts = paginateProducts(
      sortProducts(contextProducts, search.sort ?? 'relevance', search.q),
      search.page ?? 1,
      PRODUCTS_PER_PAGE,
    ).items;
    const crumbName = search.cat
      ? getCategoryBySlug(search.cat)?.label
      : search.brand
        ? getBrandById(search.brand)?.name
        : 'Shop';

    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        // Search result pages shouldn't be indexed, but their links should be followed
        ...(search.q ? [{ name: "robots", content: "noindex, follow" }] : []),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: search.q ? [] : [
        jsonLdScript(productListJsonLd(siteUrl, listedProducts)),
        jsonLdScript(breadcrumbJsonLd(siteUrl, [
          { name: 'Home', path: '/' },
          { name: crumbName || 'Shop', path: `/shop${qs ? `?${qs}` : ''}` },
        ])),
      ],
    };
  },

  component: ShopPage,
});

function ShopPage() {
  const search = Route.useSearch();
  const loaderProducts = Route.useLoaderData().products;
  const { getCategory: getCategoryBySlug, getBrand: getBrandById } = useCatalog();

  // Fetch products from DB (or static fallback) via server function
  const { data: allProducts = [], isLoading } = useQuery<Product[]>({
    queryKey: ["storefront-all-products"],
    queryFn: () => getAllStorefrontProducts({ data: undefined }),
    initialData: loaderProducts,
    staleTime: 30_000,
  });

  // ── 2. Filter ─────────────────────────────────────────────────────────────
  const filtered = filterProducts(allProducts, search);

  // ── 3. Sort ───────────────────────────────────────────────────────────────
  const sorted = sortProducts(filtered, search.sort ?? "relevance", search.q);

  // ── 4. Paginate ───────────────────────────────────────────────────────────
  const result = paginateProducts(sorted, search.page ?? 1, PRODUCTS_PER_PAGE);

  // ── 5. Derive filter options from the full UNFILTERED set for this context
  //      (so counts reflect what's available in the current category/brand,
  //       not the currently active filters — prevents "impossible" combos)
  const contextProducts = filterProducts(allProducts, {
    cat: search.cat,
    sub: undefined, // show all subcategory options
    brand: search.brand,
    q: search.q,
  });
  const options = deriveFilterOptions(contextProducts);

  // ── 6. Resolve page title ─────────────────────────────────────────────────
  let title = `All Products`;
  let subtitle: string | undefined;

  if (search.cat) {
    const cat = getCategoryBySlug(search.cat);
    if (cat) {
      title = cat.label;
      subtitle = search.sub
        ? cat.subcategories.find((s) => s.slug === search.sub)?.label
        : cat.subcategories.length > 0
          ? `${cat.subcategories.length} subcategories`
          : (cat.description ?? undefined);
    }
  } else if (search.brand) {
    const brand = getBrandById(search.brand);
    if (brand) {
      title = brand.name;
      subtitle = brand.tagline ?? undefined;
    }
  } else if (search.q) {
    title = `Results for "${search.q}"`;
    subtitle = `${result.totalCount} product${result.totalCount !== 1 ? "s" : ""} found`;
  }

  return (
    <ProductListingLayout
      title={title}
      subtitle={subtitle}
      search={search}
      result={result}
      options={options}
      loading={isLoading}
    />
  );
}
