/**
 * ADDRESS BOOK — LightMart account settings
 * Saved delivery addresses (Home / Office / Other): add, edit, delete and set
 * the default. Checkout offers these as "Use previous delivery details".
 */

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  deleteMyAddress,
  listMyAddresses,
  saveMyAddress,
  setDefaultAddress,
  type SavedAddress,
} from "@/lib/delivery-fn";
import {
  EMPTY_LOCATION,
  LocationFields,
  type LocationValue,
} from "@/components/location/LocationFields";
import { PRIORITY_PROVINCE_ID } from "@shared/constants/nepal-locations";

type Draft = {
  label: string;
  fullName: string;
  phone: string;
  location: LocationValue;
  ward: string;
  address: string;
  landmark: string;
  isDefault: boolean;
};

const blank = (name = "", phone = "", first = false): Draft => ({
  label: "Home",
  fullName: name,
  phone,
  // Most orders are inside the valley — start new addresses in Bagmati.
  location: { ...EMPTY_LOCATION, provinceId: PRIORITY_PROVINCE_ID },
  ward: "",
  address: "",
  landmark: "",
  isDefault: first,
});

function toDraft(a: SavedAddress): Draft {
  return {
    label: a.label ?? "Home",
    fullName: a.fullName,
    phone: a.phone,
    location: {
      provinceId: a.provinceId ?? "",
      districtId: a.districtId ?? "",
      areaId: a.areaId,
      // Outdated / unmatched municipality → choose again (old text stays on the card)
      areaName: "",
      wardNumber: a.areaId ? a.wardNumber : null,
      localityId: a.localityId,
      localityName: a.locality ?? "",
    },
    ward: a.ward ?? "",
    address: a.address,
    landmark: a.landmark ?? "",
    isDefault: a.isDefault,
  };
}

function readable(message: string) {
  try {
    const issues = JSON.parse(message) as { message: string }[];
    if (Array.isArray(issues)) return issues.map((i) => i.message).join(" · ");
  } catch {
    // plain text
  }
  return message;
}

export function AddressBook({
  defaultName,
  defaultPhone,
}: {
  defaultName?: string | undefined;
  defaultPhone?: string | null | undefined;
}) {
  const qc = useQueryClient();
  const { data: addresses = [], isLoading } = useQuery({
    queryKey: ["my-addresses"],
    queryFn: () => listMyAddresses(),
  });
  const [editing, setEditing] = React.useState<{ id: string | null; draft: Draft } | null>(null);
  const [error, setError] = React.useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["my-addresses"] });

  const save = useMutation({
    mutationFn: (e: { id: string | null; draft: Draft }) =>
      saveMyAddress({
        data: {
          id: e.id,
          address: {
            label: e.draft.label || null,
            fullName: e.draft.fullName,
            phone: e.draft.phone,
            provinceId: e.draft.location.provinceId,
            districtId: e.draft.location.districtId,
            areaId: e.draft.location.areaId,
            areaName: e.draft.location.areaId ? null : e.draft.location.areaName.trim() || null,
            ward: e.draft.location.wardNumber ? String(e.draft.location.wardNumber) : null,
            wardNumber: e.draft.location.wardNumber ?? null,
            localityId: e.draft.location.localityId ?? null,
            localityName: e.draft.location.localityId
              ? null
              : e.draft.location.localityName?.trim() || null,
            address: e.draft.address,
            landmark: e.draft.landmark || null,
            isDefault: e.draft.isDefault,
          },
        },
      }),
    onSuccess: (res) => {
      if (!res.ok) return setError(res.error);
      toast.success("Address saved.");
      setEditing(null);
      refresh();
    },
    onError: (e: Error) => setError(readable(e.message)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteMyAddress({ data: { id } }),
    onSuccess: () => {
      toast.success("Address deleted.");
      refresh();
    },
  });
  const makeDefault = useMutation({
    mutationFn: (id: string) => setDefaultAddress({ data: { id } }),
    onSuccess: refresh,
  });

  if (editing) {
    const d = editing.draft;
    const set = (patch: Partial<Draft>) => setEditing({ ...editing, draft: { ...d, ...patch } });
    const input =
      "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
    return (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          if (!d.location.districtId) return setError("Please choose your province and district.");
          if (!d.location.areaId && !d.location.areaName.trim())
            return setError("Please choose your municipality / rural municipality.");
          save.mutate(editing);
        }}
      >
        <div className="flex gap-2">
          {["Home", "Office", "Other"].map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => set({ label: l })}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold",
                d.label === l ? "border-primary bg-primary/10 text-primary" : "border-border",
              )}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            value={d.fullName}
            onChange={(e) => set({ fullName: e.target.value })}
            placeholder="Full name *"
            className={input}
          />
          <input
            value={d.phone}
            onChange={(e) => set({ phone: e.target.value })}
            placeholder="Phone (98XXXXXXXX) *"
            className={input}
          />
        </div>
        <LocationFields
          idPrefix="address-book"
          value={d.location}
          onChange={(location) => set({ location })}
          showWardAndLocality
          showQuickSearch={!editing.id}
        />
        <input
          value={d.address}
          onChange={(e) => set({ address: e.target.value })}
          placeholder="House no. / street / detailed address *"
          aria-label="House number, street and detailed address"
          className={input}
        />
        <input
          value={d.landmark}
          onChange={(e) => set({ landmark: e.target.value })}
          placeholder="Landmark (optional)"
          className={input}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={d.isDefault}
            onChange={(e) => set({ isDefault: e.target.checked })}
            className="size-4 accent-primary"
          />
          Make this my default address
          <span className="text-xs text-muted-foreground">(auto-filled at checkout)</span>
        </label>
        {error && (
          <p className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="flex-1 rounded-lg border border-border py-2.5 text-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={save.isPending}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {save.isPending && <Loader2 className="size-4 animate-spin" />} Save address
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : addresses.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No saved addresses yet. Addresses you use at checkout can be saved here too.
        </p>
      ) : (
        addresses.map((a) => (
          <div
            key={a.id}
            className={cn(
              "rounded-xl border p-3",
              a.isDefault ? "border-primary" : "border-border",
            )}
          >
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {a.fullName}
                  {a.label && (
                    <span className="rounded bg-muted px-1.5 text-[10px] uppercase">{a.label}</span>
                  )}
                  {a.isDefault && (
                    <span className="text-[10px] font-semibold text-primary">DEFAULT</span>
                  )}
                </p>
                <p className="text-muted-foreground">{a.phone}</p>
                <p className="text-muted-foreground">
                  {[
                    a.address,
                    a.locality,
                    a.ward && `Ward ${a.ward}`,
                    a.area,
                    a.district,
                    a.province,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  {a.landmark && ` (near ${a.landmark})`}
                </p>
                {a.outdated && (
                  <p className="mt-1 text-xs font-medium text-amber-600">{a.outdated}</p>
                )}
              </div>
            </div>
            <div className="mt-2 flex gap-3 pl-6 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setEditing({ id: a.id, draft: toDraft(a) })}
                className="flex items-center gap-1 text-primary"
              >
                <Pencil className="size-3" /> Edit
              </button>
              {!a.isDefault && (
                <button
                  type="button"
                  onClick={() => makeDefault.mutate(a.id)}
                  className="flex items-center gap-1 text-muted-foreground"
                >
                  <Star className="size-3" /> Set default
                </button>
              )}
              <button
                type="button"
                onClick={() => confirm("Delete this address?") && remove.mutate(a.id)}
                className="flex items-center gap-1 text-destructive"
              >
                <Trash2 className="size-3" /> Delete
              </button>
            </div>
          </div>
        ))
      )}
      <button
        type="button"
        onClick={() => {
          setError("");
          setEditing({
            id: null,
            draft: blank(defaultName, defaultPhone ?? "", addresses.length === 0),
          });
        }}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border py-3 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <Plus className="size-4" /> Add a new address
      </button>
    </div>
  );
}
