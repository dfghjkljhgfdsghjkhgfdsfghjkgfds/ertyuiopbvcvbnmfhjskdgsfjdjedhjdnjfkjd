import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Building2, Mail, MapPin, Phone, Store, Truck, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Destination } from "@/lib/fulfilment";

/**
 * CHECKOUT FORM — US delivery address (B2B grocery)
 * Contact · business · street / suite · city · state · ZIP · delivery notes.
 * Store pickup needs contact details only.
 */

const US_PHONE = /^(\+?1)?[2-9]\d{2}[2-9]\d{6}$/;
const US_ZIP = /^\d{5}(-\d{4})?$/;

export const US_STATES: [string, string][] = [
  ["TX", "Texas"], ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"],
  ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"],
  ["DC", "District of Columbia"], ["FL", "Florida"], ["GA", "Georgia"], ["HI", "Hawaii"],
  ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"],
  ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"],
  ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"],
  ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"],
  ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"],
  ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["UT", "Utah"], ["VT", "Vermont"],
  ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
];

export const checkoutFormSchema = z.object({
  fullName: z.string().trim().min(2, "Contact name must be at least 2 characters").max(100),
  businessName: z.string().trim().max(120).optional(),
  phone: z
    .string()
    .trim()
    .refine((v) => US_PHONE.test(v.replace(/[\s().-]/g, "")), "Enter a valid US phone number, e.g. (512) 555-0123"),
  email: z.string().trim().email("Please enter a valid email address"),
  address: z.string().trim().min(5, "Enter the street address").max(250),
  apartment: z.string().trim().max(60).optional(),
  city: z.string().trim().min(2, "City is required").max(100),
  state: z.string().trim().regex(/^[A-Z]{2}$/, "Choose a state"),
  postalCode: z.string().trim().regex(US_ZIP, "Enter a 5-digit ZIP code"),
  ward: z.string().trim().max(20).optional(),
  landmark: z.string().trim().max(120).optional(),
  notes: z.string().max(500).optional(),
});

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

/** Store pickup: contact details only — no delivery address needed. */
const pickupFormSchema = checkoutFormSchema.extend({
  address: z.string().trim().max(250),
  city: z.string().trim().max(100),
  state: z.string().trim().max(2),
  postalCode: z.string().trim().max(10),
});

export type CheckoutSubmitMeta = {
  savedAddressId: string | null;
  editingAddressId: string | null;
  /** Kept for API compatibility — US delivery uses the store's delivery zones */
  location: {
    provinceId: string;
    districtId: string;
    areaId: string | null;
    wardNumber: number | null;
    localityId: string | null;
    localityName: string | null;
  };
  saveAddress: { label: string } | null;
};

type CheckoutFormProps = {
  onValidSubmit: (values: CheckoutFormValues, meta: CheckoutSubmitMeta) => void;
  formRef?: React.RefObject<HTMLFormElement | null>;
  disabled?: boolean;
  onDestinationChange?: (destination: Destination | null) => void;
  defaultContact?: { name?: string; email?: string; phone?: string | null };
  pickupAvailable?: boolean;
  pickup?: boolean;
  onPickupChange?: (pickup: boolean) => void;
  storeAddress?: string | null;
  storeHours?: string | null;
};

const DRAFT_KEY = "checkout-address-v1";
const EMPTY_META: CheckoutSubmitMeta = {
  savedAddressId: null,
  editingAddressId: null,
  location: { provinceId: "", districtId: "", areaId: null, wardNumber: null, localityId: null, localityName: null },
  saveAddress: null,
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
  const pickupRef = React.useRef(pickup);
  pickupRef.current = pickup;
  const form = useForm<CheckoutFormValues>({
    resolver: (values, ctx, options) =>
      zodResolver(pickupRef.current ? pickupFormSchema : checkoutFormSchema)(values, ctx, options),
    defaultValues: {
      fullName: defaultContact?.name ?? "",
      businessName: "",
      phone: defaultContact?.phone ?? "",
      email: defaultContact?.email ?? "",
      address: "",
      apartment: "",
      city: "",
      state: "TX",
      postalCode: "",
      notes: "",
    },
  });
  const { register, handleSubmit, formState, watch, reset, getValues } = form;
  const errors = formState.errors;

  // Restore the last address used on this device
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as Partial<CheckoutFormValues>;
      reset({ ...getValues(), ...d, notes: "" });
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fill contact details once the session loads
  React.useEffect(() => {
    const v = getValues();
    if (!v.fullName && defaultContact?.name) form.setValue("fullName", defaultContact.name);
    if (!v.email && defaultContact?.email) form.setValue("email", defaultContact.email);
    if (!v.phone && defaultContact?.phone) form.setValue("phone", defaultContact.phone);
  }, [defaultContact?.name, defaultContact?.email, defaultContact?.phone, form, getValues]);

  // Tell the page where we're delivering (prices delivery in the order summary)
  const city = watch("city");
  const state = watch("state");
  const zip = watch("postalCode");
  React.useEffect(() => {
    if (!onDestinationChange) return;
    if (pickup) return onDestinationChange(null);
    const ok = (city ?? "").trim().length >= 2 && US_ZIP.test((zip ?? "").trim());
    onDestinationChange(ok ? { city: `${city.trim()}, ${state} ${zip.trim()}` } : null);
  }, [city, state, zip, pickup, onDestinationChange]);

  function submit(values: CheckoutFormValues) {
    if (!pickup) {
      try {
        const { notes: _n, ...rest } = values;
        localStorage.setItem(DRAFT_KEY, JSON.stringify(rest));
      } catch {
        /* ignore */
      }
    }
    const extra = [values.businessName?.trim()].filter(Boolean).join(" · ");
    onValidSubmit(
      { ...values, landmark: extra || values.landmark || "" },
      EMPTY_META,
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit(submit)} noValidate className="space-y-5">
      {pickupAvailable && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary/60 p-1.5">
          {[
            { v: false, label: "Delivery", icon: Truck },
            { v: true, label: "Pick up", icon: Store },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              disabled={disabled}
              onClick={() => onPickupChange?.(o.v)}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all",
                pickup === o.v ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <o.icon className="size-4" />
              {o.label}
            </button>
          ))}
        </div>
      )}

      <Card title="Contact" icon={User}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contact name" error={errors.fullName?.message}>
            <input {...register("fullName")} autoComplete="name" disabled={disabled} className={input(!!errors.fullName)} />
          </Field>
          <Field label="Business name" error={errors.businessName?.message} optional>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input {...register("businessName")} autoComplete="organization" disabled={disabled} className={cn(input(false), "pl-9")} />
            </div>
          </Field>
          <Field label="Phone" error={errors.phone?.message}>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input {...register("phone")} type="tel" autoComplete="tel" placeholder="(512) 555-0123" disabled={disabled} className={cn(input(!!errors.phone), "pl-9")} />
            </div>
          </Field>
          <Field label="Email" error={errors.email?.message}>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input {...register("email")} type="email" autoComplete="email" disabled={disabled} className={cn(input(!!errors.email), "pl-9")} />
            </div>
          </Field>
        </div>
      </Card>

      {pickup ? (
        <Card title="Pick up at our warehouse" icon={Store}>
          <p className="text-sm text-muted-foreground">
            {storeAddress ?? "We'll text you the pickup address when your order is ready."}
            {storeHours ? <><br />Hours: {storeHours}</> : null}
          </p>
        </Card>
      ) : (
        <Card title="Delivery address" icon={MapPin}>
          <div className="grid gap-4 sm:grid-cols-6">
            <Field label="Street address" error={errors.address?.message} className="sm:col-span-4">
              <input {...register("address")} autoComplete="address-line1" placeholder="1200 Congress Ave" disabled={disabled} className={input(!!errors.address)} />
            </Field>
            <Field label="Suite / unit" optional className="sm:col-span-2">
              <input {...register("apartment")} autoComplete="address-line2" placeholder="Suite 100" disabled={disabled} className={input(false)} />
            </Field>
            <Field label="City" error={errors.city?.message} className="sm:col-span-3">
              <input {...register("city")} autoComplete="address-level2" placeholder="Austin" disabled={disabled} className={input(!!errors.city)} />
            </Field>
            <Field label="State" error={errors.state?.message} className="sm:col-span-1">
              <select {...register("state")} autoComplete="address-level1" disabled={disabled} className={input(!!errors.state)}>
                {US_STATES.map(([code]) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="ZIP code" error={errors.postalCode?.message} className="sm:col-span-2">
              <input {...register("postalCode")} inputMode="numeric" autoComplete="postal-code" placeholder="78701" disabled={disabled} className={input(!!errors.postalCode)} />
            </Field>
          </div>
        </Card>
      )}

      <Card title="Delivery notes" icon={Truck} optional>
        <textarea
          {...register("notes")}
          rows={3}
          disabled={disabled}
          placeholder="Receiving hours, dock / back door, gate code, who to ask for…"
          className={cn(input(false), "h-auto resize-none py-2.5")}
        />
      </Card>
    </form>
  );
}

function Card({
  title,
  icon: Icon,
  optional,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-xs)]">
      <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-foreground">
        <span className="grid size-8 place-items-center rounded-full bg-brand-soft text-primary">
          <Icon className="size-4" />
        </span>
        {title}
        {optional && <span className="text-xs font-normal text-muted-foreground">(optional)</span>}
      </h2>
      {children}
    </section>
  );
}

function Field({
  label,
  error,
  optional,
  className,
  children,
}: {
  label: string;
  error?: string | undefined;
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-sm font-medium text-foreground">
        {label}
        {optional && <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span>}
      </span>
      {children}
      {error && <span className="text-xs text-destructive">{error}</span>}
    </label>
  );
}

function input(hasError: boolean) {
  return cn(
    "h-11 w-full rounded-xl border bg-background px-3 text-sm text-foreground outline-none transition-colors",
    "placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60",
    hasError ? "border-destructive" : "border-border",
  );
}
