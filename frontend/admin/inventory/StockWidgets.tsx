/**
 * Shared inventory widgets — stock status badge and the "Adjust stock" sheet.
 * Used by the inventory list and the per-product variations page.
 */

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Minus, Plus, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { adjustStock, type StockItem, type StockStatus } from "@/lib/admin/inventory-fn";

export function StockBadge({ status }: { status: StockStatus }) {
  const map = {
    in: ["In stock", "border-success/20 bg-success/10 text-success"],
    low: ["Low", "border-warning/30 bg-warning/10 text-warning"],
    out: ["Out of stock", "border-destructive/20 bg-destructive/10 text-destructive"],
    untracked: ["Not tracked", "bg-muted text-muted-foreground"],
  } as const;
  const [label, cls] = map[status];
  return (
    <Badge variant="outline" className={cn("text-[10px]", cls)}>
      {label}
    </Badge>
  );
}

export function AdjustSheet({ item, onClose }: { item: StockItem | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [mode, setMode] = React.useState<"add" | "remove" | "set">("add");
  const [qty, setQty] = React.useState("");
  const [reason, setReason] = React.useState<"restock" | "adjustment" | "return">("restock");
  const [note, setNote] = React.useState("");

  React.useEffect(() => {
    if (item) {
      setMode("add");
      setQty("");
      setReason("restock");
      setNote("");
    }
  }, [item?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = item?.stockQty ?? 0;
  const n = Number(qty);
  const valid = qty.trim() !== "" && Number.isInteger(n) && n >= 0;
  const after = !valid ? null : mode === "set" ? n : mode === "add" ? current + n : current - n;

  const mutation = useMutation({
    mutationFn: () =>
      adjustStock({
        data: {
          productId: item!.productId,
          variantId: item!.variantId,
          mode,
          quantity: n,
          reason,
          note: note || undefined,
        },
      }),
    onSuccess: (r) => {
      toast.success(`Stock updated: ${r.before ?? 0} → ${r.after}`);
      qc.invalidateQueries({ queryKey: ["admin", "stock"] });
      qc.invalidateQueries({ queryKey: ["admin", "product-stock"] });
      qc.invalidateQueries({ queryKey: ["admin", "inventory-log"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Sheet open={item !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="mb-5">
          <SheetTitle>Adjust stock</SheetTitle>
          <p className="text-sm text-muted-foreground">
            {item?.name}
            {item?.variantLabel ? ` — ${item.variantLabel}` : ""}
          </p>
        </SheetHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && after !== null && after >= 0) mutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="rounded-xl bg-muted/50 p-4 text-center">
            <p className="text-xs text-muted-foreground">Current stock</p>
            <p className="text-3xl font-extrabold tabular-nums">
              {item?.tracked ? current : "Not tracked"}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["add", "Add", Plus],
                ["remove", "Remove", Minus],
                ["set", "Set to", SlidersHorizontal],
              ] as const
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setReason(m === "add" ? "restock" : "adjustment");
                }}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg border py-2 text-sm font-medium",
                  mode === m
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border hover:bg-accent",
                )}
              >
                <Icon className="size-3.5" /> {label}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Quantity</span>
            <input
              type="number"
              min="0"
              step="1"
              autoFocus
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-lg font-semibold outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Reason</span>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as typeof reason)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="restock">Restock / new delivery</option>
              <option value="return">Customer return</option>
              <option value="adjustment">Correction (count, damage, loss)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Note (optional)</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Supplier invoice #1234"
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
          {after !== null && (
            <p className={cn("text-sm", after < 0 ? "text-destructive" : "text-muted-foreground")}>
              {after < 0
                ? `Can't go below zero (only ${current} in stock).`
                : `New stock will be ${after}.`}
            </p>
          )}
          <button
            type="submit"
            disabled={!valid || after === null || after < 0 || mutation.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
          >
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
            Save adjustment
          </button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
