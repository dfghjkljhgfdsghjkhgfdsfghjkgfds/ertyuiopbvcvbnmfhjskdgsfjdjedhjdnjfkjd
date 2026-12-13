/**
 * RETURN POLICIES — ADS Wholesaler Admin (/admin/return-policies)
 * Reusable policies ("No Returns", "7 Days Return", "30 Days Return"…).
 * Product → its own choice; else category policy; else the default policy.
 */

import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, RotateCcw, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { ConfirmDialog } from "@/components/admin/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { readableError, useAdminCan } from "@/lib/admin/use-admin";
import { returnTermsFromPolicy } from "@/lib/fulfilment";
import {
  archiveReturnPolicy,
  listReturnPolicies,
  saveReturnPolicy,
  type ReturnPolicyFormValues,
} from "@/lib/admin/shipping-fn";

export const Route = createFileRoute("/admin/return-policies")({
  head: () => ({ meta: [{ title: "Return Policies — ADS Wholesaler Admin" }] }),
  component: ReturnPoliciesPage,
});

type Policy = Awaited<ReturnType<typeof listReturnPolicies>>[number];

const BLANK: ReturnPolicyFormValues = {
  name: "",
  returnDays: 7,
  changeOfMind: false,
  damaged: true,
  defective: true,
  wrongItem: true,
  missingParts: true,
  requiresUnused: true,
  requiresOriginalPackaging: true,
  requiresTags: false,
  returnShippingPaidBy: "store",
  description: null,
  isDefault: false,
  isActive: true,
  sortOrder: 0,
};

function ReturnPoliciesPage() {
  const qc = useQueryClient();
  const can = useAdminCan();
  const canManage = can("policies.manage");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "return-policies"],
    queryFn: () => listReturnPolicies(),
  });
  const [editing, setEditing] = React.useState<Policy | "new" | null>(null);
  const [deleting, setDeleting] = React.useState<Policy | null>(null);

  const archive = useMutation({
    mutationFn: (id: string) => archiveReturnPolicy({ data: { id } }),
    onSuccess: () => {
      toast.success("Policy deleted.");
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ["admin", "return-policies"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Return Policies"
        description="Return windows and conditions shown on product pages and saved with every order."
        action={
          canManage && (
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              <Plus className="size-4" /> New policy
            </button>
          )
        }
      />
      <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
        Which policy a product shows: the product's own choice (product form → Returns) → its
        category's policy (Categories) → the <b>default</b> policy below. Warranty is set separately
        per product.
      </div>

      {isError ? (
        <AdminErrorState onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <AdminTableSkeleton rows={3} cols={4} />
      ) : data.length === 0 ? (
        <AdminEmptyState
          title="No return policies"
          description="Create one such as “7 Days Return”."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Policy</th>
                <th className="px-4 py-2.5">Window</th>
                <th className="hidden px-4 py-2.5 md:table-cell">Accepted reasons</th>
                <th className="px-4 py-2.5">Used by</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((p) => {
                const terms = returnTermsFromPolicy(p, "store");
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2 font-medium">
                        <RotateCcw className="size-4 text-primary" />
                        {p.name}
                        {p.isDefault && (
                          <Badge className="gap-1 border-0 bg-primary/10 text-primary">
                            <Star className="size-3" /> Default
                          </Badge>
                        )}
                        {!p.isActive && <Badge variant="outline">Inactive</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {p.returnDays > 0 ? `${p.returnDays} days` : "No returns"}
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-muted-foreground md:table-cell">
                      {terms.reasons.join(", ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {p.categoryCount} categories · {p.productCount} products
                    </td>
                    <td className="px-4 py-3">
                      {canManage && (
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            title="Edit"
                            onClick={() => setEditing(p)}
                            className="rounded-md p-1.5 hover:bg-accent"
                          >
                            <Pencil className="size-4" />
                          </button>
                          {!p.isDefault && (
                            <button
                              type="button"
                              title="Delete"
                              onClick={() => setDeleting(p)}
                              className="rounded-md p-1.5 hover:bg-destructive/10"
                            >
                              <Trash2 className="size-4 text-destructive" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <PolicySheet policy={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        description="Categories and products using it fall back to the next policy (category → default). Past orders keep the terms they were bought with."
        confirmLabel="Delete policy"
        variant="destructive"
        isPending={archive.isPending}
        onConfirm={() => deleting && archive.mutate(deleting.id)}
      />
    </div>
  );
}

function PolicySheet({ policy, onClose }: { policy: Policy | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState<ReturnPolicyFormValues>(() =>
    policy
      ? {
          name: policy.name,
          returnDays: policy.returnDays,
          changeOfMind: policy.changeOfMind,
          damaged: policy.damaged,
          defective: policy.defective,
          wrongItem: policy.wrongItem,
          missingParts: policy.missingParts,
          requiresUnused: policy.requiresUnused,
          requiresOriginalPackaging: policy.requiresOriginalPackaging,
          requiresTags: policy.requiresTags,
          returnShippingPaidBy: policy.returnShippingPaidBy,
          description: policy.description,
          isDefault: policy.isDefault,
          isActive: policy.isActive,
          sortOrder: policy.sortOrder,
        }
      : BLANK,
  );
  const [error, setError] = React.useState("");
  const set = <K extends keyof ReturnPolicyFormValues>(k: K, val: ReturnPolicyFormValues[K]) =>
    setV((s) => ({ ...s, [k]: val }));

  const save = useMutation({
    mutationFn: () => saveReturnPolicy({ data: { id: policy?.id ?? null, policy: v } }),
    onSuccess: () => {
      toast.success(policy ? "Policy saved." : "Policy created.");
      qc.invalidateQueries({ queryKey: ["admin", "return-policies"] });
      qc.invalidateQueries({ queryKey: ["admin", "fulfilment-options"] });
      onClose();
    },
    onError: (e: Error) => setError(readableError(e.message)),
  });

  const input =
    "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";
  const check = (k: keyof ReturnPolicyFormValues, label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={Boolean(v[k])}
        onChange={(e) => set(k, e.target.checked as never)}
        className="size-4 accent-primary"
      />
      {label}
    </label>
  );
  const returnable = v.returnDays > 0;

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{policy ? `Edit ${policy.name}` : "New return policy"}</SheetTitle>
        </SheetHeader>
        <form
          className="mt-4 space-y-4 px-1 pb-8"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            if (!Number.isInteger(v.returnDays) || v.returnDays < 0)
              return setError("Return days must be 0 or more.");
            save.mutate();
          }}
        >
          <div className="grid grid-cols-[1fr_140px] gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold">Name *</span>
              <input
                value={v.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="7 Days Return"
                className={input}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold">Return window (days)</span>
              <input
                type="number"
                min={0}
                value={Number.isFinite(v.returnDays) ? v.returnDays : ""}
                onChange={(e) =>
                  set("returnDays", e.target.value === "" ? NaN : Number(e.target.value))
                }
                className={input}
              />
            </label>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">0 days = “No Returns”.</p>

          {returnable && (
            <>
              <fieldset className="space-y-2 rounded-lg border border-border p-3">
                <legend className="px-1 text-xs font-semibold">Accepted return reasons</legend>
                {check("changeOfMind", "Change of mind")}
                {check("damaged", "Damaged item")}
                {check("defective", "Defective / not working")}
                {check("wrongItem", "Wrong item delivered")}
                {check("missingParts", "Missing parts / incomplete")}
              </fieldset>
              <fieldset className="space-y-2 rounded-lg border border-border p-3">
                <legend className="px-1 text-xs font-semibold">Conditions</legend>
                {check("requiresUnused", "Item must be unused")}
                {check("requiresOriginalPackaging", "Original packaging required")}
                {check("requiresTags", "Tags & accessories must be included")}
                <label className="flex items-center justify-between gap-2 pt-1 text-sm">
                  Return shipping paid by
                  <select
                    value={v.returnShippingPaidBy}
                    onChange={(e) =>
                      set("returnShippingPaidBy", e.target.value as "customer" | "store")
                    }
                    className="rounded-lg border border-border bg-background px-2 py-1 text-sm"
                  >
                    <option value="store">Store</option>
                    <option value="customer">Customer</option>
                  </select>
                </label>
              </fieldset>
            </>
          )}

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold">Details shown to customers</span>
            <textarea
              rows={3}
              value={v.description ?? ""}
              onChange={(e) => set("description", e.target.value || null)}
              className={input}
            />
          </label>
          <div className="flex flex-wrap gap-4">
            {check("isActive", "Active")}
            {check("isDefault", "Default policy for the store")}
          </div>

          {error && (
            <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={save.isPending}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
            >
              {save.isPending && <Loader2 className="size-4 animate-spin" />}
              Save policy
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
