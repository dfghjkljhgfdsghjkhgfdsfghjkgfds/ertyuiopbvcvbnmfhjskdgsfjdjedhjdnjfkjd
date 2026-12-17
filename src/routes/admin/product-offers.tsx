/**
 * ADMIN — OFFERS
 * Put products on offer (sale price with the regular price crossed out) or end
 * an offer. Products on offer appear on the store's Offers page and Hot Deals.
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Loader2, Package, Percent, Search, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/config/store";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import {
  adminListOfferProducts,
  adminRemoveOffer,
  adminSetOffer,
  type OfferRow,
} from "@/lib/admin/offers-fn";

export const Route = createFileRoute("/admin/product-offers")({
  head: () => ({ meta: [{ title: "Offers — ADS Wholesaler Admin" }] }),
  component: OffersAdmin,
});

const QK = ["admin", "product-offers"] as const;

function OffersAdmin() {
  const [tab, setTab] = React.useState<"on" | "add">("on");
  const [query, setQuery] = React.useState("");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QK,
    queryFn: () => adminListOfferProducts(),
  });

  const all = data ?? [];
  const onOffer = all.filter((p) => p.onOffer);
  const q = query.trim().toLowerCase();
  const list = (tab === "on" ? onOffer : all.filter((p) => !p.onOffer)).filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.sku ?? "").toLowerCase().includes(q) ||
      (p.category ?? "").toLowerCase().includes(q),
  );

  return (
    <>
      <AdminPageHeader
        title="Offers"
        description="Set a lower offer price on any product. Products on offer show on the store's Offers page and in Hot Deals Today."
        action={
          <a
            href="/specials"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted"
          >
            View Offers page <ExternalLink className="size-4" />
          </a>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TabBtn active={tab === "on"} onClick={() => setTab("on")}>
          On offer <span className="text-xs opacity-70">({onOffer.length})</span>
        </TabBtn>
        <TabBtn active={tab === "add"} onClick={() => setTab("add")}>
          Add an offer <span className="text-xs opacity-70">({all.length - onOffer.length})</span>
        </TabBtn>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products…"
            aria-label="Search products"
            className="h-9 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-sm"
          />
        </div>
      </div>

      {isError ? (
        <AdminErrorState onRetry={() => refetch()} />
      ) : isLoading ? (
        <AdminTableSkeleton rows={6} cols={4} />
      ) : list.length === 0 ? (
        <AdminEmptyState
          icon={Percent}
          title={tab === "on" ? "No products on offer" : "No products found"}
          description={
            tab === "on"
              ? "Open “Add an offer” and set a lower price on a product."
              : "Try a different search."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <ul className="divide-y divide-border">
            {list.map((p) => (
              <OfferItem key={p.id} p={p} />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function OfferItem({ p }: { p: OfferRow }) {
  const qc = useQueryClient();
  const [value, setValue] = React.useState(p.onOffer ? p.price.toFixed(2) : "");
  React.useEffect(() => setValue(p.onOffer ? p.price.toFixed(2) : ""), [p.onOffer, p.price]);

  const offer = Number(value);
  const valid = value !== "" && Number.isFinite(offer) && offer > 0 && offer < p.regularPrice;
  const pct = valid ? Math.round(((p.regularPrice - offer) / p.regularPrice) * 100) : null;
  const changed = !p.onOffer || Math.abs(offer - p.price) >= 0.005;

  const save = useMutation({
    mutationFn: () => adminSetOffer({ data: { id: p.id, offerPrice: offer } }),
    onSuccess: (r) => {
      if (!r.ok) return void toast.error(r.error);
      toast.success(p.onOffer ? "Offer price updated" : `${p.name} is now on offer`);
      void qc.invalidateQueries({ queryKey: QK });
    },
    onError: () => toast.error("Could not save the offer."),
  });
  const end = useMutation({
    mutationFn: () => adminRemoveOffer({ data: { id: p.id } }),
    onSuccess: (r) => {
      if (!r.ok) return void toast.error(r.error);
      toast.success(`Offer ended — back to ${formatPrice(p.regularPrice)}`);
      void qc.invalidateQueries({ queryKey: QK });
    },
    onError: () => toast.error("Could not end the offer."),
  });
  const busy = save.isPending || end.isPending;

  return (
    <li className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap sm:gap-4 sm:p-4">
      <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted">
        {p.image ? (
          <img src={imgUrl(p.image, 96)} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <Package className="size-5 text-muted-foreground" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{p.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {[p.sku, p.category].filter(Boolean).join(" · ")}
          {!p.isPublished && <span className="ml-1.5 rounded bg-amber-100 px-1 text-amber-800">Draft</span>}
        </p>
      </div>

      <div className="text-sm sm:w-28 sm:text-right">
        <p className="text-xs text-muted-foreground">Regular</p>
        <p className={cn("font-medium", p.onOffer && "text-muted-foreground line-through")}>
          {formatPrice(p.regularPrice)}
        </p>
      </div>

      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && changed) save.mutate();
        }}
      >
        <label className="relative">
          <span className="sr-only">Offer price for {p.name}</span>
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
          <input
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ""))}
            placeholder="Offer price"
            disabled={busy}
            aria-invalid={value !== "" && !valid}
            className={cn(
              "h-9 w-28 rounded-lg border bg-background pl-6 pr-2 text-sm",
              value !== "" && !valid ? "border-destructive" : "border-border",
            )}
          />
        </label>
        <span className={cn("w-12 text-xs font-bold", pct ? "text-green-600" : "text-transparent")}>
          {pct ? `-${pct}%` : "—"}
        </span>
        <button
          type="submit"
          disabled={!valid || !changed || busy}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
        >
          {save.isPending && <Loader2 className="size-4 animate-spin" />}
          {p.onOffer ? "Update" : "Put on offer"}
        </button>
        {p.onOffer && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              const ok = await confirmAction({
                title: "End this offer?",
                itemName: p.name,
                description: `The price goes back to ${formatPrice(p.regularPrice)}.`,
                confirmLabel: "End offer",
              });
              if (ok) end.mutate();
            }}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-40"
            aria-label={`End offer on ${p.name}`}
          >
            <X className="size-4" /> End
          </button>
        )}
      </form>
    </li>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold",
        active ? "border-primary bg-primary/10 text-primary" : "border-border",
      )}
    >
      {children}
    </button>
  );
}
