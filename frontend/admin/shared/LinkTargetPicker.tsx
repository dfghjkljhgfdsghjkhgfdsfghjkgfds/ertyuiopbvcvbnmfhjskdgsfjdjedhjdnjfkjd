/**
 * LINK TARGET PICKER — choose where a banner / button goes:
 * a category (or subcategory), a product, a brand, or any custom link.
 * Value is a plain href: /shop?cat=…, /product/…, /shop?brand=…, https://…
 */

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCatalog } from "@/providers/StoreProvider";
import { searchLinkProducts } from "@/lib/admin/link-target-fn";

type Kind = "category" | "product" | "brand" | "custom";

const KINDS: { key: Kind; label: string }[] = [
  { key: "category", label: "Category" },
  { key: "product", label: "Product" },
  { key: "brand", label: "Brand" },
  { key: "custom", label: "Custom link" },
];

function parse(href: string): {
  kind: Kind;
  cat?: string;
  sub?: string;
  product?: string;
  brand?: string;
} {
  if (!href) return { kind: "category" };
  try {
    const u = new URL(href, "http://local");
    if (u.origin === "http://local") {
      if (u.pathname.startsWith("/product/"))
        return { kind: "product", product: decodeURIComponent(u.pathname.slice(9)) };
      if (u.pathname === "/shop") {
        const keys = [...u.searchParams.keys()];
        const cat = u.searchParams.get("cat");
        const brand = u.searchParams.get("brand");
        if (cat && keys.every((k) => k === "cat" || k === "sub"))
          return { kind: "category", cat, sub: u.searchParams.get("sub") ?? "" };
        if (brand && keys.length === 1) return { kind: "brand", brand };
      }
    }
  } catch {
    // fall through to custom
  }
  return { kind: "custom" };
}

const inputCls =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";

export function LinkTargetPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (href: string) => void;
}) {
  const catalog = useCatalog();
  const parsed = parse(value);
  const [kind, setKind] = React.useState<Kind>(parsed.kind);
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  const { data: products = [], isFetching } = useQuery({
    queryKey: ["admin", "link-products", debounced],
    queryFn: () => searchLinkProducts({ data: { q: debounced } }),
    enabled: kind === "product",
    staleTime: 30_000,
  });
  // Name of the currently linked product (it may not be in the search results)
  const { data: current = [] } = useQuery({
    queryKey: ["admin", "link-products", "id", parsed.product],
    queryFn: () => searchLinkProducts({ data: { ids: [parsed.product!] } }),
    enabled: kind === "product" && !!parsed.product,
    staleTime: 60_000,
  });

  const category = catalog.categories.find((c) => c.slug === parsed.cat);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {KINDS.map((k) => (
          <button
            key={k.key}
            type="button"
            onClick={() => setKind(k.key)}
            className={cn(
              "rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors",
              kind === k.key
                ? "border-primary bg-primary/5 text-primary"
                : "border-border text-muted-foreground hover:bg-accent",
            )}
          >
            {k.label}
          </button>
        ))}
      </div>

      {kind === "category" && (
        <div className="grid gap-2 sm:grid-cols-2">
          <select
            value={parsed.kind === "category" ? (parsed.cat ?? "") : ""}
            onChange={(e) =>
              onChange(e.target.value ? `/shop?cat=${encodeURIComponent(e.target.value)}` : "")
            }
            className={inputCls}
          >
            <option value="">Choose a category…</option>
            {catalog.categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
          {category && category.subcategories.length > 0 && (
            <select
              value={parsed.sub ?? ""}
              onChange={(e) =>
                onChange(
                  `/shop?cat=${encodeURIComponent(category.slug)}` +
                    (e.target.value ? `&sub=${encodeURIComponent(e.target.value)}` : ""),
                )
              }
              className={inputCls}
            >
              <option value="">All of {category.label}</option>
              {category.subcategories.map((s) => (
                <option key={s.id} value={s.slug}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {kind === "brand" && (
        <select
          value={parsed.kind === "brand" ? (parsed.brand ?? "") : ""}
          onChange={(e) =>
            onChange(e.target.value ? `/shop?brand=${encodeURIComponent(e.target.value)}` : "")
          }
          className={inputCls}
        >
          <option value="">Choose a brand…</option>
          {catalog.brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      )}

      {kind === "product" && (
        <div className="space-y-2">
          {parsed.kind === "product" && (
            <p className="rounded-lg bg-primary/5 px-3 py-2 text-xs">
              Linked to: <b>{current[0]?.name ?? parsed.product}</b>
            </p>
          )}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search products by name or SKU…"
              className={cn(inputCls, "pl-9")}
            />
            {isFetching && (
              <Loader2 className="absolute right-3 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
          </div>
          <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {products.map((p) => {
              const active = parsed.kind === "product" && parsed.product === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChange(`/product/${encodeURIComponent(p.id)}`)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-accent",
                    active && "bg-primary/5 font-semibold text-primary",
                  )}
                >
                  <span className="truncate">
                    {p.name}
                    {!p.isPublished && (
                      <span className="ml-1 text-xs text-muted-foreground">(draft)</span>
                    )}
                  </span>
                  {active && <Check className="size-4 shrink-0" />}
                </button>
              );
            })}
            {products.length === 0 && !isFetching && (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                No products found.
              </p>
            )}
          </div>
        </div>
      )}

      {kind === "custom" && (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/shop?q=battery or https://…"
          className={inputCls}
        />
      )}

      <p className="text-xs text-muted-foreground">
        Opens: <span className="font-mono">{value || "— not set —"}</span>
      </p>
    </div>
  );
}
