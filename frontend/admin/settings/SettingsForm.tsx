/**
 * SETTINGS FORM — ADS Wholesaler Admin
 * ─────────────────────────────────────────────────────────────────────────────
 * Declarative form used by every settings page. Each field names a setting key
 * (see settings-schema.ts) and how to read its current value from StoreConfig.
 * Only changed fields are sent on save; the server validates each key.
 */

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Loader2, Save, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { StoreConfig } from "@/config/store";
import type { SettingsKey } from "@/lib/admin/settings-schema";
import { getAdminStoreConfig, saveAdminSettings } from "@/lib/admin/settings-fn";
import { AdminErrorState, AdminTableSkeleton } from "@/components/admin/shared/AdminStates";
import { MediaPicker } from "@/components/admin/media/MediaPicker";

export type SettingsField = {
  key: SettingsKey;
  label: string;
  type:
    | "text"
    | "textarea"
    | "number"
    | "percent"
    | "switch"
    | "select"
    | "image"
    /** number[] of weekdays 0–6 (Sun–Sat) */
    | "weekdays"
    /** string[] of YYYY-MM-DD dates, one per line */
    | "dates";
  get: (c: StoreConfig) => unknown;
  help?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  /** Number inputs: blank saves null (setting falls back to "not configured") */
  nullable?: boolean;
  /** Hide unless another field in the form has a truthy value */
  showIf?: SettingsKey;
  wide?: boolean;
  /** Textarea height in lines (default 4) */
  rows?: number;
};

export type SettingsSection = {
  title: string;
  description?: string;
  fields: SettingsField[];
};

type FormValues = Record<string, string | boolean>;

/** StoreConfig value → form control value */
function toFormValue(field: SettingsField, value: unknown): string | boolean {
  if (field.type === "switch") return Boolean(value);
  if (field.type === "weekdays") return ((value as number[] | null) ?? []).slice().sort().join(",");
  if (field.type === "dates") return ((value as string[] | null) ?? []).join("\n");
  if (value === null || value === undefined) return "";
  if (field.type === "percent") return String(Math.round(Number(value) * 10000) / 100);
  return String(value);
}

/** Form control value → value sent to the server */
function fromFormValue(field: SettingsField, value: string | boolean): unknown {
  if (field.type === "switch") return Boolean(value);
  if (field.type === "weekdays") {
    return String(value).split(",").filter(Boolean).map(Number);
  }
  if (field.type === "dates") {
    return [
      ...new Set(
        String(value)
          .split(/[\s,]+/)
          .map((d) => d.trim())
          .filter(Boolean),
      ),
    ].sort();
  }
  const str = String(value).trim();
  if (field.type === "number" || field.type === "percent") {
    if (str === "") return field.nullable ? null : NaN;
    const n = Number(str);
    return field.type === "percent" ? Math.round(n * 100) / 10000 : n;
  }
  return str === "" ? null : str;
}

export function SettingsForm({ sections }: { sections: SettingsSection[] }) {
  const qc = useQueryClient();
  const router = useRouter();
  const fields = React.useMemo(() => sections.flatMap((s) => s.fields), [sections]);

  const {
    data: config,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin", "store-config"],
    queryFn: () => getAdminStoreConfig(),
  });

  const initial = React.useMemo<FormValues>(() => {
    if (!config) return {};
    return Object.fromEntries(fields.map((f) => [f.key, toFormValue(f, f.get(config))]));
  }, [config, fields]);

  const [values, setValues] = React.useState<FormValues>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  React.useEffect(() => setValues(initial), [initial]);

  const dirtyKeys = fields.filter((f) => values[f.key] !== initial[f.key]).map((f) => f.key);

  const mutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {};
      for (const f of fields) {
        if (dirtyKeys.includes(f.key)) payload[f.key] = fromFormValue(f, values[f.key]!);
      }
      return saveAdminSettings({ data: { values: payload } });
    },
    onSuccess: async (res) => {
      if (!res.success) {
        setErrors(res.errors);
        toast.error("Please fix the highlighted fields.");
        return;
      }
      setErrors({});
      toast.success("Settings saved.");
      await qc.invalidateQueries({ queryKey: ["admin", "store-config"] });
      // Refresh the root loader so the storefront picks up the new values.
      router.invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to save settings."),
  });

  if (isError) return <AdminErrorState onRetry={() => refetch()} />;
  if (isLoading || !config) return <AdminTableSkeleton rows={6} cols={2} />;

  function set(key: string, value: string | boolean) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors(({ [key]: _, ...rest }) => rest);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (dirtyKeys.length > 0) mutation.mutate();
      }}
      className="space-y-5 pb-20"
    >
      {sections.map((section) => (
        <section key={section.title} className="rounded-xl border border-border bg-card p-5 md:p-6">
          <h2 className="text-base font-semibold text-foreground">{section.title}</h2>
          {section.description && (
            <p className="mt-0.5 text-sm text-muted-foreground">{section.description}</p>
          )}
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {section.fields
              .filter((f) => !f.showIf || values[f.showIf])
              .map((field) => (
                <FieldControl
                  key={field.key}
                  field={field}
                  value={values[field.key] ?? ""}
                  error={errors[field.key]}
                  onChange={(v) => set(field.key, v)}
                />
              ))}
          </div>
        </section>
      ))}

      {/* Sticky save bar */}
      <div className="sticky bottom-0 z-10 -mx-1 flex items-center justify-end gap-3 rounded-xl border border-border bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
        <span className="mr-auto text-xs text-muted-foreground">
          {dirtyKeys.length === 0
            ? "All changes saved"
            : `${dirtyKeys.length} unsaved change${dirtyKeys.length > 1 ? "s" : ""}`}
        </span>
        <button
          type="button"
          disabled={dirtyKeys.length === 0 || mutation.isPending}
          onClick={() => {
            setValues(initial);
            setErrors({});
          }}
          className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-40"
        >
          <RotateCcw className="size-3.5" /> Discard
        </button>
        <button
          type="submit"
          disabled={dirtyKeys.length === 0 || mutation.isPending}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
        >
          {mutation.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          Save changes
        </button>
      </div>
    </form>
  );
}

function FieldControl({
  field,
  value,
  error,
  onChange,
}: {
  field: SettingsField;
  value: string | boolean;
  error: string | undefined;
  onChange: (v: string | boolean) => void;
}) {
  const id = `setting-${field.key}`;
  const inputCls = cn(
    "w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors",
    "focus:ring-2 focus:ring-ring focus:border-ring placeholder:text-muted-foreground",
    error ? "border-destructive" : "border-border",
  );

  if (field.type === "switch") {
    return (
      <label
        htmlFor={id}
        className={cn(
          "flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-border p-3",
          field.wide && "md:col-span-2",
        )}
      >
        <span>
          <span className="block text-sm font-semibold text-foreground">{field.label}</span>
          {field.help && <span className="block text-xs text-muted-foreground">{field.help}</span>}
        </span>
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 size-4 shrink-0 accent-primary"
        />
      </label>
    );
  }

  if (field.type === "weekdays") {
    const selected = new Set(String(value).split(",").filter(Boolean).map(Number));
    const toggle = (d: number) => {
      const next = new Set(selected);
      if (next.has(d)) next.delete(d);
      else next.add(d);
      onChange([...next].sort().join(","));
    };
    return (
      <div className={cn("flex flex-col gap-1.5", field.wide && "md:col-span-2")}>
        <span className="text-sm font-semibold text-foreground">{field.label}</span>
        <div className="flex flex-wrap gap-1.5">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => (
            <button
              key={d}
              type="button"
              aria-pressed={selected.has(i)}
              onClick={() => toggle(i)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-semibold",
                selected.has(i)
                  ? "border-destructive bg-destructive/10 text-destructive"
                  : "border-border",
              )}
            >
              {d}
            </button>
          ))}
        </div>
        {error ? (
          <p className="text-xs text-destructive">{error}</p>
        ) : (
          field.help && <p className="text-xs text-muted-foreground">{field.help}</p>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-1.5",
        (field.wide || field.type === "textarea" || field.type === "dates") && "md:col-span-2",
      )}
    >
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {field.label}
      </label>
      {field.type === "textarea" || field.type === "dates" ? (
        <textarea
          id={id}
          rows={field.type === "dates" ? 3 : (field.rows ?? 4)}
          value={String(value)}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={cn(inputCls, "resize-y")}
        />
      ) : field.type === "select" ? (
        <select
          id={id}
          value={String(value)}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        >
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : field.type === "image" ? (
        <MediaPicker value={String(value) || null} onChange={(url) => onChange(url ?? "")} />
      ) : (
        <div className="relative">
          <input
            id={id}
            type={field.type === "text" ? "text" : "number"}
            step={field.type === "percent" ? "0.01" : "any"}
            min={field.type === "text" ? undefined : 0}
            value={String(value)}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={cn(inputCls, field.type === "percent" && "pr-8")}
          />
          {field.type === "percent" && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              %
            </span>
          )}
        </div>
      )}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        field.help && <p className="text-xs text-muted-foreground">{field.help}</p>
      )}
    </div>
  );
}
