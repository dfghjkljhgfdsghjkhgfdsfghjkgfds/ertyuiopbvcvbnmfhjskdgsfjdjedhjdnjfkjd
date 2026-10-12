/**
 * DELIVERY ZONES — Battery Mandu Admin (/admin/delivery-zones)
 * Groups of provinces / districts / areas with their own delivery window and
 * standard charge (e.g. Kathmandu Valley 1–2 days Rs. 100, Outside Valley 3–7
 * days). Products can override both per zone in their Delivery & Shipping tab.
 */

import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Loader2, MapPinned, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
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
import {
  archiveDeliveryZone,
  listDeliveryZones,
  saveDeliveryZone,
  type ZoneFormValues,
} from "@/lib/admin/shipping-fn";
import { searchLocalitiesAdmin } from "@/lib/admin/locations-fn";

export const Route = createFileRoute("/admin/delivery-zones")({
  head: () => ({ meta: [{ title: "Delivery Zones — Battery Mandu Admin" }] }),
  component: DeliveryZonesPage,
});

type Data = Awaited<ReturnType<typeof listDeliveryZones>>;
type Zone = Data["zones"][number];
type Tree = Data["tree"];

function DeliveryZonesPage() {
  const qc = useQueryClient();
  const can = useAdminCan();
  const canManage = can("shipping.manage");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "delivery-zones"],
    queryFn: () => listDeliveryZones(),
  });
  const [editing, setEditing] = React.useState<Zone | "new" | null>(null);
  const [deleting, setDeleting] = React.useState<Zone | null>(null);

  const archive = useMutation({
    mutationFn: (id: string) => archiveDeliveryZone({ data: { id } }),
    onSuccess: () => {
      toast.success("Zone deleted.");
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ["admin", "delivery-zones"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Delivery Zones"
        description="Where you deliver, how long it takes and the standard delivery charge for each area."
        action={
          canManage && (
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              <Plus className="size-4" /> New zone
            </button>
          )
        }
      />

      <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
        A customer's district (or municipality) is matched to the most specific zone: area →
        district → province; ties go to the higher priority. Anything unmatched uses the{" "}
        <b>fallback</b> zone. If no zone matches and there's no fallback, the location is shown as
        not deliverable.
      </div>

      {isError ? (
        <AdminErrorState onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <AdminTableSkeleton rows={3} cols={4} />
      ) : data.zones.length === 0 ? (
        <AdminEmptyState
          title="No delivery zones yet"
          description="Create a zone like “Kathmandu Valley” to start quoting delivery."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.zones.map((z) => (
            <div key={z.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <MapPinned className="size-4 text-primary" />
                    <h3 className="font-semibold text-foreground">{z.name}</h3>
                    <code className="rounded bg-muted px-1.5 text-[11px]">{z.code}</code>
                    {z.isFallback && (
                      <Badge className="border-0 bg-primary/10 text-primary">Fallback</Badge>
                    )}
                    {!z.isActive && <Badge variant="outline">Inactive</Badge>}
                  </div>
                  {z.description && (
                    <p className="mt-1 text-xs text-muted-foreground">{z.description}</p>
                  )}
                </div>
                {canManage && (
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      title="Edit"
                      onClick={() => setEditing(z)}
                      className="rounded-md p-1.5 hover:bg-accent"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => setDeleting(z)}
                      className="rounded-md p-1.5 hover:bg-destructive/10"
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </button>
                  </div>
                )}
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <Stat label="Delivery" value={`${z.minDays}–${z.maxDays} days`} />
                <Stat label="Standard charge" value={formatPrice(z.standardCharge, storeConfig)} />
                <Stat
                  label="Free above"
                  value={
                    z.freeShippingAbove !== null
                      ? formatPrice(z.freeShippingAbove, storeConfig)
                      : "Store setting"
                  }
                />
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Covers: </span>
                {describeCoverage(z, data.tree, data.localityNames)}
              </p>
            </div>
          ))}
        </div>
      )}

      {data && editing && (
        <ZoneSheet
          zone={editing === "new" ? null : editing}
          tree={data.tree}
          localityNames={data.localityNames}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        description="Customers in its areas will fall back to the fallback zone. Product overrides for this zone are removed."
        confirmLabel="Delete zone"
        variant="destructive"
        isPending={archive.isPending}
        onConfirm={() => deleting && archive.mutate(deleting.id)}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/40 px-2.5 py-2">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="font-semibold text-foreground">{value}</dd>
    </div>
  );
}

function describeCoverage(z: Zone, tree: Tree, localityNames: Record<string, string> = {}): string {
  if (z.locations.length === 0)
    return z.isFallback ? "Everywhere not covered by another zone" : "Nothing yet";
  const names = z.locations.map((l) =>
    l.localityId
      ? `Tole: ${localityNames[l.localityId] ?? l.localityId}`
      : l.areaId && l.wardNumber
        ? `${tree.areas.find((a) => a.id === l.areaId)?.name ?? l.areaId} ward ${l.wardNumber}`
        : l.areaId
          ? (tree.areas.find((a) => a.id === l.areaId)?.name ?? l.areaId)
          : l.districtId
            ? (tree.districts.find((d) => d.id === l.districtId)?.name ?? l.districtId)
            : `${tree.provinces.find((p) => p.id === l.provinceId)?.name ?? l.provinceId} Province`,
  );
  return names.length > 8
    ? `${names.slice(0, 8).join(", ")} +${names.length - 8} more`
    : names.join(", ");
}

// ─── Editor ───────────────────────────────────────────────────────────────────

type Loc = ZoneFormValues["locations"][number];
const locKey = (l: Loc) =>
  l.localityId
    ? `tole:${l.localityId}`
    : l.areaId && l.wardNumber
      ? `${l.areaId}#${l.wardNumber}`
      : (l.areaId ?? l.districtId ?? l.provinceId ?? "");

function ZoneSheet({
  zone,
  tree,
  localityNames: initialNames,
  onClose,
}: {
  zone: Zone | null;
  tree: Tree;
  localityNames: Record<string, string>;
  onClose: () => void;
}) {
  const [localityNames, setLocalityNames] = React.useState(initialNames);
  const qc = useQueryClient();
  const [v, setV] = React.useState<ZoneFormValues>(() =>
    zone
      ? {
          name: zone.name,
          code: zone.code,
          description: zone.description,
          priority: zone.priority,
          isActive: zone.isActive,
          isFallback: zone.isFallback,
          minDays: zone.minDays,
          maxDays: zone.maxDays,
          standardCharge: zone.standardCharge,
          freeShippingAbove: zone.freeShippingAbove,
          sortOrder: zone.sortOrder,
          locations: zone.locations,
        }
      : {
          name: "",
          code: "",
          description: null,
          priority: 0,
          isActive: true,
          isFallback: false,
          minDays: 1,
          maxDays: 3,
          standardCharge: 0,
          freeShippingAbove: null,
          sortOrder: 0,
          locations: [],
        },
  );
  const [error, setError] = React.useState("");
  const [open, setOpen] = React.useState<string | null>(null);
  const set = <K extends keyof ZoneFormValues>(k: K, val: ZoneFormValues[K]) =>
    setV((s) => ({ ...s, [k]: val }));

  const selected = new Set(v.locations.map(locKey));
  const toggle = (l: Loc) =>
    set(
      "locations",
      selected.has(locKey(l))
        ? v.locations.filter((x) => locKey(x) !== locKey(l))
        : [...v.locations, l],
    );

  const save = useMutation({
    mutationFn: () => saveDeliveryZone({ data: { id: zone?.id ?? null, zone: v } }),
    onSuccess: () => {
      toast.success(zone ? "Zone saved." : "Zone created.");
      qc.invalidateQueries({ queryKey: ["admin", "delivery-zones"] });
      qc.invalidateQueries({ queryKey: ["admin", "fulfilment-options"] });
      onClose();
    },
    onError: (e: Error) => setError(readableError(e.message)),
  });

  const num = (s: string) => (s.trim() === "" ? NaN : Number(s));
  const input =
    "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{zone ? `Edit ${zone.name}` : "New delivery zone"}</SheetTitle>
        </SheetHeader>
        <form
          className="mt-4 space-y-4 px-1 pb-8"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            if (v.maxDays < v.minDays)
              return setError("Maximum days must be at least the minimum days.");
            if (
              [v.minDays, v.maxDays, v.standardCharge].some((n) => !Number.isFinite(n) || n < 0)
            ) {
              return setError("Days and charge must be zero or more.");
            }
            save.mutate();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Zone name *">
              <input
                value={v.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setV((s) => ({
                    ...s,
                    name,
                    code: zone
                      ? s.code
                      : name
                          .toUpperCase()
                          .replace(/[^A-Z0-9]+/g, "_")
                          .replace(/(^_|_$)/g, ""),
                  }));
                }}
                placeholder="Kathmandu Valley"
                className={input}
              />
            </Field>
            <Field label="Code *">
              <input
                value={v.code}
                onChange={(e) => set("code", e.target.value.toUpperCase())}
                className={input}
              />
            </Field>
          </div>
          <Field label="Description">
            <input
              value={v.description ?? ""}
              onChange={(e) => set("description", e.target.value || null)}
              className={input}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Min delivery days *" hint="after dispatch">
              <input
                type="number"
                min={0}
                value={v.minDays}
                onChange={(e) => set("minDays", num(e.target.value))}
                className={input}
              />
            </Field>
            <Field label="Max delivery days *">
              <input
                type="number"
                min={0}
                value={v.maxDays}
                onChange={(e) => set("maxDays", num(e.target.value))}
                className={input}
              />
            </Field>
            <Field label="Standard charge (Rs.) *">
              <input
                type="number"
                min={0}
                step="any"
                value={v.standardCharge}
                onChange={(e) => set("standardCharge", num(e.target.value))}
                className={input}
              />
            </Field>
            <Field label="Free delivery above (Rs.)" hint="blank = store setting">
              <input
                type="number"
                min={0}
                step="any"
                value={v.freeShippingAbove ?? ""}
                onChange={(e) =>
                  set("freeShippingAbove", e.target.value === "" ? null : num(e.target.value))
                }
                className={input}
              />
            </Field>
            <Field label="Priority" hint="higher wins ties">
              <input
                type="number"
                value={v.priority}
                onChange={(e) => set("priority", num(e.target.value) || 0)}
                className={input}
              />
            </Field>
            <Field label="Sort order">
              <input
                type="number"
                min={0}
                value={v.sortOrder}
                onChange={(e) => set("sortOrder", num(e.target.value) || 0)}
                className={input}
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={v.isActive}
                onChange={(e) => set("isActive", e.target.checked)}
                className="size-4 accent-primary"
              />
              Active
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={v.isFallback}
                onChange={(e) => set("isFallback", e.target.checked)}
                className="size-4 accent-primary"
              />
              Fallback zone (everywhere else)
            </label>
          </div>

          <div>
            <p className="text-sm font-semibold">Areas covered</p>
            <p className="mb-2 text-xs text-muted-foreground">
              Tick a whole province, individual districts, or specific municipalities.
            </p>
            <div className="max-h-[420px] divide-y divide-border overflow-y-auto rounded-lg border border-border">
              {tree.provinces.map((p) => {
                const districts = tree.districts.filter((d) => d.provinceId === p.id);
                const count = v.locations.filter(
                  (l) => l.provinceId === p.id || districts.some((d) => d.id === l.districtId),
                ).length;
                return (
                  <div key={p.id}>
                    <div className="flex items-center gap-2 px-3 py-2">
                      <input
                        type="checkbox"
                        checked={selected.has(p.id)}
                        onChange={() =>
                          toggle({ provinceId: p.id, districtId: null, areaId: null })
                        }
                        className="size-4 accent-primary"
                      />
                      <button
                        type="button"
                        onClick={() => setOpen(open === p.id ? null : p.id)}
                        className="flex flex-1 items-center justify-between text-left text-sm font-medium"
                      >
                        {p.name} Province
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">
                          {count > 0 && `${count} selected`}
                          <ChevronDown
                            className={cn(
                              "size-4 transition-transform",
                              open === p.id && "rotate-180",
                            )}
                          />
                        </span>
                      </button>
                    </div>
                    {open === p.id && (
                      <div className="grid grid-cols-1 gap-1 bg-muted/30 px-8 py-2 sm:grid-cols-2">
                        {districts.map((d) => {
                          const areas = tree.areas.filter((a) => a.districtId === d.id);
                          return (
                            <div key={d.id} className="text-sm">
                              <label className="flex items-center gap-2 py-0.5">
                                <input
                                  type="checkbox"
                                  checked={selected.has(d.id)}
                                  onChange={() =>
                                    toggle({ provinceId: null, districtId: d.id, areaId: null })
                                  }
                                  className="size-3.5 accent-primary"
                                />
                                {d.name}
                              </label>
                              {areas.length > 0 && !selected.has(d.id) && (
                                <details className="ml-5 text-xs text-muted-foreground">
                                  <summary className="cursor-pointer">
                                    Municipalities ({areas.length})
                                  </summary>
                                  {areas.map((a) => (
                                    <label key={a.id} className="flex items-center gap-1.5 py-0.5">
                                      <input
                                        type="checkbox"
                                        checked={selected.has(a.id)}
                                        onChange={() =>
                                          toggle({
                                            provinceId: null,
                                            districtId: null,
                                            areaId: a.id,
                                          })
                                        }
                                        className="size-3 accent-primary"
                                      />
                                      {a.name}
                                    </label>
                                  ))}
                                </details>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <WardAndToleRules
            tree={tree}
            locations={v.locations}
            localityNames={localityNames}
            onAdd={(l, name) => {
              if (l.localityId && name) setLocalityNames((m) => ({ ...m, [l.localityId!]: name }));
              if (!selected.has(locKey(l))) set("locations", [...v.locations, l]);
            }}
            onRemove={(l) =>
              set(
                "locations",
                v.locations.filter((x) => locKey(x) !== locKey(l)),
              )
            }
          />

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
              Save zone
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-foreground">
        {label}
        {hint && <span className="ml-1 font-normal text-muted-foreground">({hint})</span>}
      </span>
      {children}
    </label>
  );
}

// ─── Ward / tole rules ────────────────────────────────────────────────────────

/**
 * Rules finer than a municipality: one ward of a municipality, or one tole /
 * village. They win over municipality, district and province rules.
 */
function WardAndToleRules({
  tree,
  locations,
  localityNames,
  onAdd,
  onRemove,
}: {
  tree: Tree;
  locations: Loc[];
  localityNames: Record<string, string>;
  onAdd: (l: Loc, name?: string) => void;
  onRemove: (l: Loc) => void;
}) {
  const [districtId, setDistrictId] = React.useState("");
  const [areaId, setAreaId] = React.useState("");
  const [q, setQ] = React.useState("");
  const area = tree.areas.find((a) => a.id === areaId);
  const { data: hits = [], isFetching } = useQuery({
    queryKey: ["admin", "zone-tole-search", q, districtId, areaId],
    queryFn: () =>
      searchLocalitiesAdmin({
        data: { q, districtId: districtId || null, areaId: areaId || null },
      }),
    enabled: q.trim().length >= 2,
  });
  const fine = locations.filter((l) => l.localityId || (l.areaId && l.wardNumber));
  const sel =
    "w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring";
  return (
    <div>
      <p className="text-sm font-semibold">Specific wards or toles</p>
      <p className="mb-2 text-xs text-muted-foreground">
        Most specific wins: tole → ward → municipality → district → province → fallback zone.
      </p>
      {fine.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {fine.map((l) => (
            <span
              key={l.localityId ?? `${l.areaId}#${l.wardNumber}`}
              className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
            >
              {l.localityId
                ? `Tole: ${localityNames[l.localityId] ?? l.localityId}`
                : `${tree.areas.find((a) => a.id === l.areaId)?.name ?? l.areaId} · ward ${l.wardNumber}`}
              <button type="button" aria-label="Remove rule" onClick={() => onRemove(l)}>
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="space-y-2 rounded-lg border border-border p-3">
        <div className="grid grid-cols-2 gap-2">
          <select
            value={districtId}
            onChange={(e) => {
              setDistrictId(e.target.value);
              setAreaId("");
            }}
            aria-label="District"
            className={sel}
          >
            <option value="">District…</option>
            {tree.districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            value={areaId}
            disabled={!districtId}
            onChange={(e) => setAreaId(e.target.value)}
            aria-label="Municipality"
            className={sel}
          >
            <option value="">Municipality…</option>
            {tree.areas
              .filter((a) => a.districtId === districtId)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
        </div>
        {area?.wardCount ? (
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Add a ward of {area.name}:</p>
            <div className="flex flex-wrap gap-1">
              {Array.from({ length: area.wardCount }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() =>
                    onAdd({
                      provinceId: null,
                      districtId: null,
                      areaId: area.id,
                      wardNumber: n,
                      localityId: null,
                    })
                  }
                  className="min-w-8 rounded border border-border px-1.5 py-0.5 text-xs tabular-nums hover:border-primary"
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search a tole / village to add…"
            className={sel}
          />
          {isFetching && <Loader2 className="mt-1 size-4 animate-spin" />}
          {hits.length > 0 && (
            <ul className="mt-1 max-h-40 divide-y divide-border overflow-y-auto rounded border border-border">
              {hits.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() =>
                      onAdd(
                        {
                          provinceId: null,
                          districtId: null,
                          areaId: null,
                          wardNumber: null,
                          localityId: h.id,
                        },
                        h.name,
                      )
                    }
                    className="block w-full px-2 py-1.5 text-left text-xs hover:bg-accent"
                  >
                    <b>{h.name}</b> <span className="text-muted-foreground">{h.parentLabel}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
