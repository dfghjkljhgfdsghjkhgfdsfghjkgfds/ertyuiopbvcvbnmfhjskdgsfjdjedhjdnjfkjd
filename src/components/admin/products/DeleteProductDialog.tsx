/**
 * DELETE PRODUCT DIALOG — ADS Wholesaler Admin
 * Permanent delete with a delete code. The code is checked on the server
 * (product-delete-fn.ts) — it is not stored anywhere in the browser code.
 */

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, KeyRound, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { deleteProductsPermanently } from "@/lib/admin/product-delete-fn";

export function DeleteProductDialog({
  open,
  products,
  onClose,
  onDeleted,
}: {
  open: boolean;
  /** What will be deleted (names shown to the admin) */
  products: Array<{ id: string; name: string }>;
  onClose: () => void;
  onDeleted: (ids: string[]) => void;
}) {
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setCode("");
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const del = useMutation({
    mutationFn: () => deleteProductsPermanently({ data: { ids: products.map((p) => p.id), code } }),
    onSuccess: (res) => {
      toast.success(
        res.deleted.length === 1
          ? `“${res.deleted[0]!.name}” deleted permanently.`
          : `${res.deleted.length} products deleted permanently.`,
      );
      onDeleted(res.deleted.map((d) => d.id));
    },
    onError: (e: Error) => {
      setError(e.message || "Could not delete.");
      setCode("");
      inputRef.current?.focus();
    },
  });

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !del.isPending && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, del.isPending]);

  if (!open || products.length === 0) return null;
  const many = products.length > 1;

  return (
    <div
      className="fixed inset-0 z-[120] grid place-items-center bg-black/55 p-4 animate-in fade-in duration-150"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-product-title"
      onMouseDown={(e) => e.target === e.currentTarget && !del.isPending && onClose()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim().length > 0 && !del.isPending) del.mutate();
        }}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-start gap-3 p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300">
            <AlertTriangle className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="delete-product-title" className="text-lg font-bold text-foreground">
              Delete {many ? `${products.length} products` : "product"} permanently?
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              This can’t be undone. Photos, variants, specifications and reviews are removed and{" "}
              {many ? "they disappear" : "it disappears"} from the store. Past orders keep their
              details.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={del.isPending}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent"
            aria-label="Cancel"
          >
            <X className="size-5" />
          </button>
        </div>

        <ul className="mx-5 max-h-32 space-y-1 overflow-y-auto rounded-lg bg-muted/50 px-3 py-2 text-sm">
          {products.slice(0, 50).map((p) => (
            <li key={p.id} className="truncate font-medium text-foreground">
              • {p.name}
            </li>
          ))}
          {products.length > 50 && (
            <li className="text-muted-foreground">…and {products.length - 50} more</li>
          )}
        </ul>

        <div className="p-5">
          <label htmlFor="delete-code" className="flex items-center gap-1.5 text-sm font-semibold">
            <KeyRound className="size-4 text-muted-foreground" /> Enter delete code to confirm
          </label>
          <input
            ref={inputRef}
            id="delete-code"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(null);
            }}
            placeholder="••••"
            maxLength={40}
            className={cn(
              "mt-2 h-11 w-full rounded-lg border bg-background px-3 text-center text-lg tracking-[0.5em] outline-none focus:ring-2",
              error ? "border-red-500 focus:ring-red-500/30" : "border-input focus:ring-ring",
            )}
          />
          {error && <p className="mt-2 text-sm font-medium text-red-600">{error}</p>}
        </div>

        <div className="flex gap-2 border-t border-border bg-muted/30 p-4">
          <button
            type="button"
            onClick={onClose}
            disabled={del.isPending}
            className="flex-1 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-semibold hover:bg-accent disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={del.isPending || code.trim().length === 0}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {del.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Trash2 className="size-4" />
            )}
            Delete permanently
          </button>
        </div>
      </form>
    </div>
  );
}
