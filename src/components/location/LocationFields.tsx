/**
 * LOCATION FIELDS — Battery Mandu
 * Nepal address picker: Province → District → Municipality / Rural
 * Municipality → Ward → Tole / village / neighbourhood, all searchable
 * (English, Nepali and alternate spellings). Choosing a parent only offers its
 * children and clears choices that no longer fit. Toles are looked up on the
 * server as you type (never the whole list); when a place is not listed the
 * customer can type it. Data: Admin → Address Data.
 */

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { getLocationTree, type LocationTree } from "@/lib/delivery-fn";
import { searchAddressPlaces, type AddressSearchHit } from "@/lib/location-fn";
import {
  LOCAL_LEVEL_TYPE_LABEL,
  LOCALITY_TYPE_LABEL,
  type LocalityType,
} from "@/lib/location-search";
import { SearchSelect, type SearchOption } from "@/components/location/SearchSelect";

export function useLocationTree() {
  return useQuery({
    queryKey: ["location-tree"],
    queryFn: () => getLocationTree(),
    staleTime: 10 * 60_000,
  });
}

export type LocationValue = {
  provinceId: string;
  districtId: string;
  areaId: string | null;
  /** Free text when the district has no listed municipalities */
  areaName: string;
  /** Ward of the municipality */
  wardNumber?: number | null;
  /** Listed tole / village (null = typed by the customer, see localityName) */
  localityId?: string | null;
  /** Name of the chosen tole, or what the customer typed */
  localityName?: string;
  /** Ward of the listed tole when the dataset knows it */
  localityWard?: number | null;
};

export const EMPTY_LOCATION: LocationValue = {
  provinceId: "",
  districtId: "",
  areaId: null,
  areaName: "",
  wardNumber: null,
  localityId: null,
  localityName: "",
};

type TreeArea = LocationTree["areas"][number];

/** Valid ward numbers for a municipality (null = not known). */
export function wardOptions(area: TreeArea | undefined): number[] | null {
  if (!area?.wardCount) return null;
  const off = new Set(area.inactiveWards ?? []);
  return Array.from({ length: area.wardCount }, (_, i) => i + 1).filter((n) => !off.has(n));
}

/** Names for a value (for labels / saving the header location). */
export function describeLocation(tree: LocationTree | undefined, v: LocationValue) {
  const province = tree?.provinces.find((p) => p.id === v.provinceId);
  const district = tree?.districts.find((d) => d.id === v.districtId);
  const area = v.areaId ? tree?.areas.find((a) => a.id === v.areaId) : undefined;
  return {
    province: province?.name ?? "",
    district: district?.name ?? "",
    area: area?.name ?? (v.areaName.trim() || null),
    ward: v.wardNumber ?? null,
    locality: v.localityName?.trim() || null,
  };
}

/** "Maitidevi, Ward 30, Kathmandu Metropolitan City, Kathmandu, Bagmati" */
export function formatLocation(tree: LocationTree | undefined, v: LocationValue): string {
  const n = describeLocation(tree, v);
  return [n.locality, n.ward ? `Ward ${n.ward}` : null, n.area, n.district, n.province]
    .filter(Boolean)
    .join(", ");
}

type Props = {
  value: LocationValue;
  onChange: (v: LocationValue) => void;
  disabled?: boolean;
  errors?: Partial<
    Record<"provinceId" | "districtId" | "area" | "ward" | "locality", string | undefined>
  >;
  /** Hide the municipality row (e.g. a quick district-only picker) */
  showArea?: boolean;
  /** Municipality optional (header picker) instead of required (checkout) */
  areaOptional?: boolean;
  /** Show Ward + Tole / village (checkout, address book) */
  showWardAndLocality?: boolean;
  /** "Find your tole / village" box that fills every level at once */
  showQuickSearch?: boolean;
  className?: string;
  /** id prefix (several pickers on one page) */
  idPrefix?: string;
};

export function LocationFields({
  value,
  onChange,
  disabled,
  errors = {},
  showArea = true,
  areaOptional = false,
  showWardAndLocality = false,
  showQuickSearch = false,
  className,
  idPrefix = "loc",
}: Props) {
  const { data: tree, isLoading, isError, refetch } = useLocationTree();

  const provinceOptions = React.useMemo<SearchOption[]>(
    () =>
      tree?.provinces.map((p) => ({
        value: p.id,
        label: p.name,
        hint: p.nameNe,
        keywords: [p.code, `province ${p.code?.replace(/\D/g, "")}`],
      })) ?? [],
    [tree],
  );
  const districtOptions = React.useMemo<SearchOption[]>(
    () =>
      tree?.districts
        .filter((d) => d.provinceId === value.provinceId)
        .map((d) => ({ value: d.id, label: d.name, hint: d.nameNe })) ?? [],
    [tree, value.provinceId],
  );
  const areas = React.useMemo(
    () => tree?.areas.filter((a) => a.districtId === value.districtId) ?? [],
    [tree, value.districtId],
  );
  const areaOptions = React.useMemo<SearchOption[]>(
    () =>
      areas.map((a) => ({
        value: a.id,
        label: a.name,
        hint: a.nameNe,
        badge: a.type === "area" ? null : (LOCAL_LEVEL_TYPE_LABEL[a.type] ?? null),
        keywords: a.aliases ?? [],
      })),
    [areas],
  );
  const area = areas.find((a) => a.id === value.areaId);
  const wards = wardOptions(area);

  // Parent changed → children that no longer fit are cleared (never kept silently)
  const set = (patch: Partial<LocationValue>) => onChange({ ...value, ...patch });
  const clearBelowProvince = {
    districtId: "",
    areaId: null,
    areaName: "",
    wardNumber: null,
    localityId: null,
    localityName: "",
  };
  const clearBelowDistrict = {
    areaId: null,
    areaName: "",
    wardNumber: null,
    localityId: null,
    localityName: "",
  };

  if (isError) {
    return (
      <div
        className={cn(
          "rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm",
          className,
        )}
      >
        Address lists could not be loaded.{" "}
        <button
          type="button"
          onClick={() => refetch()}
          className="font-semibold text-primary underline"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {showQuickSearch && (
        <QuickPlaceSearch
          id={`${idPrefix}-quick`}
          disabled={disabled || isLoading}
          onPick={(hit) =>
            onChange({
              provinceId: hit.provinceId,
              districtId: hit.districtId,
              areaId: hit.areaId,
              areaName: "",
              wardNumber: hit.wardNumber,
              localityId: hit.kind === "locality" ? hit.id : null,
              localityName: hit.kind === "locality" ? hit.name : "",
              localityWard: hit.kind === "locality" ? hit.wardNumber : null,
            })
          }
        />
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Labeled id={`${idPrefix}-province`} label="Province" required error={errors.provinceId}>
          <SearchSelect
            id={`${idPrefix}-province`}
            value={value.provinceId || null}
            options={provinceOptions}
            onChange={(v) => onChange({ ...value, provinceId: v ?? "", ...clearBelowProvince })}
            placeholder={isLoading ? "Loading…" : "Select province"}
            loading={isLoading}
            disabled={disabled || isLoading}
            error={!!errors.provinceId}
            aria-required
          />
        </Labeled>

        <Labeled id={`${idPrefix}-district`} label="District" required error={errors.districtId}>
          <SearchSelect
            id={`${idPrefix}-district`}
            value={value.districtId || null}
            options={districtOptions}
            onChange={(v) => onChange({ ...value, districtId: v ?? "", ...clearBelowDistrict })}
            placeholder={value.provinceId ? "Search district" : "Select a province first"}
            disabled={disabled || !value.provinceId}
            error={!!errors.districtId}
            aria-required
          />
        </Labeled>

        {showArea && value.districtId && (
          <Labeled
            id={`${idPrefix}-area`}
            label="Municipality / Rural Municipality"
            required={!areaOptional}
            error={errors.area}
            className="sm:col-span-2"
          >
            {areas.length > 0 ? (
              <SearchSelect
                id={`${idPrefix}-area`}
                value={value.areaId}
                options={areaOptions}
                onChange={(v) =>
                  set({
                    areaId: v,
                    areaName: "",
                    wardNumber: null,
                    localityId: null,
                    localityName: "",
                  })
                }
                placeholder="Search municipality / rural municipality"
                disabled={disabled}
                error={!!errors.area}
                aria-required={!areaOptional}
              />
            ) : (
              <input
                id={`${idPrefix}-area`}
                value={value.areaName.trimStart()}
                disabled={disabled}
                onChange={(e) => set({ areaId: null, areaName: e.target.value || " " })}
                placeholder="Type your municipality"
                maxLength={120}
                className={inputCls(!!errors.area)}
              />
            )}
          </Labeled>
        )}

        {showWardAndLocality && value.districtId && (
          <>
            <Labeled
              id={`${idPrefix}-ward`}
              label="Ward no."
              optional
              error={errors.ward}
              hint={area && !wards ? "Ward list not available for this municipality" : undefined}
            >
              {wards ? (
                <SearchSelect
                  id={`${idPrefix}-ward`}
                  value={value.wardNumber ? String(value.wardNumber) : null}
                  options={wards.map((n) => ({
                    value: String(n),
                    label: `Ward ${n}`,
                    keywords: [String(n)],
                  }))}
                  onChange={(v) => {
                    const ward = v ? Number(v) : null;
                    // A listed tole may sit in another ward — choose it again
                    set({
                      wardNumber: ward,
                      ...(value.localityId && value.localityWard && ward !== value.localityWard
                        ? { localityId: null, localityName: "", localityWard: null }
                        : {}),
                    });
                  }}
                  placeholder={`Ward 1–${area?.wardCount}`}
                  disabled={disabled || !value.areaId}
                  error={!!errors.ward}
                  max={99}
                />
              ) : (
                <input
                  id={`${idPrefix}-ward`}
                  inputMode="numeric"
                  value={value.wardNumber ?? ""}
                  disabled={disabled || !value.areaId}
                  onChange={(e) => {
                    const n = Number(e.target.value.replace(/\D/g, "").slice(0, 2));
                    set({ wardNumber: n >= 1 && n <= 99 ? n : null });
                  }}
                  placeholder={value.areaId ? "e.g. 4" : "Choose the municipality first"}
                  className={inputCls(!!errors.ward)}
                />
              )}
            </Labeled>
            <Labeled
              id={`${idPrefix}-locality`}
              label="Tole / Village / Area"
              optional
              error={errors.locality}
            >
              <LocalityPicker
                id={`${idPrefix}-locality`}
                value={value}
                onChange={set}
                disabled={disabled || !value.districtId}
                error={!!errors.locality}
              />
            </Labeled>
          </>
        )}
      </div>
    </div>
  );
}

function inputCls(error: boolean) {
  return cn(
    "h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground",
    "focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
    error ? "border-destructive" : "border-input",
  );
}

function useDebounced<T>(v: T, ms: number): T {
  const [d, setD] = React.useState(v);
  React.useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

const typeLabel = (t: string) =>
  LOCALITY_TYPE_LABEL[t as LocalityType] ?? LOCAL_LEVEL_TYPE_LABEL[t] ?? t;

/** Tole / village search inside the chosen district / municipality / ward, or typed text. */
function LocalityPicker({
  id,
  value,
  onChange,
  disabled,
  error,
}: {
  id: string;
  value: LocationValue;
  onChange: (patch: Partial<LocationValue>) => void;
  disabled?: boolean | undefined;
  error?: boolean | undefined;
}) {
  const [q, setQ] = React.useState("");
  const dq = useDebounced(q.trim(), 250);
  const scoped = !!value.areaId;
  const { data, isFetching, isError } = useQuery({
    queryKey: ["address-places", dq, value.districtId, value.areaId, value.wardNumber ?? null],
    queryFn: () =>
      searchAddressPlaces({
        data: {
          q: dq,
          districtId: value.districtId || null,
          areaId: value.areaId,
          wardNumber: value.wardNumber ?? null,
          limit: 30,
        },
      }),
    enabled: !!value.districtId && (dq.length >= 2 || (scoped && dq.length === 0)),
    staleTime: 5 * 60_000,
  });
  const hits = (data?.hits ?? []).filter((h) => h.kind === "locality");
  const options: SearchOption[] = hits.map((h) => ({
    value: h.id,
    label: h.nameNe && h.nameNe !== h.name ? `${h.name} (${h.nameNe})` : h.name,
    hint: h.parentLabel,
    badge: typeLabel(h.type),
  }));
  const typed = q.trim().replace(/\s+/g, " ");
  return (
    <SearchSelect
      id={id}
      value={
        value.localityId ?? (value.localityName?.trim() ? `custom:${value.localityName}` : null)
      }
      selectedLabel={value.localityName}
      options={options}
      onQueryChange={setQ}
      loading={isFetching}
      onChange={(v, o) => {
        if (!v) return onChange({ localityId: null, localityName: "" });
        const hit = hits.find((h) => h.id === v);
        if (!hit) return;
        onChange({
          localityId: hit.id,
          localityName: hit.name,
          localityWard: hit.wardNumber,
          // A tole pins down its municipality / ward when the shopper has not chosen them
          ...(hit.areaId && !value.areaId ? { areaId: hit.areaId } : {}),
          ...(hit.wardNumber && !value.wardNumber ? { wardNumber: hit.wardNumber } : {}),
        });
        void o;
      }}
      placeholder={
        scoped ? "Search or type your tole / village" : "Type to search toles / villages"
      }
      disabled={disabled}
      error={error}
      emptyText={
        isError
          ? "Search is unavailable — type your tole below."
          : dq.length < 2 && !scoped
            ? "Type at least 2 letters…"
            : "Not listed — use what you typed below."
      }
      footer={(query, close) =>
        query.trim().length >= 2 ? (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange({
                localityId: null,
                localityName: query.trim().replace(/\s+/g, " ").slice(0, 120),
              });
              close();
            }}
            className="flex w-full items-center gap-2 border-t border-border px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-accent"
          >
            <MapPin className="size-4" /> Use “{typed || query.trim()}” (not in the list)
          </button>
        ) : null
      }
    />
  );
}

/** Nationwide "find my place" box: picking a hit fills province → tole at once. */
function QuickPlaceSearch({
  id,
  onPick,
  disabled,
}: {
  id: string;
  onPick: (hit: AddressSearchHit) => void;
  disabled?: boolean | undefined;
}) {
  const [q, setQ] = React.useState("");
  const dq = useDebounced(q.trim(), 250);
  const { data, isFetching, isError } = useQuery({
    queryKey: ["address-places", "all", dq],
    queryFn: () => searchAddressPlaces({ data: { q: dq, limit: 25 } }),
    enabled: dq.length >= 2,
    staleTime: 5 * 60_000,
  });
  const hits = data?.hits ?? [];
  return (
    <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-3">
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground"
      >
        <Search className="size-4 text-primary" /> Find your tole, village or municipality
      </label>
      <SearchSelect
        id={id}
        value={null}
        options={hits.map((h) => ({
          value: `${h.kind}:${h.id}`,
          label: h.nameNe && h.nameNe !== h.name ? `${h.name} (${h.nameNe})` : h.name,
          hint: h.parentLabel,
          badge: typeLabel(h.type),
        }))}
        onQueryChange={setQ}
        loading={isFetching}
        onChange={(v) => {
          const hit = hits.find((h) => `${h.kind}:${h.id}` === v);
          if (hit) onPick(hit);
        }}
        placeholder="e.g. Maitidevi, Kirtipur, Damak…"
        disabled={disabled}
        emptyText={
          isError
            ? "Search is unavailable — choose from the lists below."
            : dq.length < 2
              ? "Type at least 2 letters…"
              : "No match — choose from the lists below and type your tole."
        }
      />
      <p className="mt-1.5 text-xs text-muted-foreground">
        Or choose step by step below. Places with the same name show their district so you can tell
        them apart.
      </p>
    </div>
  );
}

function Labeled({
  id,
  label,
  required,
  optional,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  optional?: boolean;
  error?: string | undefined;
  hint?: string | undefined;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
        {optional && (
          <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span>
        )}
      </label>
      {children}
      {hint && !error && <span className="text-xs text-muted-foreground">{hint}</span>}
      {error && (
        <span role="alert" className="text-xs font-medium text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
