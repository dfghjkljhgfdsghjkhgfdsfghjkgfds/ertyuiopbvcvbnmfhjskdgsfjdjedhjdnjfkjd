import {
  EMPTY_LOCATION,
  LocationFields,
  describeLocation,
  formatLocation,
  type LocationValue,
} from "@/components/location/LocationFields";
import { matchLocation } from "@/lib/location-match";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Crosshair, Loader2, Mail, MapPin, Phone, Plus, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Destination } from "@/lib/fulfilment";
import {
  getLocationTree,
  listMyAddresses,
  reverseGeocode,
  type SavedAddress,
} from "@/lib/delivery-fn";
import {
  geolocationErrorMessage,
  getPrecisePosition,
  saveDeliveryLocation,
} from "@/lib/delivery-location";

const PHONE = /^(\+?977[\s-]?)?(9[6-8]\d{8}|0?\d{1,2}[\s-]?\d{6,7})$/;

export const checkoutFormSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => PHONE.test(value.replace(/[\s()-]/g, "")),
      "Enter a valid Nepal phone number (e.g. 98XXXXXXXX)",
    ),
  email: z.string().trim().email("Please enter a valid email address"),
  city: z.string().trim().min(2, "City or area is required").max(100),
  address: z.string().trim().min(5, "Enter your full delivery address").max(250),
  ward: z.string().trim().max(20).optional(),
  landmark: z.string().trim().max(120).optional(),
  notes: z.string().max(500).optional(),
});

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

/** Store pickup: contact details only — no delivery address needed. */
const pickupFormSchema = checkoutFormSchema.extend({
  city: z.string().trim().max(100),
  address: z.string().trim().max(250),
});
export type CheckoutSubmitMeta = {
  savedAddressId: string | null;
  editingAddressId: string | null;
  /** Province → District → Area chosen in the form (decides the delivery zone) */
  location: {
    provinceId: string;
    districtId: string;
    areaId: string | null;
    wardNumber: number | null;
    localityId: string | null;
    localityName: string | null;
  };
  /** Save to the address book after the order (label Home / Office / Other) */
  saveAddress: { label: string } | null;
};

type CheckoutFormProps = {
  onValidSubmit: (values: CheckoutFormValues, meta: CheckoutSubmitMeta) => void;
  formRef?: React.RefObject<HTMLFormElement | null>;
  disabled?: boolean;
  onDestinationChange?: (destination: Destination | null) => void;
  defaultContact?: { name?: string; email?: string; phone?: string | null };
  /** Store pickup: shown when the store allows it */
  pickupAvailable?: boolean;
  pickup?: boolean;
  onPickupChange?: (pickup: boolean) => void;
  /** Store address + hours shown for pickup */
  storeAddress?: string | null;
  storeHours?: string | null;
};

export function CheckoutForm({
  onValidSubmit,
  formRef,
  disabled = false,
  onDestinationChange,
  defaultContact,
  pickupAvailable = false,
  pickup = false,
  onPickupChange,
  storeAddress,
  storeHours,
}: CheckoutFormProps) {
  // Pickup orders don't need a delivery address
  const pickupRef = React.useRef(pickup);
  pickupRef.current = pickup;
  const form = useForm<CheckoutFormValues>({
    resolver: (values, ctx, options) =>
      zodResolver(pickupRef.current ? pickupFormSchema : checkoutFormSchema)(values, ctx, options),
    defaultValues: {
      fullName: defaultContact?.name ?? "",
      phone: defaultContact?.phone ?? "",
      email: defaultContact?.email ?? "",
      city: "",
      address: "",
      ward: "",
      landmark: "",
      notes: "",
    },
  });
  const { register, handleSubmit, formState, watch } = form;
  const errors = formState.errors;

  // Saved address book — the default address is filled in automatically.
  const { data: savedAddresses = [] } = useQuery({
    queryKey: ["my-addresses"],
    queryFn: () => listMyAddresses(),
    staleTime: 60_000,
  });
  const [selectedAddressId, setSelectedAddressId] = React.useState<string | null>(null);
  const [loc, setLoc] = React.useState<LocationValue>(EMPTY_LOCATION);
  const [locError, setLocError] = React.useState("");
  const [areaError, setAreaError] = React.useState("");
  const [saveLabel, setSaveLabel] = React.useState<string | null>(null);
  const [outdatedNote, setOutdatedNote] = React.useState<string | null>(null);

  // City / Area suggestions from Admin → Address Data (active areas + districts)
  const { data: locationTree } = useQuery({
    queryKey: ["location-tree"],
    queryFn: () => getLocationTree(),
    staleTime: 10 * 60_000,
  });
  const autofilled = React.useRef(false);

  const applyAddress = React.useCallback(
    (a: SavedAddress | null) => {
      setSelectedAddressId(a?.id ?? null);
      setLocError("");
      setAreaError("");
      setOutdatedNote(a?.outdated ?? null);
      if (a?.districtId) {
        setLoc({
          provinceId: a.provinceId ?? "",
          districtId: a.districtId,
          areaId: a.areaId,
          areaName: "",
          wardNumber: a.areaId ? a.wardNumber : null,
          localityId: a.localityId,
          localityName: a.locality ?? "",
        });
      } else if (a && locationTree) {
        const ids = matchLocation(locationTree, addressCity(a));
        setLoc(ids ? { ...EMPTY_LOCATION, ...ids } : EMPTY_LOCATION);
      } else {
        setLoc(EMPTY_LOCATION);
      }
      const current = form.getValues();
      form.reset({
        ...current,
        fullName: a?.fullName || current.fullName,
        phone: a?.phone || current.phone,
        email: a?.email || current.email,
        city: a ? addressCity(a) : "",
        address: a?.address ?? "",
        ward: a?.ward ?? "",
        landmark: a?.landmark ?? "",
      });
      // New addresses can be saved to the address book; saved ones already are
      setSaveLabel(a ? null : savedAddresses.length === 0 ? "Home" : null);
    },
    [form, locationTree, savedAddresses.length],
  );

  React.useEffect(() => {
    if (autofilled.current || savedAddresses.length === 0) return;
    autofilled.current = true;
    // Don't overwrite anything the shopper already typed.
    if (form.formState.dirtyFields.address || form.formState.dirtyFields.city) return;
    applyAddress(savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0] ?? null);
  }, [savedAddresses, applyAddress, form]);

  // "Use my current location" — GPS → street address, filled into the form.
  const [locating, setLocating] = React.useState(false);
  const [locateError, setLocateError] = React.useState("");
  const useCurrentLocation = async () => {
    setLocateError("");
    setLocating(true);
    try {
      const pos = await getPrecisePosition();
      const { latitude: lat, longitude: lng, accuracy } = pos.coords;
      const place = await reverseGeocode({ data: { lat, lng } });
      if (!place) {
        setLocateError(
          "We found your position but couldn't read the address. Please type it below.",
        );
        return;
      }
      setSelectedAddressId(null);
      const ids = locationTree
        ? matchLocation(locationTree, place.fullAddress, {
            district: place.district,
            province: place.province,
          })
        : null;
      if (ids) {
        setLoc({
          ...EMPTY_LOCATION,
          ...ids,
          // GPS knows the neighbourhood name — offered as the tole (customer can change it)
          localityName: place.area ?? "",
        });
        setLocError("");
      } else {
        setLocateError("We couldn't match your position to a district — please choose it below.");
      }
      const opts = { shouldDirty: true, shouldValidate: true } as const;
      form.setValue("address", place.fullAddress.slice(0, 250), opts);
      // Keep the header's "Deliver to" in sync
      saveDeliveryLocation({
        city: place.city,
        fullAddress: place.fullAddress,
        lat,
        lng,
        accuracy: Math.round(accuracy),
        ...(ids ?? {}),
      });
    } catch (err) {
      setLocateError(geolocationErrorMessage(err));
    } finally {
      setLocating(false);
    }
  };

  // Dropdowns → the city text saved on the order + the delivery quote destination
  const names = describeLocation(locationTree, loc);
  const locLabel = [names.area?.trim(), names.district]
    .filter((v, i, a): v is string => !!v && a.indexOf(v) === i)
    .join(", ");
  React.useEffect(() => {
    if (!loc.districtId) {
      onDestinationChange?.(null);
      return;
    }
    if (locLabel && form.getValues("city") !== locLabel) {
      form.setValue("city", locLabel.slice(0, 100), { shouldValidate: form.formState.isSubmitted });
    }
    onDestinationChange?.({
      city: locLabel || "Nepal",
      provinceId: loc.provinceId || null,
      districtId: loc.districtId,
      areaId: loc.areaId,
      wardNumber: loc.wardNumber ?? null,
      localityId: loc.localityId ?? null,
    });
  }, [
    loc.provinceId,
    loc.districtId,
    loc.areaId,
    loc.wardNumber,
    loc.localityId,
    locLabel,
    onDestinationChange,
    form,
  ]);
  const districtHasAreas = !!locationTree?.areas.some((a) => a.districtId === loc.districtId);

  return (
    <form
      ref={formRef as React.RefObject<HTMLFormElement>}
      onSubmit={(e) => {
        const missingDistrict = !loc.districtId;
        const missingArea = !missingDistrict && districtHasAreas && !loc.areaId;
        if (!pickup && (missingDistrict || missingArea)) {
          e.preventDefault();
          if (missingDistrict)
            setLocError("Please choose your district — the delivery charge and days depend on it.");
          if (missingArea) setAreaError("Please choose your municipality / rural municipality.");
          void form.trigger();
          document
            .getElementById("checkout-district-anchor")
            ?.scrollIntoView({ block: "center", behavior: "smooth" });
          return;
        }
        void handleSubmit((values) =>
          onValidSubmit(
            { ...values, ward: loc.wardNumber ? String(loc.wardNumber) : "" },
            {
              savedAddressId: selectedAddressId,
              editingAddressId: null,
              location: {
                provinceId: loc.provinceId,
                districtId: loc.districtId,
                areaId: loc.areaId,
                wardNumber: loc.wardNumber ?? null,
                localityId: loc.localityId ?? null,
                localityName: loc.localityId ? null : loc.localityName?.trim() || null,
              },
              saveAddress: !selectedAddressId && saveLabel ? { label: saveLabel } : null,
            },
          ),
        )(e);
      }}
      noValidate
      aria-label="Delivery and contact information"
      className="space-y-6"
    >
      <FormSection title="Contact details" icon={<User className="size-4 text-primary" />}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Full Name" error={errors.fullName?.message} required>
            <input
              {...register("fullName")}
              autoComplete="name"
              placeholder="Ram Bahadur Thapa"
              disabled={disabled}
              className={inputCn(!!errors.fullName, disabled)}
            />
          </FormField>
          <FormField label="Phone Number" error={errors.phone?.message} required>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                {...register("phone")}
                type="tel"
                autoComplete="tel"
                placeholder="98XXXXXXXX"
                disabled={disabled}
                className={cn(inputCn(!!errors.phone, disabled), "pl-10")}
              />
            </div>
          </FormField>
          <FormField
            label="Email Address"
            error={errors.email?.message}
            required
            className="sm:col-span-2"
          >
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                {...register("email")}
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                disabled={disabled}
                className={cn(inputCn(!!errors.email, disabled), "pl-10")}
              />
            </div>
          </FormField>
        </div>
      </FormSection>

      <FormSection title="Delivery address" icon={<MapPin className="size-4 text-primary" />}>
        {pickupAvailable && (
          <label
            className={cn(
              "mb-5 flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors",
              pickup ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
            )}
          >
            <input
              type="checkbox"
              checked={pickup}
              disabled={disabled}
              onChange={(e) => onPickupChange?.(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-primary"
            />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-foreground">
                I will pick up at the store
                <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-bold text-success">
                  No delivery charge
                </span>
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Collect your order yourself — we'll call you when it's ready.
              </span>
              {pickup && (storeAddress || storeHours) && (
                <span className="mt-2 block rounded-lg bg-card px-3 py-2 text-xs text-foreground shadow-sm">
                  {storeAddress && (
                    <span className="block">
                      <b>Pickup from:</b> {storeAddress}
                    </span>
                  )}
                  {storeHours && (
                    <span className="block text-muted-foreground">Open: {storeHours}</span>
                  )}
                </span>
              )}
            </span>
          </label>
        )}
        {!pickup && (
          <>
            {savedAddresses.length > 0 && (
              <div className="mb-5 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-foreground">Saved addresses</p>
                  <Link
                    to="/settings"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Manage
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {savedAddresses.map((a) => {
                    const active = selectedAddressId === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => applyAddress(a)}
                        aria-pressed={active}
                        className={cn(
                          "relative rounded-lg border p-3 text-left text-sm transition-colors",
                          active
                            ? "border-primary bg-primary/5 ring-1 ring-primary"
                            : "border-border hover:border-primary/40",
                        )}
                      >
                        {active && (
                          <CheckCircle2 className="absolute right-2.5 top-2.5 size-4 text-primary" />
                        )}
                        <span className="flex flex-wrap items-center gap-1.5 pr-6 font-semibold">
                          {a.label || "Address"}
                          {a.isDefault && (
                            <span className="rounded bg-primary/10 px-1.5 text-[10px] font-bold uppercase text-primary">
                              Default
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {a.fullName} · {a.phone}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                          {[a.address, a.locality, a.ward && `Ward ${a.ward}`, a.area, a.district]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                        {a.outdated && (
                          <span className="mt-1 block text-[11px] font-medium text-amber-600">
                            Needs updating
                          </span>
                        )}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => applyAddress(null)}
                    aria-pressed={selectedAddressId === null}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg border border-dashed p-3 text-sm font-semibold",
                      selectedAddressId === null
                        ? "border-primary text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Plus className="size-4" /> Use a different address
                  </button>
                </div>
              </div>
            )}
            <div className="mb-4">
              <button
                type="button"
                onClick={useCurrentLocation}
                disabled={disabled || locating}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 disabled:opacity-60 sm:w-auto"
              >
                {locating ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Crosshair className="size-4" />
                )}
                {locating ? "Finding your location…" : "Use my current location"}
              </button>
              {locateError ? (
                <p className="mt-2 text-xs text-destructive" role="alert">
                  {locateError}
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Fills in your area and address from GPS. Check it and add house / tole details.
                </p>
              )}
            </div>
            {outdatedNote && (
              <p
                className="mb-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400"
                role="status"
              >
                {outdatedNote}
              </p>
            )}
            <div id="checkout-district-anchor" className="mb-4 scroll-mt-28">
              <LocationFields
                idPrefix="checkout"
                value={loc}
                onChange={(v) => {
                  setLoc(v);
                  setLocError("");
                  setAreaError("");
                  setOutdatedNote(null);
                  if (selectedAddressId) {
                    setSelectedAddressId(null);
                    setSaveLabel(null);
                  }
                }}
                disabled={disabled}
                errors={{
                  districtId:
                    locError ||
                    (loc.districtId
                      ? undefined
                      : errors.city
                        ? "Please choose your district"
                        : undefined),
                  area: areaError || undefined,
                }}
                showWardAndLocality
                showQuickSearch={!selectedAddressId}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="House no. / Street / Detailed address"
                error={errors.address?.message}
                required
                className="sm:col-span-2"
              >
                <textarea
                  {...register("address")}
                  rows={3}
                  autoComplete="street-address"
                  placeholder="House or building name, street, how to find it"
                  disabled={disabled}
                  className={cn(inputCn(!!errors.address, disabled), "h-auto resize-none py-2.5")}
                />
              </FormField>
              <FormField
                label="Nearby Landmark"
                error={errors.landmark?.message}
                hint="Optional"
                className="sm:col-span-2"
              >
                <input
                  {...register("landmark")}
                  placeholder="e.g. Near Bhatbhateni"
                  disabled={disabled}
                  className={inputCn(!!errors.landmark, disabled)}
                />
              </FormField>
            </div>
            {loc.districtId && (
              <p
                className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-xs text-foreground"
                aria-live="polite"
              >
                <span className="font-semibold">Delivering to: </span>
                {formatLocation(locationTree, loc)}
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              The delivery charge and days update to match your municipality. Can&apos;t find your
              tole? Type it — we&apos;ll still deliver to the address you enter.
            </p>
            {!selectedAddressId && (
              <div className="mt-4 rounded-lg border border-border p-3">
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={!!saveLabel}
                    disabled={disabled}
                    onChange={(e) => setSaveLabel(e.target.checked ? "Home" : null)}
                    className="size-4 accent-primary"
                  />
                  Save this address to my address book
                </label>
                {saveLabel && (
                  <div
                    className="mt-2 flex gap-2 pl-6"
                    role="radiogroup"
                    aria-label="Address label"
                  >
                    {["Home", "Office", "Other"].map((l) => (
                      <button
                        key={l}
                        type="button"
                        role="radio"
                        aria-checked={saveLabel === l}
                        onClick={() => setSaveLabel(l)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-semibold",
                          saveLabel === l
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border",
                        )}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </FormSection>

      <FormSection title="Order Notes" hint="Optional">
        <FormField label="Notes for delivery" error={errors.notes?.message} hint="Optional">
          <textarea
            {...register("notes")}
            rows={3}
            placeholder="Best time to call, gate code, anything the rider should know…"
            disabled={disabled}
            className={cn(inputCn(false, disabled), "h-auto resize-none py-2.5 leading-relaxed")}
          />
        </FormField>
      </FormSection>
    </form>
  );
}

function FormSection({
  title,
  hint,
  icon,
  children,
}: {
  title: string;
  hint?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {icon}
        <h2 className="text-base font-bold text-foreground">{title}</h2>
        {hint && <span className="text-xs text-muted-foreground">({hint})</span>}
      </div>
      {children}
    </section>
  );
}

function FormField({
  label,
  error,
  hint,
  required,
  className,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
        {hint && !required && (
          <span className="ml-1.5 text-xs font-normal text-muted-foreground">({hint})</span>
        )}
      </label>
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<{ id?: string }>, { id })
        : children}
      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** City / area text for the delivery quote, e.g. "Kirtipur, Kathmandu". */
function addressCity(a: SavedAddress): string {
  const area = a.area.trim();
  const district = a.district?.trim();
  if (!district || area.toLowerCase().includes(district.toLowerCase())) return area;
  return `${area}, ${district}`.slice(0, 100);
}

function inputCn(hasError: boolean, disabled: boolean): string {
  return cn(
    "h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground",
    "placeholder:text-muted-foreground transition-colors duration-150",
    "focus:outline-none focus:ring-2 focus:ring-ring focus:border-primary/50",
    hasError
      ? "border-destructive focus:ring-destructive/40"
      : "border-input hover:border-primary/30",
    disabled && "cursor-not-allowed bg-muted opacity-50",
  );
}
