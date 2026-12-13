/**
 * QUICK ORDER — ADS Wholesaler (/quick-order)
 * For repeat business buyers:
 *   • Buy again — everything from past orders, with the usual quantity and
 *     one button to add the lot.
 *   • Order by SKU — type (or paste) SKU + quantity lines straight into the basket.
 * Guests are asked to sign in: prices and order history need an account.
 */

import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { History, Lock, Plus, RotateCcw, ShoppingBasket, Trash2, Zap } from "lucide-react";
import { storeConfig } from "@/config/store";
import { useAuth } from "@/providers/AuthProvider";
import { useCart } from "@/lib/cart";
import { listMyOrders } from "@/lib/my-orders-fn";
import { getStorefrontPublishedProducts } from "@/lib/storefront-data";
import { isProductOutOfStock } from "@/lib/variants";
import { ProductListRow } from "@/components/shop/ProductListRow";
import { cn } from "@/lib/utils";
import type { Product } from "@/lib/products";

export const Route = createFileRoute("/quick-order")({
  head: () => ({
    meta: [{ title: `Quick order — ${storeConfig.name}` }, { name: "robots", content: "noindex" }],
  }),
  component: QuickOrderPage,
});

function QuickOrderPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-5 md:px-6 md:pb-16 md:pt-8">
      <nav aria-label="Breadcrumb" className="hidden text-xs text-muted-foreground md:block">
        <Link to="/" className="hover:text-foreground">
          Home
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-foreground">Quick order</span>
      </nav>
      <h1 className="text-2xl font-bold tracking-tight text-foreground md:mt-3 md:text-3xl">Quick order</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground md:text-base">
        Reorder what you buy every week, or type SKUs to fill your basket in seconds.
      </p>

      {user ? <QuickOrderTools /> : <SignInPrompt />}
    </div>
  );
}

function SignInPrompt() {
  return (
    <section className="mt-8 flex flex-col items-start gap-4 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:p-8">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-soft text-primary">
        <Lock className="size-5" />
      </span>
      <div className="flex-1">
        <h2 className="text-lg font-semibold text-foreground">Sign in to use quick order</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Quick order uses your wholesale prices and past orders, so it needs a business account.
        </p>
      </div>
      <div className="flex gap-2">
        <Link
          to="/auth"
          search={{ tab: "login", redirect: "/quick-order" } as never}
          className="rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-[var(--primary-hover)]"
        >
          Sign in
        </Link>
        <Link
          to="/auth"
          search={{ tab: "register" }}
          className="rounded-md border border-border px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-secondary"
        >
          Open account
        </Link>
      </div>
    </section>
  );
}

function QuickOrderTools() {
  const { data: products = [], isLoading: loadingProducts } = useQuery<Product[]>({
    queryKey: ["storefront-published-products"],
    queryFn: () => getStorefrontPublishedProducts(),
    staleTime: 30_000,
  });
  const { data: orders = [], isLoading: loadingOrders } = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => listMyOrders(),
  });

  return (
    <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr] lg:gap-8">
      <BuyAgain products={products} orders={orders} loading={loadingProducts || loadingOrders} />
      <OrderBySku products={products} loading={loadingProducts} />
    </div>
  );
}

// ─── Buy again ────────────────────────────────────────────────────────────────

type Orders = Awaited<ReturnType<typeof listMyOrders>>;

function BuyAgain({ products, orders, loading }: { products: Product[]; orders: Orders; loading: boolean }) {
  const { addItem } = useCart();

  // One entry per product, newest order first; "usual" = quantity on the last order.
  const items = React.useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    const seen = new Map<string, { product: Product; usual: number; times: number; last: string }>();
    for (const o of orders) {
      if (o.status === "cancelled") continue;
      for (const it of o.items) {
        const product = byId.get(it.productId);
        if (!product) continue;
        const prev = seen.get(product.id);
        if (prev) prev.times += 1;
        else seen.set(product.id, { product, usual: it.quantity, times: 1, last: o.createdAt });
      }
    }
    return [...seen.values()];
  }, [products, orders]);

  function addAll() {
    let added = 0;
    for (const { product, usual } of items) {
      if (product.variants.length > 0 || isProductOutOfStock(product)) continue;
      if (addItem(product, null, usual) === "ok") added += 1;
    }
    if (added) toast.success(`Added ${added} item${added === 1 ? "" : "s"} to your basket`);
    else toast.info("Nothing could be added — items are out of stock or need a size chosen.");
  }

  return (
    <section aria-labelledby="buy-again" className="overflow-hidden rounded-xl border border-border bg-card">
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-4 sm:px-5">
        <History className="size-5 text-primary" />
        <div className="flex-1">
          <h2 id="buy-again" className="font-semibold text-foreground">
            Buy again
          </h2>
          <p className="text-xs text-muted-foreground">Everything from your past orders</p>
        </div>
        {items.length > 1 && (
          <button
            type="button"
            onClick={addAll}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground hover:bg-[var(--primary-hover)]"
          >
            <RotateCcw className="size-4" /> Add all at usual quantities
          </button>
        )}
      </header>

      {loading ? (
        <ul className="divide-y divide-border" aria-hidden>
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="flex items-center gap-4 px-4 py-3">
              <span className="skeleton size-16 rounded-lg" />
              <span className="flex-1 space-y-2">
                <span className="skeleton block h-3 w-1/4 rounded" />
                <span className="skeleton block h-3.5 w-2/3 rounded" />
              </span>
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-12 text-center">
          <ShoppingBasket className="size-8 text-muted-foreground/50" />
          <p className="mt-3 font-medium text-foreground">No past orders yet</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            After your first order, everything you buy shows up here so you can reorder in one click.
          </p>
          <Link to="/shop" className="mt-4 text-sm font-semibold text-primary hover:underline">
            Browse products →
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {items.map(({ product, usual, times }) => (
            <ProductListRow
              key={product.id}
              product={product}
              note={`Usually ${usual} · ordered ${times} time${times === 1 ? "" : "s"}`}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

// ─── Order by SKU ─────────────────────────────────────────────────────────────

type Line = { id: number; sku: string; qty: string };
let nextId = 1;
const blank = (): Line => ({ id: nextId++, sku: "", qty: "1" });

function OrderBySku({ products, loading }: { products: Product[]; loading: boolean }) {
  const { addItem, openCart } = useCart();
  const [lines, setLines] = React.useState<Line[]>(() => Array.from({ length: 5 }, blank));

  const bySku = React.useMemo(() => {
    const m = new Map<string, Product>();
    for (const p of products) if (p.sku) m.set(p.sku.trim().toLowerCase(), p);
    return m;
  }, [products]);

  const match = (sku: string) => bySku.get(sku.trim().toLowerCase());
  const filled = lines.filter((l) => l.sku.trim());
  const ready = filled.filter((l) => {
    const p = match(l.sku);
    return p && !p.variants.length && !isProductOutOfStock(p) && Number(l.qty) > 0;
  });

  const set = (id: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  /** Pasting several lines ("SKU, qty" / "SKU<tab>qty") fills rows from here down. */
  function onPaste(id: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text");
    if (!/\n/.test(text.trim())) return;
    e.preventDefault();
    const parsed = text
      .split(/\r?\n/)
      .map((row) => row.split(/[,\t;]+/).map((c) => c.trim()))
      .filter(([sku]) => sku)
      .map(([sku, qty]) => ({ sku: sku!, qty: qty && /^\d+$/.test(qty) ? qty : "1" }));
    setLines((ls) => {
      const at = ls.findIndex((l) => l.id === id);
      const before = ls.slice(0, at);
      const rows = parsed.map((p) => ({ id: nextId++, ...p }));
      const after = ls.slice(at + 1).filter((l) => l.sku.trim());
      const out = [...before, ...rows, ...after];
      while (out.length < 5) out.push(blank());
      return out;
    });
  }

  function addToBasket() {
    let added = 0;
    for (const l of ready) {
      if (addItem(match(l.sku)!, null, Number(l.qty)) === "ok") added += 1;
    }
    if (added) {
      toast.success(`Added ${added} line${added === 1 ? "" : "s"} to your basket`);
      setLines(Array.from({ length: 5 }, blank));
      openCart();
    }
  }

  return (
    <section aria-labelledby="by-sku" className="rounded-xl border border-border bg-card lg:sticky lg:top-[150px]">
      <header className="flex items-center gap-3 border-b border-border px-4 py-4 sm:px-5">
        <Zap className="size-5 text-pop" />
        <div>
          <h2 id="by-sku" className="font-semibold text-foreground">
            Order by SKU
          </h2>
          <p className="text-xs text-muted-foreground">Type a SKU and quantity, or paste a list from a spreadsheet</p>
        </div>
      </header>

      <div className="px-4 py-4 sm:px-5">
        <div className="grid grid-cols-[1fr_4.5rem_2rem] gap-2 pb-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <span>SKU</span>
          <span>Qty</span>
          <span />
        </div>
        <ul className="space-y-2.5">
          {lines.map((l, i) => {
            const p = l.sku.trim() ? match(l.sku) : undefined;
            const status = !l.sku.trim()
              ? null
              : loading
                ? { text: "Checking…", cls: "text-muted-foreground" }
                : !p
                  ? { text: "SKU not found", cls: "text-destructive" }
                  : isProductOutOfStock(p)
                    ? { text: `${p.name} — out of stock`, cls: "text-destructive" }
                    : p.variants.length
                      ? { text: `${p.name} — choose a size on the product page`, cls: "text-pop" }
                      : { text: `${p.name}${p.shortDescription ? ` · ${p.shortDescription}` : ""}`, cls: "text-foreground/80" };
            return (
              <li key={l.id}>
                <div className="grid grid-cols-[1fr_4.5rem_2rem] items-center gap-2">
                  <input
                    value={l.sku}
                    onChange={(e) => set(l.id, { sku: e.target.value })}
                    onPaste={(e) => onPaste(l.id, e)}
                    placeholder={i === 0 ? "e.g. GW-0024" : ""}
                    aria-label={`SKU, line ${i + 1}`}
                    autoComplete="off"
                    spellCheck={false}
                    className={cn(
                      "h-10 min-w-0 rounded-md border bg-card px-3 font-mono text-sm uppercase outline-none focus:border-primary focus:ring-2 focus:ring-primary/15",
                      status?.cls === "text-destructive" ? "border-destructive/60" : "border-border",
                    )}
                  />
                  <input
                    value={l.qty}
                    onChange={(e) => set(l.id, { qty: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                    inputMode="numeric"
                    aria-label={`Quantity, line ${i + 1}`}
                    className="h-10 min-w-0 rounded-md border border-border bg-card px-2 text-center text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.id !== l.id) : [blank()]))
                    }
                    aria-label={`Remove line ${i + 1}`}
                    className="grid size-8 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                {status && <p className={cn("mt-1 line-clamp-1 text-xs", status.cls)}>{status.text}</p>}
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={() => setLines((ls) => [...ls, blank()])}
          className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          <Plus className="size-4" /> Add line
        </button>
      </div>

      <footer className="border-t border-border px-4 py-4 sm:px-5">
        <button
          type="button"
          onClick={addToBasket}
          disabled={ready.length === 0}
          className="w-full rounded-md bg-primary py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-[var(--primary-hover)] disabled:bg-muted disabled:text-muted-foreground"
        >
          {ready.length > 0
            ? `Add ${ready.length} line${ready.length === 1 ? "" : "s"} to basket`
            : "Enter a SKU to start"}
        </button>
        {filled.length > ready.length && ready.length > 0 && (
          <p className="mt-2 text-center text-xs text-muted-foreground">
            {filled.length - ready.length} line{filled.length - ready.length === 1 ? "" : "s"} can&apos;t be added — see above
          </p>
        )}
      </footer>
    </section>
  );
}
