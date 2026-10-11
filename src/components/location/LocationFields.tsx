/**
 * LOCATION FIELDS — Battery Mandu
 * Cascading Province → District → Municipality/Area dropdowns backed by the
 * admin-managed reference data (Admin → Address Data). Choosing a province
 * only offers its districts; choosing a district only offers its areas. When a
 * district has no listed areas, a free-text "City / Municipality" box appears.
 */

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { getLocationTree, type LocationTree } from "@/lib/delivery-fn";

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
  /** Free text when the district has no listed areas */
  areaName: string;
};

export const EMPTY_LOCATION: LocationValue = {
  provinceId: "",
  districtId: "",
  areaId: null,
  areaName: "",
};

/** Names for a value (for labels / saving the header location). */
export function describeLocation(tree: LocationTree | undefined, v: LocationValue) {
  const province = tree?.provinces.find((p) => p.id === v.provinceId);
  const district = tree?.districts.find((d) => d.id === v.districtId);
  const area = v.areaId ? tree?.areas.find((a) => a.id === v.areaId) : undefined;
  return {
    province: province?.name ?? "",
    district: district?.name ?? "",
    area: area?.name ?? (v.areaName.trim() || null),
  };
}

type Props = {
  value: LocationValue;
  onChange: (v: LocationValue) => void;
  disabled?: boolean;
  errors?: Partial<Record<"provinceId" | "districtId" | "area", string | undefined>>;
  /** Hide the area row (e.g. a quick district-only picker) */
  showArea?: boolean;
  /** Show area as optional (header picker) instead of required (checkout) */
  areaOptional?: boolean;
  className?: string;
  selectClassName?: string;
};

export function LocationFields({
  value,
  onChange,
  disabled,
  errors = {},
  showArea = true,
  areaOptional = false,
  className,
  selectClassName,
}: Props) {
  const { data: tree, isLoading } = useLocationTree();
  const districts = React.useMemo(
    () => tree?.districts.filter((d) => d.provinceId === value.provinceId) ?? [],
    [tree, value.provinceId],
  );
  const areas = React.useMemo(
    () => tree?.areas.filter((a) => a.districtId === value.districtId) ?? [],
    [tree, value.districtId],
  );
  const cls = cn(
    "h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground",
    "focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
    selectClassName,
  );

  return (
    <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", className)}>
      <Labeled label="Province" required error={errors.provinceId}>
        <select
          value={value.provinceId}
          disabled={disabled || isLoading}
          onChange={(e) =>
            onChange({ provinceId: e.target.value, districtId: "", areaId: null, areaName: "" })
          }
          className={cn(cls, errors.provinceId ? "border-destructive" : "border-input")}
        >
          <option value="">{isLoading ? "Loading…" : "Select province"}</option>
          {tree?.provinces.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Labeled>

      <Labeled label="District" required error={errors.districtId}>
        <select
          value={value.districtId}
          disabled={disabled || !value.provinceId}
          onChange={(e) =>
            onChange({ ...value, districtId: e.target.value, areaId: null, areaName: "" })
          }
          className={cn(cls, errors.districtId ? "border-destructive" : "border-input")}
        >
          <option value="">
            {value.provinceId ? "Select district" : "Select a province first"}
          </option>
          {districts.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </Labeled>

      {showArea && value.districtId && (
        <Labeled
          label="City / Municipality"
          required={!areaOptional}
          error={errors.area}
          className="sm:col-span-2"
        >
          {areas.length > 0 ? (
            <select
              value={value.areaId ?? (value.areaName ? "__other" : "")}
              disabled={disabled}
              onChange={(e) =>
                onChange({
                  ...value,
                  areaId: e.target.value && e.target.value !== "__other" ? e.target.value : null,
                  areaName: e.target.value === "__other" ? value.areaName || " " : "",
                })
              }
              className={cn(cls, errors.area ? "border-destructive" : "border-input")}
            >
              <option value="">Select municipality / area</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
              <option value="__other">Other (type it)</option>
            </select>
          ) : null}
          {(areas.length === 0 || (!value.areaId && value.areaName)) && (
            <input
              value={value.areaName.trimStart()}
              disabled={disabled}
              onChange={(e) =>
                onChange({ ...value, areaId: null, areaName: e.target.value || " " })
              }
              placeholder="e.g. Damak Municipality"
              maxLength={120}
              className={cn(
                cls,
                areas.length > 0 && "mt-2",
                errors.area ? "border-destructive" : "border-input",
              )}
            />
          )}
        </Labeled>
      )}
    </div>
  );
}

function Labeled({
  label,
  required,
  error,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string | undefined;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-sm font-semibold text-foreground">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </span>
      {children}
      {error && (
        <span role="alert" className="text-xs font-medium text-destructive">
          {error}
        </span>
      )}
    </label>
  );
}
