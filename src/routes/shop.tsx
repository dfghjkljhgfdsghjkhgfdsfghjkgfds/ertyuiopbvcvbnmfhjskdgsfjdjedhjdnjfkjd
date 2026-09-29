import { createFileRoute } from "@tanstack/react-router";
import { ProductListingLayout } from "@/components/shop/ProductListingLayout";
import { getPublishedProducts }  from "@/lib/products";
import { filterProducts, sortProducts, paginateProducts, deriveFilterOptions } from "@/lib/listing";
import { listingSearchSchema, PRODUCTS_PER_PAGE } from "@/lib/listingSchema";
import { getCategoryBySlug } from "@/config/categories";
import { getBrandById } from "@/lib/brands";
import { storeConfig } from "@/config/store";

/**
 * SHOP / LISTING ROUTE — LightMart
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
 */

export const Route = createFileRoute("/shop")({
  validateSearch: listingSearchSchema,

  // Derive SEO head from search params
  head: ({ match }) => {
    const search = match.search;

    let title = `Shop — ${storeConfig.name}`;
    let description = `Browse all ${storeConfig.name} lighting & electrical products.`;

    if (search.cat) {
      const cat = getCategoryBySlug(search.cat);
      if (cat) {
        title = `${cat.label} — ${storeConfig.name}`;
        description = `Shop ${cat.label} at ${storeConfig.name}. Browse ${cat.subcategories.length > 0 ? cat.subcategories.map((s) => s.label).join(", ") : "our full range"}.`;
      }
    } else if (search.brand) {
      const brand = getBrandById(search.brand);
      if (brand) {
        title = `${brand.name} — ${storeConfig.name}`;
        description = brand.tagline ?? `Browse ${brand.name} products at ${storeConfig.name}.`;
      }
    } else if (search.q) {
      title = `Search: "${search.q}" — ${storeConfig.name}`;
      description = `Search results for "${search.q}" at ${storeConfig.name}.`;
    }

    return {
      meta: [
        { title },
        { name: "description",        content: description },
        { property: "og:title",       content: title },
        { property: "og:description", content: description },
      ],
    };
  },

  component: ShopPage,
});

function ShopPage() {
  const search = Route.useSearch();

  // ── 1. Start with all published products ─────────────────────────────────
  const allProducts = getPublishedProducts();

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
    cat:   search.cat,
    sub:   undefined,    // show all subcategory options
    brand: search.brand,
    q:     search.q,
  });
  const options = deriveFilterOptions(contextProducts);

  // ── 6. Resolve page title ─────────────────────────────────────────────────
  let title = `All Products`;
  let subtitle: string | undefined;

  if (search.cat) {
    const cat = getCategoryBySlug(search.cat);
    if (cat) {
      title    = cat.label;
      subtitle = search.sub
        ? cat.subcategories.find((s) => s.slug === search.sub)?.label
        : `${cat.subcategories.length} subcategories`;
    }
  } else if (search.brand) {
    const brand = getBrandById(search.brand);
    if (brand) {
      title    = brand.name;
      subtitle = brand.tagline ?? undefined;
    }
  } else if (search.q) {
    title    = `Results for "${search.q}"`;
    subtitle = `${result.totalCount} product${result.totalCount !== 1 ? "s" : ""} found`;
  }

  return (
    <ProductListingLayout
      title={title}
      subtitle={subtitle}
      search={search}
      result={result}
      options={options}
    />
  );
}
