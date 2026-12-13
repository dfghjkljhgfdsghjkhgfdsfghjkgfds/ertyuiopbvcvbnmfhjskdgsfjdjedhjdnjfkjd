import { createFileRoute, Link } from "@tanstack/react-router";
import { cardKey } from "@/lib/variants";
import { Heart } from "lucide-react";
import { PageHeader } from "@/components/shop/PageHeader";
import { ProductCard } from "@/components/shop/ProductCard";
import { useWishlist } from "@/lib/wishlist";

export const Route = createFileRoute("/pages")({
  head: () => ({
    meta: [
      { title: "Wishlist — ADS Wholesaler" },
      { name: "description", content: "Products you saved for later on ADS Wholesaler." },
      { property: "og:title", content: "Wishlist — ADS Wholesaler" },
      { property: "og:description", content: "Products you saved for later on ADS Wholesaler." },
    ],
  }),
  component: Wishlist,
});

function Wishlist() {
  const { items, clearWishlist } = useWishlist();

  return (
    <>
      <div className="md:hidden">
        <PageHeader title="Wishlist" />
      </div>
      <main className="mx-auto max-w-6xl px-4 pb-10 md:px-6 md:pt-8">
        <div className="flex items-center justify-between gap-3 py-4">
          <h1 className="text-xl font-extrabold tracking-tight">
            Saved items {items.length > 0 && `(${items.length})`}
          </h1>
          {items.length > 0 && (
            <button onClick={clearWishlist} className="text-sm font-semibold text-muted-foreground">
              Clear all
            </button>
          )}
        </div>

        {items.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {items.map((p) => (
              <ProductCard key={cardKey(p)} product={p} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 py-20 text-center text-muted-foreground">
            <Heart className="size-12 opacity-30" />
            <p className="text-lg font-semibold">Your wishlist is empty</p>
            <p className="text-sm">Tap the heart on any product to save it here.</p>
            <Link
              to="/shop"
              className="mt-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground"
            >
              Browse products
            </Link>
          </div>
        )}
      </main>
    </>
  );
}
