import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Check, Home, Briefcase, Pencil, Phone, Mail, Plus, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { listMyAddresses, type SavedAddress } from "@/lib/delivery-fn";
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

export const checkoutFormSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => PHONE.test(v.replace(/[\s()-]/g, "")),
      "Enter a valid Nepal phone number (e.g. 98XXXXXXXX)",
    ),
  email: z.string().trim().email("Please enter a valid email address"),
  notes: z.string().max(500).optional(),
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
  notes: "",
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
    notes: "",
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
    if (preferred) {
      setSelectedId(preferred.id);
      setMode("saved");
      reset({ ...fromSaved(preferred, defaultContact), notes: "" });
    }
  }, [isFetched, saved, reset, defaultContact]);

  // Re-quote delivery whenever the destination changes.
  React.useEffect(() => {
    onDestinationChange?.(null);
  }, [onDestinationChange]);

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
      notes: form.getValues("notes") ?? "",
    });
  }

  const showForm = mode !== "saved";
  const notesValue = watch("notes");

  return (
    <form
      ref={formRef as React.RefObject<HTMLFormElement>}
      onSubmit={handleSubmit((values) => {
        onValidSubmit(values, {
          savedAddressId: null,
          editingAddressId: null,
        });
      })}
      noValidate
      aria-label="Contact information"
    >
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
