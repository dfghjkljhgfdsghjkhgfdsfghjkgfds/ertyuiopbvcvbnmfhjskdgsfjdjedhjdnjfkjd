import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail, MapPin, Phone, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Destination } from "@/lib/fulfilment";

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
export type CheckoutSubmitMeta = {
  savedAddressId: string | null;
  editingAddressId: string | null;
};

type CheckoutFormProps = {
  onValidSubmit: (values: CheckoutFormValues, meta: CheckoutSubmitMeta) => void;
  formRef?: React.RefObject<HTMLFormElement | null>;
  disabled?: boolean;
  onDestinationChange?: (destination: Destination | null) => void;
  defaultContact?: { name?: string; email?: string; phone?: string | null };
};

export function CheckoutForm({
  onValidSubmit,
  formRef,
  disabled = false,
  onDestinationChange,
  defaultContact,
}: CheckoutFormProps) {
  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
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
  const city = watch("city");

  React.useEffect(() => {
    const value = city?.trim();
    onDestinationChange?.(value && value.length >= 2 ? { city: value } : null);
  }, [city, onDestinationChange]);

  return (
    <form
      ref={formRef as React.RefObject<HTMLFormElement>}
      onSubmit={handleSubmit((values) =>
        onValidSubmit(values, { savedAddressId: null, editingAddressId: null }),
      )}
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="City / Area" error={errors.city?.message} required>
            <input
              {...register("city")}
              autoComplete="address-level2"
              placeholder="e.g. Kathmandu, Pokhara"
              disabled={disabled}
              className={inputCn(!!errors.city, disabled)}
            />
          </FormField>
          <FormField label="Ward Number" error={errors.ward?.message} hint="Optional">
            <input
              {...register("ward")}
              placeholder="e.g. 10"
              disabled={disabled}
              className={inputCn(!!errors.ward, disabled)}
            />
          </FormField>
          <FormField
            label="Full Address"
            error={errors.address?.message}
            required
            className="sm:col-span-2"
          >
            <textarea
              {...register("address")}
              rows={3}
              autoComplete="street-address"
              placeholder="Tole, street, house/building name"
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
        <p className="mt-3 text-xs text-muted-foreground">
          No province or district selection needed. Enter the address where the rider can reach you.
        </p>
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
