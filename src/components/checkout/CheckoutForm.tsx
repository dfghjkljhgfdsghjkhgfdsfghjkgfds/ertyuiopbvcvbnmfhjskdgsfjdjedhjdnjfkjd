import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Check, Home, Briefcase, MapPin, Pencil, Phone, Mail, Plus, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { listMyAddresses, type SavedAddress } from "@/lib/delivery-fn";
import { LocationFields, type LocationValue } from "@/components/location/LocationFields";
import type { Destination } from "@/lib/fulfilment";

/**
 * CHECKOUT FORM — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Contact + structured Nepal delivery address:
 *   Name · Phone · Email
 *   Province → District (only that province's) → Municipality (only that
 *   district's) → Ward → Full address (tole / street / house) → Landmark
 *
 * Returning customers see their saved addresses ("Home", "Office"…) and can
 * use one with a single tap, edit it, or add a new one. New / edited details
 * can be saved to the address book with the order.
 *
 * The form doesn't submit itself — the page's "Place Order" button triggers it.
 */

const PHONE = /^(\+?977[\s-]?)?(9[6-8]\d{8}|0?\d{1,2}[\s-]?\d{6,7})$/;

export const checkoutFormSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
    phone: z
      .string()
      .trim()
      .refine(
        (v) => PHONE.test(v.replace(/[\s()-]/g, "")),
        "Enter a valid Nepal phone number (e.g. 98XXXXXXXX)",
      ),
    email: z.string().trim().email("Please enter a valid email address"),
    provinceId: z.string().min(1, "Please select a province"),
    districtId: z.string().min(1, "Please select a district"),
    areaId: z.string().nullable(),
    areaName: z.string(),
    ward: z
      .string()
      .trim()
      .max(10)
      .refine((v) => v === "" || /^\d{1,2}$/.test(v), "Ward must be a number"),
    address: z
      .string()
      .trim()
      .min(3, "Please enter your full address (tole, street, house no.)")
      .max(300),
    landmark: z.string().trim().max(160),
    notes: z.string().max(500).optional(),
    label: z.string().trim().max(30),
    saveAddress: z.boolean(),
    makeDefault: z.boolean(),
  })
  .refine((v) => !!v.areaId || v.areaName.trim().length > 1, {
    path: ["areaName"],
    message: "Please choose or enter your municipality / area",
  });

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

export type CheckoutSubmitMeta = {
  /** Saved address used as-is (null = new or edited details) */
  savedAddressId: string | null;
  /** Saved address being edited — update it in the address book */
  editingAddressId: string | null;
};

type CheckoutFormProps = {
  onValidSubmit: (values: CheckoutFormValues, meta: CheckoutSubmitMeta) => void;
  formRef?: React.RefObject<HTMLFormElement | null>;
  disabled?: boolean;
  /** Called whenever the delivery destination changes (to re-quote shipping) */
  onDestinationChange?: (destination: Destination | null) => void;
  defaultContact?: { name?: string; email?: string; phone?: string | null };
};

const BLANK = (contact: CheckoutFormProps["defaultContact"]): CheckoutFormValues => ({
  fullName: contact?.name ?? "",
  phone: contact?.phone ?? "",
  email: contact?.email ?? "",
  provinceId: "",
  districtId: "",
  areaId: null,
  areaName: "",
  ward: "",
  address: "",
  landmark: "",
  notes: "",
  label: "Home",
  saveAddress: true,
  makeDefault: false,
});

function fromSaved(
  a: SavedAddress,
  contact: CheckoutFormProps["defaultContact"],
): CheckoutFormValues {
  return {
    ...BLANK(contact),
    fullName: a.fullName,
    phone: a.phone,
    email: a.email ?? contact?.email ?? "",
    provinceId: a.provinceId ?? "",
    districtId: a.districtId ?? "",
    areaId: a.areaId,
    areaName: a.areaId ? "" : a.area,
    ward: a.ward ?? "",
    address: a.address,
    landmark: a.landmark ?? "",
    label: a.label ?? "Home",
    saveAddress: false,
    makeDefault: a.isDefault,
  };
}

export function CheckoutForm({
  onValidSubmit,
  formRef,
  disabled = false,
  onDestinationChange,
  defaultContact,
}: CheckoutFormProps) {
  const qc = useQueryClient();
  const { data: saved = [], isFetched } = useQuery({
    queryKey: ["my-addresses"],
    queryFn: () => listMyAddresses(),
  });

  // "saved" = using a saved address card · "new" / "edit" = the full form
  const [mode, setMode] = React.useState<"saved" | "new" | "edit">("new");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: BLANK(defaultContact),
  });
  const { register, handleSubmit, formState, watch, setValue, reset } = form;
  const errors = formState.errors;

  // First load: preselect the default saved address ("use previous details").
  const initialised = React.useRef(false);
  React.useEffect(() => {
    if (!isFetched || initialised.current) return;
    initialised.current = true;
    const preferred = saved.find((a) => a.isDefault) ?? saved[0];
    if (preferred && preferred.districtId) {
      setSelectedId(preferred.id);
      setMode("saved");
      reset({ ...fromSaved(preferred, defaultContact), notes: "" });
    }
  }, [isFetched, saved, reset, defaultContact]);

  // Re-quote delivery whenever the destination changes.
  const provinceId = watch("provinceId");
  const districtId = watch("districtId");
  const areaId = watch("areaId");
  React.useEffect(() => {
    onDestinationChange?.(districtId ? { provinceId, districtId, areaId } : null);
  }, [provinceId, districtId, areaId, onDestinationChange]);

  const location: LocationValue = {
    provinceId,
    districtId,
    areaId,
    areaName: watch("areaName"),
  };

  function pickSaved(a: SavedAddress) {
    setSelectedId(a.id);
    setMode("saved");
    reset({ ...fromSaved(a, defaultContact), notes: form.getValues("notes") ?? "" });
  }

  function addNew() {
    setSelectedId(null);
    setMode("new");
    reset({ ...BLANK(defaultContact), notes: form.getValues("notes") ?? "" });
  }

  function edit(a: SavedAddress) {
    setSelectedId(a.id);
    setMode("edit");
    reset({
      ...fromSaved(a, defaultContact),
      saveAddress: true,
      notes: form.getValues("notes") ?? "",
    });
  }

  const showForm = mode !== "saved";

  return (
    <form
      ref={formRef as React.RefObject<HTMLFormElement>}
      onSubmit={handleSubmit((values) => {
        onValidSubmit(values, {
          savedAddressId: mode === "saved" ? selectedId : null,
          editingAddressId: mode === "edit" ? selectedId : null,
        });
        if (values.saveAddress) void qc.invalidateQueries({ queryKey: ["my-addresses"] });
      })}
      noValidate
      aria-label="Delivery address and contact information"
    >
      {/* ── Saved addresses ──────────────────────────────────────────── */}
      {saved.length > 0 && (
        <FormSection
          title="Deliver to"
          hint="Use previous delivery details or add a new address"
          icon={<MapPin className="size-4 text-primary" />}
        >
          <div className="grid gap-2.5">
            {saved.map((a) => {
              const active = selectedId === a.id;
              return (
                <div
                  key={a.id}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border p-3 transition-colors",
                    active ? "border-primary bg-primary/5" : "border-border",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => pickSaved(a)}
                    disabled={disabled}
                    aria-pressed={active && mode === "saved"}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <span
                      className={cn(
                        "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/40",
                      )}
                    >
                      {active && <Check className="size-3" />}
                    </span>
                    <span className="min-w-0 text-sm">
                      <span className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                        {a.fullName}
                        {a.label && (
                          <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                            {/office|work/i.test(a.label) ? (
                              <Briefcase className="size-3" />
                            ) : (
                              <Home className="size-3" />
                            )}
                            {a.label}
                          </span>
                        )}
                        {a.isDefault && (
                          <span className="text-[10px] font-semibold text-primary">DEFAULT</span>
                        )}
                        <span className="font-normal text-muted-foreground">{a.phone}</span>
                      </span>
                      <span className="mt-0.5 block text-muted-foreground">
                        {[a.address, a.ward && `Ward ${a.ward}`, a.area, a.district, a.province]
                          .filter(Boolean)
                          .join(", ")}
                        {a.landmark && ` (near ${a.landmark})`}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => edit(a)}
                    disabled={disabled}
                    className="flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <Pencil className="size-3" /> Edit
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={addNew}
              disabled={disabled}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg border border-dashed py-2.5 text-sm font-semibold",
                mode === "new"
                  ? "border-primary text-primary"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              <Plus className="size-4" /> Add a new address
            </button>
          </div>
        </FormSection>
      )}

      {showForm && (
        <>
          {/* ── Contact ─────────────────────────────────────────────── */}
          <FormSection
            title={mode === "edit" ? "Edit address" : "Contact details"}
            icon={<User className="size-4 text-primary" />}
            className={saved.length > 0 ? "mt-6" : undefined}
          >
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

          {/* ── Delivery address (stepwise) ─────────────────────────── */}
          <FormSection
            title="Delivery Address"
            icon={<MapPin className="size-4 text-primary" />}
            className="mt-6"
          >
            <LocationFields
              value={location}
              disabled={disabled}
              onChange={(v) => {
                setValue("provinceId", v.provinceId, { shouldValidate: formState.isSubmitted });
                setValue("districtId", v.districtId, { shouldValidate: formState.isSubmitted });
                setValue("areaId", v.areaId);
                setValue("areaName", v.areaName, { shouldValidate: formState.isSubmitted });
              }}
              errors={{
                provinceId: errors.provinceId?.message,
                districtId: errors.districtId?.message,
                area: errors.areaName?.message,
              }}
            />
            {districtId && (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[120px_1fr]">
                <FormField label="Ward No." error={errors.ward?.message} hint="Optional">
                  <input
                    {...register("ward")}
                    inputMode="numeric"
                    placeholder="e.g. 10"
                    disabled={disabled}
                    className={inputCn(!!errors.ward, disabled)}
                  />
                </FormField>
                <FormField label="Full Address" error={errors.address?.message} required>
                  <input
                    {...register("address")}
                    autoComplete="street-address"
                    placeholder="Tole / street / house no. — e.g. Maitidevi, House 21"
                    disabled={disabled}
                    className={inputCn(!!errors.address, disabled)}
                  />
                </FormField>
                <FormField
                  label="Landmark"
                  error={errors.landmark?.message}
                  hint="Optional"
                  className="sm:col-span-2"
                >
                  <input
                    {...register("landmark")}
                    placeholder="e.g. Near Maitidevi Temple"
                    disabled={disabled}
                    className={inputCn(false, disabled)}
                  />
                </FormField>
              </div>
            )}

            {/* Address book */}
            <div className="mt-4 space-y-3 rounded-lg bg-muted/40 p-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  {...register("saveAddress")}
                  disabled={disabled}
                  className="size-4 accent-primary"
                />
                {mode === "edit" ? "Update this saved address" : "Save this address for next time"}
              </label>
              {watch("saveAddress") && (
                <div className="flex flex-wrap items-center gap-2">
                  {["Home", "Office", "Other"].map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setValue("label", l)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-semibold",
                        watch("label") === l
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border",
                      )}
                    >
                      {l}
                    </button>
                  ))}
                  <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      {...register("makeDefault")}
                      className="size-3.5 accent-primary"
                    />
                    Make default
                  </label>
                </div>
              )}
            </div>
          </FormSection>
        </>
      )}

      {/* ── Order Notes ──────────────────────────────────────────────── */}
      <FormSection title="Order Notes" className="mt-6" hint="Optional">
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

// ─── Sub-components ───────────────────────────────────────────────────────────

type FormSectionProps = {
  title: string;
  hint?: string;
  icon?: React.ReactNode;
  className?: string | undefined;
  children: React.ReactNode;
};

function FormSection({ title, hint, icon, className, children }: FormSectionProps) {
  return (
    <section className={cn("rounded-xl border border-border bg-card p-5", className)}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {icon}
        <h2 className="text-base font-bold text-foreground">{title}</h2>
        {hint && <span className="text-xs text-muted-foreground">({hint})</span>}
      </div>
      {children}
    </section>
  );
}

type FormFieldProps = {
  label: string;
  error?: string | undefined;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
};

function FormField({ label, error, hint, required, className, children }: FormFieldProps) {
  const id = React.useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
        {required && (
          <span className="ml-0.5 text-destructive" aria-hidden="true">
            *
          </span>
        )}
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

function inputCn(hasError: boolean, disabled: boolean): string {
  return cn(
    "h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground",
    "placeholder:text-muted-foreground transition-colors duration-150",
    "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0 focus:border-primary/50",
    hasError
      ? "border-destructive focus:ring-destructive/40"
      : "border-input hover:border-primary/30",
    disabled && "cursor-not-allowed opacity-50 bg-muted",
  );
}
