/**
 * ADDRESS DATA — Battery Mandu Admin (/admin/locations)
 * Nepal address master data: Province → District → Municipality / Rural
 * Municipality → Ward → Tole / village. Overview with live counts, browse and
 * edit every level, review customer-typed toles, CSV / JSON import (preview →
 * confirm → apply) and export, import history. Changes need shipping.manage
 * and are audit-logged; records are deactivated or merged, never deleted.
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileUp,
  GitMerge,
  History,
  Inbox,
  Loader2,
  Pencil,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminErrorState, AdminTableSkeleton } from "@/components/admin/shared/AdminStates";
import { readableError, useAdminCan } from "@/lib/admin/use-admin";
import {
  applyLocationImportFn,
  exportLocationsFn,
  getLocationImportErrors,
  getLocationOverview,
  listLocalLevels,
  listLocalitiesAdmin,
  listLocationImports,
  listLocationSuggestions,
  listWardsFn,
  locationDependentsFn,
  mergeLocalitiesFn,
  previewLocationImportFn,
  reviewLocationSuggestion,
  saveLocalLevelFn,
  saveLocalityFn,
  searchLocalitiesAdmin,
  setDistrictActiveFn,
  setWardActiveFn,
  type LocalLevelFormValues,
  type LocalityFormValues,
} from "@/lib/admin/locations-fn";
import { LOCAL_LEVEL_TYPE_LABEL, LOCALITY_TYPE_LABEL } from "@/lib/location-search";
import { toCsv } from "@/lib/location-import";

export const Route = createFileRoute("/admin/locations")({
  head: () => ({ meta: [{ title: "Address Data — Battery Mandu Admin" }] }),
  component: LocationsPage,
});

type Tab = "overview" | "browse" | "localities" | "suggestions" | "import" | "history";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "browse", label: "Municipalities & wards" },
  { id: "localities", label: "Toles / villages" },
  { id: "suggestions", label: "Customer suggestions" },
  { id: "import", label: "Import / export" },
  { id: "history", label: "Import history" },
];

const LL_TYPES = [
  "metropolitan",
  "sub_metropolitan",
  "municipality",
  "rural_municipality",
  "area",
] as const;
const LOC_TYPES = Object.keys(LOCALITY_TYPE_LABEL) as LocalityFormValues["type"][];

const inputCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring disabled:opacity-60";

function errText(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return /Invalid server function/i.test(msg)
    ? "The admin page is out of date — refresh the page and try again."
    : readableError(msg) || "Something went wrong.";
}

function useOverview() {
  return useQuery({
    queryKey: ["admin", "locations", "overview"],
    queryFn: () => getLocationOverview(),
  });
}

function useInvalidateLocations() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["admin", "locations"] });
    void qc.invalidateQueries({ queryKey: ["location-tree"] });
    void qc.invalidateQueries({ queryKey: ["address-places"] });
  };
}

function LocationsPage() {
  const can = useAdminCan();
  const canManage = can("shipping.manage");
  const [tab, setTab] = React.useState<Tab>("overview");
  const [localityScope, setLocalityScope] = React.useState<{
    districtId: string | null;
    areaId: string | null;
  }>({
    districtId: null,
    areaId: null,
  });
  const { data, isLoading, isError, refetch } = useOverview();

  if (isError) return <AdminErrorState onRetry={() => refetch()} />;
  if (isLoading || !data) return <AdminTableSkeleton rows={8} cols={4} />;
  const o = data.overview;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Address Data"
        description="Nepal provinces, districts, municipalities, wards and toles used by checkout, saved addresses and delivery zones."
      />
      {!o.schemaReady && (
        <div className="flex gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div className="space-y-1">
            <p className="font-semibold">
              Address database upgrade not applied yet — showing the bundled dataset (read-only).
            </p>
            <p className="text-muted-foreground">
              Checkout already offers all {o.localLevels.total} local levels, their wards and{" "}
              {o.localities.bundledAvailable.toLocaleString()} toles / villages from the bundled
              verified files. To edit, import or review suggestions, run migration{" "}
              <code className="rounded bg-muted px-1">0013_nepal_address_system.sql</code> and then{" "}
              <code className="rounded bg-muted px-1">npm run db:import-locations</code>.
            </p>
          </div>
        </div>
      )}
      <div className="flex gap-1 overflow-x-auto border-b border-border" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "shrink-0 border-b-2 px-3 py-2 text-sm font-semibold",
              tab === t.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {t.id === "suggestions" && o.suggestionsPending > 0 && (
              <span className="ml-1.5 rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">
                {o.suggestionsPending}
              </span>
            )}
          </button>
        ))}
      </div>
      {tab === "overview" && <OverviewTab data={data} />}
      {tab === "browse" && (
        <BrowseTab
          data={data}
          canManage={canManage && o.schemaReady}
          onShowLocalities={(scope) => {
            setLocalityScope(scope);
            setTab("localities");
          }}
        />
      )}
      {tab === "localities" && (
        <LocalitiesTab
          data={data}
          canManage={canManage && o.schemaReady}
          initialScope={localityScope}
        />
      )}
      {tab === "suggestions" && (
        <SuggestionsTab data={data} canManage={canManage && o.schemaReady} />
      )}
      {tab === "import" && <ImportTab data={data} canManage={canManage && o.schemaReady} />}
      {tab === "history" && <HistoryTab />}
    </div>
  );
}

type OverviewData = Awaited<ReturnType<typeof getLocationOverview>>;

// ─── Overview ─────────────────────────────────────────────────────────────────

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

function OverviewTab({ data }: { data: OverviewData }) {
  const o = data.overview;
  const n = (v: number) => v.toLocaleString();
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Provinces" value={n(o.provinces.total)} sub={`${o.provinces.active} active`} />
        <Stat label="Districts" value={n(o.districts.total)} sub={`${o.districts.active} active`} />
        <Stat
          label="Local levels"
          value={n(o.localLevels.total)}
          sub={`${o.localLevels.active} active · ${o.localLevels.withOfficialCode} with official code · ${o.localLevels.inDatabase} in database`}
        />
        <Stat
          label="Wards"
          value={n(o.schemaReady ? o.wards.inDatabase : o.wards.expected)}
          sub={
            o.schemaReady
              ? `${n(o.wards.expected)} expected from ward counts`
              : "from bundled ward counts (not in database yet)"
          }
        />
        <Stat
          label="Toles / villages"
          value={n(
            o.schemaReady && o.localities.inDatabase > 0
              ? o.localities.inDatabase
              : o.localities.bundledAvailable,
          )}
          sub={
            o.schemaReady && o.localities.inDatabase > 0
              ? `${n(o.localities.active)} active · ${n(o.localities.verified)} verified · ${n(o.localities.unverified)} unverified`
              : "bundled OpenStreetMap places (not imported yet)"
          }
        />
        <Stat
          label="Missing verified data"
          value={n(o.localLevels.unverified)}
          sub={`local levels not verified · ${o.localLevels.total - o.localLevels.withWardCount} without a ward count`}
        />
        <Stat
          label="Customer suggestions"
          value={n(o.suggestionsPending)}
          sub="waiting for review"
        />
        <Stat
          label="Last import"
          value={o.lastImport ? new Date(o.lastImport.at).toLocaleDateString() : "—"}
          sub={
            o.lastImport
              ? `${o.lastImport.level.replace("_", " ")} · ${o.lastImport.sourceName ?? ""} ${o.lastImport.datasetVersion ?? ""}`
              : "nothing imported yet"
          }
        />
      </div>
      {o.localities.bySource.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Toles by source:{" "}
          {o.localities.bySource.map((s) => `${s.source} ${n(s.count)}`).join(" · ")}
        </p>
      )}
      <div className="rounded-xl border border-border bg-card p-4 text-sm">
        <h2 className="mb-2 flex items-center gap-2 font-semibold">
          <Database className="size-4 text-primary" /> Datasets
        </h2>
        <ul className="space-y-1.5 text-muted-foreground">
          <li>
            <b className="text-foreground">Local levels (753, official codes):</b> Election
            Commission Nepal — Nepal Local Level Code (ec.nsonepal.gov.np), bundled as{" "}
            {o.bundled.dataset} ({o.bundled.generatedAt}).
          </li>
          <li>
            <b className="text-foreground">Ward counts:</b> sagautam5/local-states-nepal (MIT) —
            total 6,743 matches the official national total; marked unverified per ward.
          </li>
          <li>
            <b className="text-foreground">Toles / villages:</b> OpenStreetMap contributors (ODbL),{" "}
            {o.bundled.localitiesDataset}; municipality assigned from MoFAGA / Open Data Nepal
            boundaries (geoBoundaries, CC BY-SA 4.0). This is not every tole in Nepal — customers
            can type theirs, and typed toles appear under “Customer suggestions”.
          </li>
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          Full source, licence and data-quality notes: database/seeds/nepal/SOURCES.md
        </p>
      </div>
    </div>
  );
}

// ─── Browse: province → district → local level → wards ──────────────────────

function BrowseTab({
  data,
  canManage,
  onShowLocalities,
}: {
  data: OverviewData;
  canManage: boolean;
  onShowLocalities: (scope: { districtId: string; areaId: string | null }) => void;
}) {
  const invalidate = useInvalidateLocations();
  const [districtId, setDistrictId] = React.useState<string>("kathmandu");
  const [q, setQ] = React.useState("");
  const [llQ, setLlQ] = React.useState("");
  const [editing, setEditing] = React.useState<{
    id: string | null;
    v: LocalLevelFormValues;
  } | null>(null);
  const [wardsFor, setWardsFor] = React.useState<string | null>(null);
  const district = data.districts.find((d) => d.id === districtId) ?? null;
  const {
    data: lls = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin", "locations", "ll", districtId],
    queryFn: () => listLocalLevels({ data: { districtId } }),
  });
  const toggleDistrict = useMutation({
    mutationFn: (v: { id: string; isActive: boolean }) => setDistrictActiveFn({ data: v }),
    onSuccess: invalidate,
    onError: (e) => toast.error(errText(e)),
  });
  const save = useMutation({
    mutationFn: (e: { id: string | null; v: LocalLevelFormValues }) =>
      saveLocalLevelFn({ data: { id: e.id, localLevel: e.v } }),
    onSuccess: () => {
      toast.success("Saved. Checkout dropdowns update within a minute.");
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast.error(errText(e)),
  });
  const filteredDistricts = data.districts.filter((d) =>
    d.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const llFiltered = lls.filter((a) => {
    const t = llQ.trim().toLowerCase();
    return !t || [a.name, a.nameNe, a.code, ...a.aliases].some((x) => x?.toLowerCase().includes(t));
  });

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border p-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`Search ${data.districts.length} districts…`}
              aria-label="Search districts"
              className="w-full rounded-lg border border-border bg-background py-2 pl-8 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>
        <div className="max-h-[640px] overflow-y-auto">
          {data.provinces.map((p) => {
            const ds = filteredDistricts.filter((d) => d.provinceId === p.id);
            if (ds.length === 0) return null;
            return (
              <div key={p.id}>
                <p className="bg-muted/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {p.name} Province {p.nameNe && <span className="normal-case">· {p.nameNe}</span>}
                </p>
                {ds.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setDistrictId(d.id);
                      setEditing(null);
                      setWardsFor(null);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-accent/50",
                      districtId === d.id && "bg-primary/10 font-semibold text-primary",
                      !d.isActive && "text-muted-foreground line-through",
                    )}
                  >
                    <span>
                      {d.name} <span className="text-[11px] text-muted-foreground">{d.code}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{d.localLevelCount}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      <div className="min-w-0 space-y-3">
        {district && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
            <div>
              <h2 className="font-semibold">
                {district.name} District{" "}
                {district.nameNe && (
                  <span className="text-muted-foreground">· {district.nameNe}</span>
                )}
              </h2>
              <p className="text-xs text-muted-foreground">
                Official code {district.code ?? "—"} · {lls.length} local levels
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onShowLocalities({ districtId: district.id, areaId: null })}
                className="text-sm font-semibold text-primary hover:underline"
              >
                Toles in this district →
              </button>
              {canManage && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={district.isActive}
                    onChange={async (e) => {
                      const isActive = e.target.checked;
                      if (
                        !isActive &&
                        !(await confirmAction({
                          title: `Hide ${district.name} from address forms?`,
                          description:
                            "Customers will not be able to choose it. Saved addresses and past orders keep their text.",
                          confirmLabel: "Hide district",
                          variant: "destructive",
                        }))
                      )
                        return;
                      toggleDistrict.mutate({ id: district.id, isActive });
                    }}
                    className="size-4 accent-primary"
                  />
                  Available in address forms
                </label>
              )}
            </div>
          </div>
        )}

        {editing && (
          <LocalLevelForm
            id={editing.id}
            value={editing.v}
            isNew={!editing.id}
            saving={save.isPending}
            onCancel={() => setEditing(null)}
            onSave={(v) => save.mutate({ id: editing.id, v })}
          />
        )}

        <div className="rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={llQ}
                onChange={(e) => setLlQ(e.target.value)}
                placeholder="Search municipality, code or alias…"
                aria-label="Search local levels"
                className="w-full rounded-lg border border-border bg-background py-2 pl-8 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            {canManage && district && (
              <button
                type="button"
                onClick={() =>
                  setEditing({
                    id: null,
                    v: {
                      districtId: district.id,
                      name: "",
                      nameNe: null,
                      type: "municipality",
                      code: null,
                      aliases: [],
                      wardCount: null,
                      isActive: true,
                      verification: "unverified",
                    },
                  })
                }
                className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
              >
                <Plus className="size-4" /> Add missing local level
              </button>
            )}
          </div>
          {isError ? (
            <AdminErrorState onRetry={() => refetch()} />
          ) : isLoading ? (
            <AdminTableSkeleton rows={6} cols={5} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Local level</th>
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Wards</th>
                    <th className="px-3 py-2">Toles</th>
                    <th className="px-3 py-2">Used by</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {llFiltered.map((a) => (
                    <React.Fragment key={a.id}>
                      <tr
                        className={cn(
                          "border-t border-border",
                          !a.isActive && "text-muted-foreground",
                        )}
                      >
                        <td className="px-3 py-2">
                          <p className={cn("font-medium", !a.isActive && "line-through")}>
                            {a.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {[a.nameNe, ...a.aliases.slice(0, 3)].filter(Boolean).join(" · ")}
                          </p>
                        </td>
                        <td className="px-3 py-2 tabular-nums">{a.code ?? "—"}</td>
                        <td className="px-3 py-2 text-xs">
                          {LOCAL_LEVEL_TYPE_LABEL[a.type] ?? a.type}
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => setWardsFor(wardsFor === a.id ? null : a.id)}
                            className="font-semibold text-primary hover:underline"
                          >
                            {a.wardCount ?? "—"}
                          </button>
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() =>
                              onShowLocalities({ districtId: a.districtId, areaId: a.id })
                            }
                            className="text-primary hover:underline"
                          >
                            {a.localityCount}
                          </button>
                        </td>
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {a.savedAddressCount} addresses · {a.zoneRuleCount} zone rules
                        </td>
                        <td className="px-3 py-2 text-xs">
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 font-semibold",
                              a.verification === "verified"
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : "bg-amber-500/10 text-amber-700 dark:text-amber-400",
                            )}
                          >
                            {a.verification}
                          </span>
                          <span className="ml-1 text-muted-foreground">
                            {a.stored ? a.source : "bundled"}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          {canManage && (
                            <button
                              type="button"
                              aria-label={`Edit ${a.name}`}
                              onClick={() =>
                                setEditing({
                                  id: a.id,
                                  v: {
                                    districtId: a.districtId,
                                    name: a.name,
                                    nameNe: a.nameNe,
                                    type: a.type as LocalLevelFormValues["type"],
                                    code: a.code,
                                    aliases: a.aliases,
                                    wardCount: a.wardCount,
                                    isActive: a.isActive,
                                    verification:
                                      a.verification === "verified" ? "verified" : "unverified",
                                  },
                                })
                              }
                              className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <Pencil className="size-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                      {wardsFor === a.id && (
                        <tr className="border-t border-border bg-muted/20">
                          <td colSpan={8} className="px-3 py-3">
                            <WardsPanel areaId={a.id} canManage={canManage && a.stored} />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                  {llFiltered.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">
                        No local levels match.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function LocalLevelForm({
  id,
  value,
  isNew,
  saving,
  onSave,
  onCancel,
}: {
  id: string | null;
  value: LocalLevelFormValues;
  isNew: boolean;
  saving: boolean;
  onSave: (v: LocalLevelFormValues) => void;
  onCancel: () => void;
}) {
  const [v, setV] = React.useState(value);
  const [aliasText, setAliasText] = React.useState(value.aliases.join(" | "));
  React.useEffect(() => {
    setV(value);
    setAliasText(value.aliases.join(" | "));
  }, [value]);
  const set = (p: Partial<LocalLevelFormValues>) => setV((x) => ({ ...x, ...p }));
  return (
    <form
      className="space-y-3 rounded-xl border border-primary/40 bg-card p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const next = {
          ...v,
          aliases: aliasText
            .split("|")
            .map((s) => s.trim())
            .filter(Boolean),
        };
        if (id && value.isActive && !next.isActive) {
          const d = await locationDependentsFn({ data: { areaId: id } }).catch(() => null);
          const ok = await confirmAction({
            title: `Deactivate ${value.name}?`,
            description: `${d ? `Used by ${d.savedAddresses} saved addresses, ${d.orders} orders, ${d.zoneRules} delivery-zone rules and ${d.localities} toles. ` : ""}It disappears from address forms. Saved addresses keep their text and are asked to choose again; past orders never change.`,
            confirmLabel: "Deactivate",
            variant: "destructive",
          });
          if (!ok) return;
        }
        onSave(next);
      }}
    >
      <h3 className="font-semibold">{isNew ? "Add local level" : `Edit ${value.name}`}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name (English) *">
          <input
            value={v.name}
            onChange={(e) => set({ name: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field label="Name (Nepali)">
          <input
            value={v.nameNe ?? ""}
            onChange={(e) => set({ nameNe: e.target.value || null })}
            className={inputCls}
          />
        </Field>
        <Field label="Type">
          <select
            value={v.type}
            onChange={(e) => set({ type: e.target.value as LocalLevelFormValues["type"] })}
            className={inputCls}
          >
            {LL_TYPES.map((t) => (
              <option key={t} value={t}>
                {LOCAL_LEVEL_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Official code (5 digits)">
          <input
            value={v.code ?? ""}
            inputMode="numeric"
            onChange={(e) => set({ code: e.target.value.replace(/\D/g, "").slice(0, 5) || null })}
            className={inputCls}
          />
        </Field>
        <Field label="Number of wards">
          <input
            value={v.wardCount ?? ""}
            inputMode="numeric"
            onChange={(e) => {
              const n = Number(e.target.value.replace(/\D/g, ""));
              set({ wardCount: n >= 1 && n <= 99 ? n : null });
            }}
            className={inputCls}
          />
        </Field>
        <Field label="Verification">
          <select
            value={v.verification}
            onChange={(e) => set({ verification: e.target.value as "verified" | "unverified" })}
            className={inputCls}
          >
            <option value="verified">Verified</option>
            <option value="unverified">Unverified</option>
          </select>
        </Field>
        <Field label="Other spellings / old names (separate with |)" className="sm:col-span-2">
          <input
            value={aliasText}
            onChange={(e) => setAliasText(e.target.value)}
            className={inputCls}
          />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={v.isActive}
          onChange={(e) => set({ isActive: e.target.checked })}
          className="size-4 accent-primary"
        />
        Active (shown in address forms)
      </label>
      <p className="text-xs text-muted-foreground">
        Renaming keeps the old name as a search alias. Lowering the ward count deactivates the
        higher wards (they are not deleted).
      </p>
      <FormButtons saving={saving} onCancel={onCancel} />
    </form>
  );
}

function WardsPanel({ areaId, canManage }: { areaId: string; canManage: boolean }) {
  const invalidate = useInvalidateLocations();
  const { data: wards = [], isLoading } = useQuery({
    queryKey: ["admin", "locations", "wards", areaId],
    queryFn: () => listWardsFn({ data: { areaId } }),
  });
  const toggle = useMutation({
    mutationFn: (v: { number: number; isActive: boolean }) =>
      setWardActiveFn({ data: { areaId, ...v } }),
    onSuccess: invalidate,
    onError: (e) => toast.error(errText(e)),
  });
  if (isLoading) return <Loader2 className="size-4 animate-spin" />;
  if (wards.length === 0)
    return (
      <p className="text-xs text-muted-foreground">
        No ward count recorded — customers type their ward number. Set the number of wards to list
        them.
      </p>
    );
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {wards.map((w) => (
          <button
            key={w.number}
            type="button"
            disabled={!canManage || toggle.isPending}
            onClick={() => toggle.mutate({ number: w.number, isActive: !w.isActive })}
            title={`${w.source} · ${w.verification}`}
            className={cn(
              "min-w-9 rounded-md border px-2 py-1 text-xs font-semibold tabular-nums",
              w.isActive
                ? "border-border bg-card"
                : "border-dashed text-muted-foreground line-through",
              canManage && "hover:border-primary",
            )}
          >
            {w.number}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {canManage ? "Click a ward to hide / show it in address forms. " : ""}
        Source: {wards[0]?.source} · {wards[0]?.verification}
      </p>
    </div>
  );
}

// ─── Localities ───────────────────────────────────────────────────────────────

function emptyLocality(districtId: string, areaId: string | null): LocalityFormValues {
  return {
    name: "",
    nameNe: null,
    aliases: [],
    type: "tole",
    districtId,
    areaId,
    wardNumber: null,
    lat: null,
    lng: null,
    verification: "verified",
    isActive: true,
  };
}

function LocalitiesTab({
  data,
  canManage,
  initialScope,
}: {
  data: OverviewData;
  canManage: boolean;
  initialScope: { districtId: string | null; areaId: string | null };
}) {
  const invalidate = useInvalidateLocations();
  const [districtId, setDistrictId] = React.useState<string | null>(
    initialScope.districtId ?? "kathmandu",
  );
  const [areaId, setAreaId] = React.useState<string | null>(initialScope.areaId);
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState<"all" | "active" | "inactive" | "unverified">("all");
  const [page, setPage] = React.useState(0);
  const [editing, setEditing] = React.useState<{ id: string | null; v: LocalityFormValues } | null>(
    null,
  );
  const [merging, setMerging] = React.useState<{
    id: string;
    name: string;
    districtId: string;
  } | null>(null);
  React.useEffect(() => setPage(0), [districtId, areaId, q, status]);
  const { data: lls = [] } = useQuery({
    queryKey: ["admin", "locations", "ll", districtId],
    queryFn: () => listLocalLevels({ data: { districtId: districtId! } }),
    enabled: !!districtId,
  });
  const {
    data: list,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin", "locations", "localities", districtId, areaId, q, status, page],
    queryFn: () =>
      listLocalitiesAdmin({ data: { districtId, areaId, q: q || null, status, page } }),
  });
  const save = useMutation({
    mutationFn: (e: { id: string | null; v: LocalityFormValues }) =>
      saveLocalityFn({ data: { id: e.id, locality: e.v } }),
    onSuccess: () => {
      toast.success("Saved.");
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast.error(errText(e)),
  });
  const llName = (id: string | null) => lls.find((a) => a.id === id)?.name ?? "—";
  const total = list?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 50));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-card p-3">
        <Field label="District" className="w-44">
          <select
            value={districtId ?? ""}
            onChange={(e) => {
              setDistrictId(e.target.value || null);
              setAreaId(null);
            }}
            className={inputCls}
          >
            <option value="">All districts</option>
            {data.districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Municipality" className="w-56">
          <select
            value={areaId ?? ""}
            disabled={!districtId}
            onChange={(e) => setAreaId(e.target.value || null)}
            className={inputCls}
          >
            <option value="">All</option>
            {lls.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Search" className="min-w-[160px] flex-1">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Name, Nepali name, alias…"
            className={inputCls}
          />
        </Field>
        <Field label="Status" className="w-36">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
            className={inputCls}
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="unverified">Unverified</option>
          </select>
        </Field>
        {canManage && districtId && (
          <button
            type="button"
            onClick={() => setEditing({ id: null, v: emptyLocality(districtId, areaId) })}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground"
          >
            <Plus className="size-4" /> Add tole / village
          </button>
        )}
      </div>

      {editing && (
        <LocalityForm
          data={data}
          value={editing.v}
          isNew={!editing.id}
          saving={save.isPending}
          onCancel={() => setEditing(null)}
          onSave={(v) => save.mutate({ id: editing.id, v })}
        />
      )}
      {merging && (
        <MergePanel
          from={merging}
          onDone={() => {
            setMerging(null);
            invalidate();
          }}
        />
      )}

      <div className="rounded-xl border border-border bg-card">
        {isError ? (
          <AdminErrorState onRetry={() => refetch()} />
        ) : isLoading || !list ? (
          <AdminTableSkeleton rows={8} cols={6} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Tole / village</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Municipality</th>
                    <th className="px-3 py-2">Ward</th>
                    <th className="px-3 py-2">Source</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((l) => (
                    <tr
                      key={l.id}
                      className={cn(
                        "border-t border-border",
                        !l.isActive && "text-muted-foreground",
                      )}
                    >
                      <td className="px-3 py-2">
                        <p className={cn("font-medium", !l.isActive && "line-through")}>{l.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {[l.nameNe, ...l.aliases.slice(0, 3)].filter(Boolean).join(" · ")}
                        </p>
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {LOCALITY_TYPE_LABEL[l.type as keyof typeof LOCALITY_TYPE_LABEL] ?? l.type}
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {districtId ? llName(l.areaId) : l.districtId}
                        {!l.areaId && <span className="text-amber-600"> (district only)</span>}
                      </td>
                      <td className="px-3 py-2 tabular-nums">{l.wardNumber ?? "—"}</td>
                      <td className="px-3 py-2 text-xs">
                        {l.source}
                        {!l.stored && <span className="text-muted-foreground"> · bundled</span>}
                        {l.lat !== null && l.lng !== null && (
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lng}#map=16/${l.lat}/${l.lng}`}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="ml-1 text-primary hover:underline"
                          >
                            map
                          </a>
                        )}
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {l.mergedIntoId ? "merged" : l.verification}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        {canManage && !l.mergedIntoId && (
                          <>
                            <button
                              type="button"
                              aria-label={`Edit ${l.name}`}
                              onClick={() =>
                                setEditing({
                                  id: l.id,
                                  v: {
                                    name: l.name,
                                    nameNe: l.nameNe,
                                    aliases: l.aliases,
                                    type: (LOC_TYPES.includes(l.type as LocalityFormValues["type"])
                                      ? l.type
                                      : "other") as LocalityFormValues["type"],
                                    districtId: l.districtId,
                                    areaId: l.areaId,
                                    wardNumber: l.wardNumber,
                                    lat: l.lat,
                                    lng: l.lng,
                                    verification:
                                      l.verification as LocalityFormValues["verification"],
                                    isActive: l.isActive,
                                  },
                                })
                              }
                              className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <Pencil className="size-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Merge ${l.name} into another record`}
                              title="Merge duplicate"
                              onClick={() =>
                                setMerging({ id: l.id, name: l.name, districtId: l.districtId })
                              }
                              className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <GitMerge className="size-4" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {list.rows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">
                        No toles / villages match.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pager page={page} pages={pages} total={total} onPage={setPage} />
          </>
        )}
      </div>
    </div>
  );
}

function Pager({
  page,
  pages,
  total,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (p: number) => void;
}) {
  return (
    <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs text-muted-foreground">
      <span>{total.toLocaleString()} records</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
          className="rounded border border-border px-2 py-1 disabled:opacity-40"
        >
          Previous
        </button>
        <span>
          Page {page + 1} of {pages}
        </span>
        <button
          type="button"
          disabled={page + 1 >= pages}
          onClick={() => onPage(page + 1)}
          className="rounded border border-border px-2 py-1 disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function LocalityForm({
  data,
  value,
  isNew,
  saving,
  onSave,
  onCancel,
  title,
}: {
  data: OverviewData;
  value: LocalityFormValues;
  isNew: boolean;
  saving: boolean;
  onSave: (v: LocalityFormValues) => void;
  onCancel: () => void;
  title?: string;
}) {
  const [v, setV] = React.useState(value);
  const [aliasText, setAliasText] = React.useState(value.aliases.join(" | "));
  React.useEffect(() => {
    setV(value);
    setAliasText(value.aliases.join(" | "));
  }, [value]);
  const set = (p: Partial<LocalityFormValues>) => setV((x) => ({ ...x, ...p }));
  const { data: lls = [] } = useQuery({
    queryKey: ["admin", "locations", "ll", v.districtId],
    queryFn: () => listLocalLevels({ data: { districtId: v.districtId } }),
  });
  const area = lls.find((a) => a.id === v.areaId);
  return (
    <form
      className="space-y-3 rounded-xl border border-primary/40 bg-card p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const next = {
          ...v,
          aliases: aliasText
            .split("|")
            .map((s) => s.trim())
            .filter(Boolean),
        };
        if (!isNew && value.isActive && !next.isActive) {
          const ok = await confirmAction({
            title: `Deactivate ${value.name}?`,
            description:
              "It is hidden from address search. Saved addresses keep the name as text; past orders never change.",
            confirmLabel: "Deactivate",
            variant: "destructive",
          });
          if (!ok) return;
        }
        onSave(next);
      }}
    >
      <h3 className="font-semibold">
        {title ?? (isNew ? "Add tole / village" : `Edit ${value.name}`)}
      </h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Name (English) *">
          <input
            value={v.name}
            onChange={(e) => set({ name: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field label="Name (Nepali)">
          <input
            value={v.nameNe ?? ""}
            onChange={(e) => set({ nameNe: e.target.value || null })}
            className={inputCls}
          />
        </Field>
        <Field label="Type">
          <select
            value={v.type}
            onChange={(e) => set({ type: e.target.value as LocalityFormValues["type"] })}
            className={inputCls}
          >
            {LOC_TYPES.map((t) => (
              <option key={t} value={t}>
                {LOCALITY_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="District *">
          <select
            value={v.districtId}
            onChange={(e) => set({ districtId: e.target.value, areaId: null, wardNumber: null })}
            className={inputCls}
          >
            {data.districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Municipality">
          <select
            value={v.areaId ?? ""}
            onChange={(e) => set({ areaId: e.target.value || null, wardNumber: null })}
            className={inputCls}
          >
            <option value="">— district only —</option>
            {lls
              .filter((a) => a.isActive)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Ward">
          <select
            value={v.wardNumber ?? ""}
            disabled={!area?.wardCount}
            onChange={(e) => set({ wardNumber: e.target.value ? Number(e.target.value) : null })}
            className={inputCls}
          >
            <option value="">—</option>
            {Array.from({ length: area?.wardCount ?? 0 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                Ward {n}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Other spellings (separate with |)" className="sm:col-span-2">
          <input
            value={aliasText}
            onChange={(e) => setAliasText(e.target.value)}
            className={inputCls}
          />
        </Field>
        <Field label="Verification">
          <select
            value={v.verification}
            onChange={(e) =>
              set({ verification: e.target.value as LocalityFormValues["verification"] })
            }
            className={inputCls}
          >
            <option value="verified">Verified by staff</option>
            <option value="source">As published by the source</option>
            <option value="unverified">Unverified</option>
          </select>
        </Field>
        <Field label="Latitude">
          <input
            value={v.lat ?? ""}
            inputMode="decimal"
            onChange={(e) => set({ lat: e.target.value === "" ? null : Number(e.target.value) })}
            className={inputCls}
          />
        </Field>
        <Field label="Longitude">
          <input
            value={v.lng ?? ""}
            inputMode="decimal"
            onChange={(e) => set({ lng: e.target.value === "" ? null : Number(e.target.value) })}
            className={inputCls}
          />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input
            type="checkbox"
            checked={v.isActive}
            onChange={(e) => set({ isActive: e.target.checked })}
            className="size-4 accent-primary"
          />
          Active
        </label>
      </div>
      <FormButtons saving={saving} onCancel={onCancel} />
    </form>
  );
}

function MergePanel({
  from,
  onDone,
}: {
  from: { id: string; name: string; districtId: string };
  onDone: () => void;
}) {
  const [q, setQ] = React.useState(from.name);
  const { data: hits = [], isFetching } = useQuery({
    queryKey: ["admin", "locations", "merge-search", from.districtId, q],
    queryFn: () => searchLocalitiesAdmin({ data: { q, districtId: from.districtId } }),
    enabled: q.trim().length >= 2,
  });
  const merge = useMutation({
    mutationFn: (intoId: string) => mergeLocalitiesFn({ data: { fromId: from.id, intoId } }),
    onSuccess: () => {
      toast.success("Merged. The old name now finds the kept record.");
      onDone();
    },
    onError: (e) => toast.error(errText(e)),
  });
  return (
    <div className="space-y-3 rounded-xl border border-primary/40 bg-card p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Merge “{from.name}” into…</h3>
        <button
          type="button"
          onClick={onDone}
          aria-label="Close"
          className="rounded p-1 hover:bg-muted"
        >
          <X className="size-4" />
        </button>
      </div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className={inputCls}
        placeholder="Search the record to keep"
      />
      {isFetching && <Loader2 className="size-4 animate-spin" />}
      <ul className="divide-y divide-border rounded-lg border border-border">
        {hits
          .filter((h) => h.id !== from.id)
          .map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span>
                <b>{h.name}</b>{" "}
                <span className="text-xs text-muted-foreground">{h.parentLabel}</span>
              </span>
              <button
                type="button"
                disabled={merge.isPending}
                onClick={async () => {
                  const ok = await confirmAction({
                    title: `Merge “${from.name}” into “${h.name}”?`,
                    description:
                      "The duplicate is deactivated, its names become aliases of the kept record, and saved addresses / zone rules move to it.",
                    confirmLabel: "Merge",
                  });
                  if (ok) merge.mutate(h.id);
                }}
                className="rounded-lg border border-primary px-2.5 py-1 text-xs font-semibold text-primary"
              >
                Keep this one
              </button>
            </li>
          ))}
        {hits.length === 0 && !isFetching && (
          <li className="px-3 py-2 text-sm text-muted-foreground">
            No other record found in this district.
          </li>
        )}
      </ul>
    </div>
  );
}

// ─── Customer suggestions ────────────────────────────────────────────────────

function SuggestionsTab({ data, canManage }: { data: OverviewData; canManage: boolean }) {
  const invalidate = useInvalidateLocations();
  const [status, setStatus] = React.useState<"pending" | "approved" | "rejected" | "merged">(
    "pending",
  );
  const [page, setPage] = React.useState(0);
  const [approving, setApproving] = React.useState<{ id: string; v: LocalityFormValues } | null>(
    null,
  );
  const [mergingInto, setMergingInto] = React.useState<{
    id: string;
    name: string;
    districtId: string;
  } | null>(null);
  const {
    data: list,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin", "locations", "suggestions", status, page],
    queryFn: () => listLocationSuggestions({ data: { status, page } }),
  });
  const review = useMutation({
    mutationFn: (v: Parameters<typeof reviewLocationSuggestion>[0]["data"]) =>
      reviewLocationSuggestion({ data: v }),
    onSuccess: () => {
      toast.success("Done.");
      setApproving(null);
      setMergingInto(null);
      invalidate();
    },
    onError: (e) => toast.error(errText(e)),
  });
  const dName = (id: string) => data.districts.find((d) => d.id === id)?.name ?? id;
  if (!data.overview.schemaReady)
    return (
      <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Customer suggestions are collected after the address database upgrade (migration 0013).
      </p>
    );
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Toles / villages customers typed because they were not listed. They are not used as
        reference data until you approve or merge them.
      </p>
      <div className="flex gap-2">
        {(["pending", "approved", "merged", "rejected"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setStatus(s);
              setPage(0);
            }}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold capitalize",
              status === s ? "border-primary bg-primary/10 text-primary" : "border-border",
            )}
          >
            {s}
          </button>
        ))}
      </div>
      {approving && (
        <LocalityForm
          data={data}
          title="Approve as a new tole / village"
          value={approving.v}
          isNew
          saving={review.isPending}
          onCancel={() => setApproving(null)}
          onSave={(v) =>
            review.mutate({ id: approving.id, decision: { action: "approve", locality: v } })
          }
        />
      )}
      {mergingInto && (
        <SuggestionMerge
          s={mergingInto}
          onCancel={() => setMergingInto(null)}
          onPick={(intoLocalityId) =>
            review.mutate({ id: mergingInto.id, decision: { action: "merge", intoLocalityId } })
          }
        />
      )}
      <div className="rounded-xl border border-border bg-card">
        {isError ? (
          <AdminErrorState onRetry={() => refetch()} />
        ) : isLoading || !list ? (
          <AdminTableSkeleton rows={5} cols={4} />
        ) : list.rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-8 text-sm text-muted-foreground">
            <Inbox className="size-6" /> Nothing here.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Typed name</th>
                    <th className="px-3 py-2">District</th>
                    <th className="px-3 py-2">Ward</th>
                    <th className="px-3 py-2">Times used</th>
                    <th className="px-3 py-2">Last used</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((s) => (
                    <tr key={s.id} className="border-t border-border">
                      <td className="px-3 py-2 font-medium">{s.name}</td>
                      <td className="px-3 py-2">{dName(s.districtId)}</td>
                      <td className="px-3 py-2">{s.wardNumber ?? "—"}</td>
                      <td className="px-3 py-2 tabular-nums">{s.timesSeen}</td>
                      <td className="px-3 py-2 text-xs">
                        {new Date(s.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        {canManage && s.status === "pending" && (
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setApproving({
                                  id: s.id,
                                  v: {
                                    ...emptyLocality(s.districtId, s.areaId),
                                    name: s.name,
                                    wardNumber: s.wardNumber,
                                  },
                                })
                              }
                              className="rounded-lg border border-emerald-600 px-2 py-1 text-xs font-semibold text-emerald-700"
                            >
                              Approve…
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setMergingInto({ id: s.id, name: s.name, districtId: s.districtId })
                              }
                              className="rounded-lg border border-border px-2 py-1 text-xs font-semibold"
                            >
                              Merge…
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await confirmAction({
                                  title: `Reject “${s.name}”?`,
                                  description:
                                    "It will not be added. Orders that used it keep their address.",
                                  confirmLabel: "Reject",
                                  variant: "destructive",
                                });
                                if (ok) review.mutate({ id: s.id, decision: { action: "reject" } });
                              }}
                              className="rounded-lg border border-border px-2 py-1 text-xs font-semibold text-destructive"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager
              page={page}
              pages={Math.max(1, Math.ceil(list.total / 50))}
              total={list.total}
              onPage={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}

function SuggestionMerge({
  s,
  onPick,
  onCancel,
}: {
  s: { id: string; name: string; districtId: string };
  onPick: (localityId: string) => void;
  onCancel: () => void;
}) {
  const [q, setQ] = React.useState(s.name);
  const { data: hits = [], isFetching } = useQuery({
    queryKey: ["admin", "locations", "merge-search", s.districtId, q],
    queryFn: () => searchLocalitiesAdmin({ data: { q, districtId: s.districtId } }),
    enabled: q.trim().length >= 2,
  });
  return (
    <div className="space-y-2 rounded-xl border border-primary/40 bg-card p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Add “{s.name}” as a spelling of…</h3>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close"
          className="rounded p-1 hover:bg-muted"
        >
          <X className="size-4" />
        </button>
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} className={inputCls} />
      {isFetching && <Loader2 className="size-4 animate-spin" />}
      <ul className="divide-y divide-border rounded-lg border border-border">
        {hits.map((h) => (
          <li key={h.id} className="flex items-center justify-between px-3 py-2 text-sm">
            <span>
              <b>{h.name}</b> <span className="text-xs text-muted-foreground">{h.parentLabel}</span>
            </span>
            <button
              type="button"
              onClick={() => onPick(h.id)}
              className="rounded-lg border border-primary px-2.5 py-1 text-xs font-semibold text-primary"
            >
              Choose
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── Import / export ─────────────────────────────────────────────────────────

type Preview = Awaited<ReturnType<typeof previewLocationImportFn>>;

function download(fileName: string, mime: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function errorReportCsv(errors: { row: number; field: string; message: string }[]) {
  return toCsv(["row", "field", "message"], errors);
}

function ImportTab({ data, canManage }: { data: OverviewData; canManage: boolean }) {
  const invalidate = useInvalidateLocations();
  const [level, setLevel] = React.useState<"local_levels" | "localities">("localities");
  const [file, setFile] = React.useState<{
    name: string;
    text: string;
    format: "csv" | "json";
  } | null>(null);
  const [preview, setPreview] = React.useState<Preview | null>(null);
  const [meta, setMeta] = React.useState({
    sourceName: "",
    sourceUrl: "",
    license: "",
    datasetVersion: "",
  });
  const [result, setResult] = React.useState<Awaited<
    ReturnType<typeof applyLocationImportFn>
  > | null>(null);
  const [exportDistrict, setExportDistrict] = React.useState<string>("");
  const doPreview = useMutation({
    mutationFn: () =>
      previewLocationImportFn({ data: { level, format: file!.format, text: file!.text } }),
    onSuccess: (p) => {
      setPreview(p);
      setResult(null);
    },
    onError: (e) => toast.error(errText(e)),
  });
  const apply = useMutation({
    mutationFn: () =>
      applyLocationImportFn({
        data: {
          level,
          format: file!.format,
          text: file!.text,
          confirmed: true,
          meta: {
            fileName: file!.name,
            sourceName: meta.sourceName,
            sourceUrl: meta.sourceUrl.trim() || null,
            license: meta.license.trim() || null,
            datasetVersion: meta.datasetVersion.trim() || null,
          },
        },
      }),
    onSuccess: (r) => {
      setResult(r);
      setPreview(null);
      invalidate();
      toast.success(`Imported: ${r.created} new, ${r.updated} updated.`);
    },
    onError: (e) => toast.error(errText(e)),
  });
  const exp = useMutation({
    mutationFn: (v: { level: "local_levels" | "localities"; format: "csv" | "json" }) =>
      exportLocationsFn({ data: { ...v, districtId: exportDistrict || null } }),
    onSuccess: (r) => download(r.fileName, r.mime, r.body),
    onError: (e) => toast.error(errText(e)),
  });

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
      <div className="space-y-3 rounded-xl border border-border bg-card p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <FileUp className="size-4 text-primary" /> Import CSV / JSON
        </h2>
        {!canManage && (
          <p className="text-sm text-muted-foreground">
            {data.overview.schemaReady
              ? "You need the “Manage shipping” permission to import."
              : "Imports need the address database upgrade (migration 0013)."}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Field label="What is in the file?" className="w-56">
            <select
              value={level}
              onChange={(e) => {
                setLevel(e.target.value as typeof level);
                setPreview(null);
              }}
              className={inputCls}
            >
              <option value="localities">Toles / villages</option>
              <option value="local_levels">Municipalities (local levels)</option>
            </select>
          </Field>
          <Field label="File (.csv or .json, max 12 MB)" className="min-w-[220px] flex-1">
            <input
              type="file"
              accept=".csv,.json,text/csv,application/json"
              disabled={!canManage}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                setPreview(null);
                setResult(null);
                if (!f) return setFile(null);
                if (f.size > 12_000_000) {
                  toast.error("The file is too large (max 12 MB).");
                  return setFile(null);
                }
                const format = /\.json$/i.test(f.name) ? "json" : "csv";
                setFile({ name: f.name, text: await f.text(), format });
              }}
              className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm file:font-semibold"
            />
          </Field>
        </div>
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer font-semibold">Columns</summary>
          {level === "localities" ? (
            <p className="mt-1">
              name*, name_ne, aliases (a|b), type (tole, village, neighbourhood, hamlet, …),
              district_id or district_code, local_level_code or area_id, ward_number, lat, lng,
              source, source_ref, verification (verified / source / unverified). Re-importing the
              same source + source_ref updates instead of duplicating.
            </p>
          ) : (
            <p className="mt-1">
              code* (5-digit official code), district_code or district_id, name*, name_ne, type
              (metropolitan / sub_metropolitan / municipality / rural_municipality), ward_count,
              aliases, source, verification, ward_source, ward_verification. Matched by code.
            </p>
          )}
          <p className="mt-1">
            Nothing is deleted: records missing from the file are left as they are.
          </p>
        </details>
        <button
          type="button"
          disabled={!canManage || !file || doPreview.isPending}
          onClick={() => doPreview.mutate()}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {doPreview.isPending && <Loader2 className="size-4 animate-spin" />} Check file (preview)
        </button>

        {preview && (
          <div className="space-y-3 rounded-lg border border-border p-3">
            <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
              <Mini label="Rows" v={preview.totalRows} />
              <Mini label="New" v={preview.create} tone="ok" />
              <Mini label="Updated" v={preview.update} tone="ok" />
              <Mini label="Unchanged" v={preview.unchanged} />
              <Mini
                label="Errors"
                v={preview.errorCount}
                tone={preview.errorCount ? "bad" : undefined}
              />
            </div>
            {preview.duplicates > 0 && (
              <p className="text-xs text-amber-700">
                {preview.duplicates} duplicate rows in the file will be skipped.
              </p>
            )}
            {preview.errorCount > 0 && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <p className="text-sm font-semibold text-destructive">
                    Rows that will be skipped
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      download("import-errors.csv", "text/csv", errorReportCsv(preview.errors))
                    }
                    className="flex items-center gap-1 text-xs font-semibold text-primary"
                  >
                    <Download className="size-3.5" /> Error report
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto rounded border border-border text-xs">
                  {preview.errors.slice(0, 200).map((e, i) => (
                    <p key={i} className="border-b border-border px-2 py-1 last:border-0">
                      Row {e.row} · <b>{e.field}</b>: {e.message}
                    </p>
                  ))}
                </div>
              </div>
            )}
            {preview.create > 0 && (
              <details className="text-xs">
                <summary className="cursor-pointer font-semibold">Sample of new records</summary>
                <pre className="mt-1 max-h-48 overflow-auto rounded bg-muted p-2">
                  {preview.sampleCreateJson}
                </pre>
              </details>
            )}
            {preview.update > 0 && (
              <details className="text-xs">
                <summary className="cursor-pointer font-semibold">
                  Sample of updates (before → after)
                </summary>
                <pre className="mt-1 max-h-48 overflow-auto rounded bg-muted p-2">
                  {preview.sampleUpdateJson}
                </pre>
              </details>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Source name *">
                <input
                  value={meta.sourceName}
                  onChange={(e) => setMeta({ ...meta, sourceName: e.target.value })}
                  placeholder="e.g. Ward office list, Lalitpur Metropolitan City"
                  className={inputCls}
                />
              </Field>
              <Field label="Source URL">
                <input
                  value={meta.sourceUrl}
                  onChange={(e) => setMeta({ ...meta, sourceUrl: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Licence / permission">
                <input
                  value={meta.license}
                  onChange={(e) => setMeta({ ...meta, license: e.target.value })}
                  placeholder="e.g. ODbL 1.0, public domain, own survey"
                  className={inputCls}
                />
              </Field>
              <Field label="Dataset version / date">
                <input
                  value={meta.datasetVersion}
                  onChange={(e) => setMeta({ ...meta, datasetVersion: e.target.value })}
                  className={inputCls}
                />
              </Field>
            </div>
            <button
              type="button"
              disabled={
                apply.isPending ||
                preview.create + preview.update === 0 ||
                meta.sourceName.trim().length < 2
              }
              onClick={async () => {
                const ok = await confirmAction({
                  title: `Apply this import?`,
                  description: `${preview.create} new and ${preview.update} updated records will be written in one transaction. ${preview.errorCount} invalid rows are skipped. Nothing is deleted.`,
                  confirmLabel: "Apply import",
                });
                if (ok) apply.mutate();
              }}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {apply.isPending && <Loader2 className="size-4 animate-spin" />} Apply import
            </button>
          </div>
        )}
        {result && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm">
            <CheckCircle2 className="mt-0.5 size-4 text-emerald-600" />
            <p>
              Import applied: <b>{result.created}</b> new, <b>{result.updated}</b> updated,{" "}
              {result.unchanged} unchanged, {result.errors} skipped (see Import history).
            </p>
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-xl border border-border bg-card p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Download className="size-4 text-primary" /> Export
        </h2>
        <Field label="District">
          <select
            value={exportDistrict}
            onChange={(e) => setExportDistrict(e.target.value)}
            className={inputCls}
          >
            <option value="">All Nepal</option>
            {data.districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        {(
          [
            ["local_levels", "Municipalities"],
            ["localities", "Toles / villages"],
          ] as const
        ).map(([lv, label]) => (
          <div key={lv} className="flex items-center justify-between gap-2 text-sm">
            <span>{label}</span>
            <div className="flex gap-1.5">
              {(["csv", "json"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  disabled={exp.isPending}
                  onClick={() => exp.mutate({ level: lv, format: fmt })}
                  className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold uppercase hover:border-primary"
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Exports use the same columns as imports, so a file can be edited and imported back.
        </p>
      </div>
    </div>
  );
}

function Mini({ label, v, tone }: { label: string; v: number; tone?: "ok" | "bad" | undefined }) {
  return (
    <div className="rounded-lg bg-muted/50 px-2 py-1.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p
        className={cn(
          "font-bold tabular-nums",
          tone === "ok" && "text-emerald-700 dark:text-emerald-400",
          tone === "bad" && "text-destructive",
        )}
      >
        {v.toLocaleString()}
      </p>
    </div>
  );
}

// ─── History ──────────────────────────────────────────────────────────────────

function HistoryTab() {
  const {
    data = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin", "locations", "imports"],
    queryFn: () => listLocationImports(),
  });
  const errs = useMutation({
    mutationFn: (id: string) => getLocationImportErrors({ data: { id } }),
    onSuccess: (e) => download("import-errors.csv", "text/csv", errorReportCsv(e)),
    onError: (e) => toast.error(errText(e)),
  });
  if (isError) return <AdminErrorState onRetry={() => refetch()} />;
  if (isLoading) return <AdminTableSkeleton rows={5} cols={6} />;
  if (data.length === 0)
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-8 text-sm text-muted-foreground">
        <History className="size-6" /> No imports yet.
      </div>
    );
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full min-w-[820px] text-sm">
        <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2">When</th>
            <th className="px-3 py-2">What</th>
            <th className="px-3 py-2">Source</th>
            <th className="px-3 py-2">New</th>
            <th className="px-3 py-2">Updated</th>
            <th className="px-3 py-2">Unchanged</th>
            <th className="px-3 py-2">Errors</th>
            <th className="px-3 py-2">By</th>
          </tr>
        </thead>
        <tbody>
          {data.map((b) => (
            <tr key={b.id} className="border-t border-border">
              <td className="px-3 py-2 text-xs">{new Date(b.createdAt).toLocaleString()}</td>
              <td className="px-3 py-2 text-xs">
                {b.level.replace("_", " ")} · {b.format.toUpperCase()}
                {b.fileName && <span className="block text-muted-foreground">{b.fileName}</span>}
              </td>
              <td className="px-3 py-2 text-xs">
                {b.sourceUrl ? (
                  <a
                    href={b.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-primary hover:underline"
                  >
                    {b.sourceName}
                  </a>
                ) : (
                  b.sourceName
                )}
                <span className="block text-muted-foreground">
                  {[b.license, b.datasetVersion].filter(Boolean).join(" · ")}
                </span>
              </td>
              <td className="px-3 py-2 tabular-nums">{b.createdCount}</td>
              <td className="px-3 py-2 tabular-nums">{b.updatedCount}</td>
              <td className="px-3 py-2 tabular-nums">{b.unchangedCount}</td>
              <td className="px-3 py-2">
                {b.errorCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => errs.mutate(b.id)}
                    className="font-semibold text-destructive hover:underline"
                  >
                    {b.errorCount} (download)
                  </button>
                ) : (
                  0
                )}
              </td>
              <td className="px-3 py-2 text-xs text-muted-foreground">{b.adminId ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Small helpers ───────────────────────────────────────────────────────────

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cn("flex flex-col gap-1 text-xs font-semibold text-muted-foreground", className)}
    >
      {label}
      {children}
    </label>
  );
}

function FormButtons({ saving, onCancel }: { saving: boolean; onCancel: () => void }) {
  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg border border-border px-4 py-2 text-sm"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={saving}
        className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {saving && <Loader2 className="size-4 animate-spin" />} Save
      </button>
    </div>
  );
}
