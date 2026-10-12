/**
 * ADDRESS DATA — Battery Mandu Admin (/admin/locations)
 * Nepal's provinces and districts (fixed reference data) and the
 * municipalities / areas offered in each district's checkout dropdown.
 * Districts with no areas let customers type their municipality instead.
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminErrorState, AdminTableSkeleton } from "@/components/admin/shared/AdminStates";
import { readableError, useAdminCan } from "@/lib/admin/use-admin";
import {
  deleteArea,
  listDistrictAreas,
  listLocationAdmin,
  saveArea,
  setDistrictActive,
} from "@/lib/admin/shipping-fn";

export const Route = createFileRoute("/admin/locations")({
  head: () => ({ meta: [{ title: "Address Data — Battery Mandu Admin" }] }),
  component: LocationsPage,
});

const AREA_TYPES = [
  ["metropolitan", "Metropolitan City"],
  ["sub_metropolitan", "Sub-Metropolitan City"],
  ["municipality", "Municipality"],
  ["rural_municipality", "Rural Municipality"],
  ["area", "Area / Locality"],
] as const;
type AreaType = (typeof AREA_TYPES)[number][0];

function LocationsPage() {
  const qc = useQueryClient();
  const can = useAdminCan();
  const canManage = can("shipping.manage");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "locations"],
    queryFn: () => listLocationAdmin(),
  });
  const [districtId, setDistrictId] = React.useState<string | null>("kathmandu");
  const [q, setQ] = React.useState("");

  const toggleDistrict = useMutation({
    mutationFn: (v: { id: string; isActive: boolean }) => setDistrictActive({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "locations"] });
      qc.invalidateQueries({ queryKey: ["location-tree"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isError) return <AdminErrorState onRetry={() => refetch()} />;
  if (isLoading || !data) return <AdminTableSkeleton rows={8} cols={3} />;

  const district = data.districts.find((d) => d.id === districtId) ?? null;
  const filtered = data.districts.filter((d) =>
    d.name.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Address Data"
        description="Provinces, districts and municipalities offered in the checkout address dropdowns."
      />
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="rounded-xl border border-border bg-card">
          <div className="border-b border-border p-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search 77 districts…"
                className="w-full rounded-lg border border-border bg-background py-2 pl-8 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
          <div className="max-h-[600px] overflow-y-auto">
            {data.provinces.map((p) => {
              const ds = filtered.filter((d) => d.provinceId === p.id);
              if (ds.length === 0) return null;
              return (
                <div key={p.id}>
                  <p className="bg-muted/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {p.name} Province
                  </p>
                  {ds.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDistrictId(d.id)}
                      className={cn(
                        "flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-accent/50",
                        districtId === d.id && "bg-primary/10 font-semibold text-primary",
                        !d.isActive && "text-muted-foreground line-through",
                      )}
                    >
                      {d.name}
                      <span className="text-xs text-muted-foreground">{d.areaCount}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        {district ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
              <div>
                <h2 className="font-semibold">{district.name} District</h2>
                <p className="text-xs text-muted-foreground">
                  {district.areaCount === 0
                    ? "No municipalities listed — customers type their municipality."
                    : `${district.areaCount} municipalities / areas in the dropdown.`}
                </p>
              </div>
              {canManage && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={district.isActive}
                    onChange={(e) =>
                      toggleDistrict.mutate({ id: district.id, isActive: e.target.checked })
                    }
                    className="size-4 accent-primary"
                  />
                  Available for delivery addresses
                </label>
              )}
            </div>
            <AreasEditor districtId={district.id} canManage={canManage} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Choose a district.</p>
        )}
      </div>
    </div>
  );
}

function AreasEditor({ districtId, canManage }: { districtId: string; canManage: boolean }) {
  const qc = useQueryClient();
  const { data: areas = [], isLoading } = useQuery({
    queryKey: ["admin", "areas", districtId],
    queryFn: () => listDistrictAreas({ data: { districtId } }),
  });
  const [name, setName] = React.useState("");
  const [type, setType] = React.useState<AreaType>("municipality");
  // Newly added area: highlighted and scrolled into view (the list is A–Z,
  // so it can land far down the list)
  const [justAdded, setJustAdded] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!justAdded) return;
    const el = document.querySelector<HTMLElement>(`[data-area-id="${CSS.escape(justAdded)}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    const t = setTimeout(() => setJustAdded(null), 4000);
    return () => clearTimeout(t);
  }, [justAdded, areas]);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", "areas", districtId] });
    qc.invalidateQueries({ queryKey: ["admin", "locations"] });
    qc.invalidateQueries({ queryKey: ["location-tree"] });
  };

  const save = useMutation({
    mutationFn: (v: { id: string | null; name: string; type: AreaType; isActive: boolean }) =>
      saveArea({
        data: { id: v.id, area: { districtId, name: v.name, type: v.type, isActive: v.isActive } },
      }),
    onSuccess: (r, v) => {
      if (!v.id) {
        toast.success(`Added “${v.name}”. It now shows in the address dropdowns.`);
        setName("");
        setJustAdded(r.id);
      }
      refresh();
    },
    onError: (e: Error) =>
      toast.error(
        /Invalid server function/i.test(e.message)
          ? "The admin page is out of date — refresh the page and try again."
          : readableError(e.message) || "Could not save the area.",
      ),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteArea({ data: { id } }),
    onSuccess: (r) => {
      toast.success(
        r.result === "deleted" ? "Removed." : "Used by saved addresses — deactivated instead.",
      );
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="rounded-xl border border-border bg-card">
      {canManage && (
        <form
          className="flex flex-wrap gap-2 border-b border-border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            const clean = name.trim();
            if (clean.length < 2) {
              toast.error("Enter the municipality / area name (at least 2 letters).");
              return;
            }
            if (areas.some((a) => a.name.toLowerCase() === clean.toLowerCase())) {
              toast.error(`“${clean}” is already in this district.`);
              return;
            }
            save.mutate({ id: null, name: clean, type, isActive: true });
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Add municipality / area, e.g. Budhanilkantha"
            className="min-w-48 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as AreaType)}
            className="rounded-lg border border-border bg-background px-2 py-2 text-sm"
          >
            {AREA_TYPES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={save.isPending}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {save.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}{" "}
            Add
          </button>
        </form>
      )}
      {isLoading ? (
        <p className="p-4 text-sm text-muted-foreground">Loading…</p>
      ) : areas.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">
          No municipalities listed for this district yet.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {areas.map((a) => (
            <li
              key={a.id}
              data-area-id={a.id}
              className={cn(
                "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-700",
                justAdded === a.id && "bg-success/15",
              )}
            >
              <span className={cn("flex-1", !a.isActive && "text-muted-foreground line-through")}>
                {a.name}
              </span>
              <span className="text-xs text-muted-foreground">
                {AREA_TYPES.find(([v]) => v === a.type)?.[1]}
              </span>
              {canManage && (
                <>
                  <label className="flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={a.isActive}
                      onChange={(e) =>
                        save.mutate({
                          id: a.id,
                          name: a.name,
                          type: a.type,
                          isActive: e.target.checked,
                        })
                      }
                      className="size-3.5 accent-primary"
                    />
                    Active
                  </label>
                  <button
                    type="button"
                    title="Remove"
                    onClick={async () => {
                      if (
                        await confirmAction({
                          title: "Remove this area?",
                          itemName: a.name,
                          description: "It will no longer appear in the address dropdowns.",
                          confirmLabel: "Remove",
                        })
                      )
                        remove.mutate(a.id);
                    }}
                    className="rounded-md p-1 hover:bg-destructive/10"
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
