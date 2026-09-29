import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { User, Phone, Mail, MapPin, Building2, Globe } from "lucide-react";

/**
 * CHECKOUT FORM — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Collects shipping address + contact information.
 * Uses react-hook-form + Zod for validation.
 *
 * The form does NOT submit itself — it exposes ref/onSubmit for the parent
 * checkout page to trigger via an external "Place Order" button.
 *
 * Fields:
 *   Customer: Full Name, Phone, Email
 *   Address:  Address Line 1, Apartment/Unit, City, State, Postal Code, Country
 *   Optional: Order Notes
 */

// ─── Validation schema (mirrors shippingAddressSchema in checkout.ts) ─────────

export const checkoutFormSchema = z.object({
  fullName:   z.string().min(2,  "Full name must be at least 2 characters"),
  phone:      z.string()
                .min(7,  "Phone number must be at least 7 digits")
                .regex(/^[+\d\s()-]+$/, "Please enter a valid phone number"),
  email:      z.string().email("Please enter a valid email address"),
  address:    z.string().min(5,  "Please enter your street address"),
  apartment:  z.string().optional(),
  city:       z.string().min(2,  "City is required"),
  state:      z.string().min(2,  "State / Province is required"),
  postalCode: z.string().min(2,  "Postal code is required"),
  country:    z.string().min(2,  "Country is required"),
  notes:      z.string().optional(),
});

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

// ─── Component ────────────────────────────────────────────────────────────────

type CheckoutFormProps = {
  /** Called with validated values when the parent triggers form submission */
  onValidSubmit: (values: CheckoutFormValues) => void;
  /** Expose form's handleSubmit so parent button can trigger it */
  formRef?: React.RefObject<HTMLFormElement | null>;
  /** Disable all fields while an order is being placed */
  disabled?: boolean;
  /** Pre-fill values (e.g. from saved address) */
  defaultValues?: Partial<CheckoutFormValues>;
};

export function CheckoutForm({
  onValidSubmit,
  formRef,
  disabled = false,
  defaultValues,
}: CheckoutFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      country: "Nepal",    // LightMart default
      ...defaultValues,
    },
  });

  return (
    <form
      ref={formRef as React.RefObject<HTMLFormElement>}
      onSubmit={handleSubmit(onValidSubmit)}
      noValidate
      aria-label="Shipping and contact information"
    >
      {/* ── Customer Information ─────────────────────────────────────── */}
      <FormSection title="Customer Information" icon={<User className="size-4 text-primary" />}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Full Name"
            error={errors.fullName?.message}
            required
          >
            <input
              {...register("fullName")}
              type="text"
              autoComplete="name"
              placeholder="John Doe"
              disabled={disabled}
              className={inputCn(!!errors.fullName, disabled)}
            />
          </FormField>

          <FormField
            label="Phone Number"
            error={errors.phone?.message}
            required
          >
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                {...register("phone")}
                type="tel"
                autoComplete="tel"
                placeholder="+977 98xxxxxxxx"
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
                placeholder="john@example.com"
                disabled={disabled}
                className={cn(inputCn(!!errors.email, disabled), "pl-10")}
              />
            </div>
          </FormField>
        </div>
      </FormSection>

      {/* ── Delivery Address ─────────────────────────────────────────── */}
      <FormSection
        title="Delivery Address"
        icon={<MapPin className="size-4 text-primary" />}
        className="mt-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Street address — full width */}
          <FormField
            label="Street Address"
            error={errors.address?.message}
            required
            className="sm:col-span-2"
          >
            <input
              {...register("address")}
              type="text"
              autoComplete="street-address"
              placeholder="House no., street name"
              disabled={disabled}
              className={inputCn(!!errors.address, disabled)}
            />
          </FormField>

          {/* Apartment — full width */}
          <FormField
            label="Apartment / Unit / Floor"
            error={errors.apartment?.message}
            hint="Optional"
            className="sm:col-span-2"
          >
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                {...register("apartment")}
                type="text"
                autoComplete="address-line2"
                placeholder="Apt 4B, Floor 2, etc."
                disabled={disabled}
                className={cn(inputCn(false, disabled), "pl-10")}
              />
            </div>
          </FormField>

          {/* City */}
          <FormField label="City" error={errors.city?.message} required>
            <input
              {...register("city")}
              type="text"
              autoComplete="address-level2"
              placeholder="Kathmandu"
              disabled={disabled}
              className={inputCn(!!errors.city, disabled)}
            />
          </FormField>

          {/* State / Province */}
          <FormField
            label="State / Province"
            error={errors.state?.message}
            required
          >
            <input
              {...register("state")}
              type="text"
              autoComplete="address-level1"
              placeholder="Bagmati"
              disabled={disabled}
              className={inputCn(!!errors.state, disabled)}
            />
          </FormField>

          {/* Postal code */}
          <FormField
            label="Postal Code"
            error={errors.postalCode?.message}
            required
          >
            <input
              {...register("postalCode")}
              type="text"
              autoComplete="postal-code"
              placeholder="44600"
              disabled={disabled}
              className={inputCn(!!errors.postalCode, disabled)}
            />
          </FormField>

          {/* Country */}
          <FormField label="Country" error={errors.country?.message} required>
            <div className="relative">
              <Globe className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                {...register("country")}
                type="text"
                autoComplete="country-name"
                placeholder="Nepal"
                disabled={disabled}
                className={cn(inputCn(!!errors.country, disabled), "pl-10")}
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
            placeholder="Special instructions, landmarks, or anything we should know…"
            disabled={disabled}
            className={cn(
              inputCn(false, disabled),
              "h-auto resize-none py-2.5 leading-relaxed",
            )}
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
  className?: string;
  children: React.ReactNode;
};

function FormSection({ title, hint, icon, className, children }: FormSectionProps) {
  return (
    <section className={cn("rounded-xl border border-border bg-card p-5", className)}>
      <div className="mb-4 flex items-center gap-2">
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
        {required && <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>}
        {hint && !required && (
          <span className="ml-1.5 text-xs font-normal text-muted-foreground">({hint})</span>
        )}
      </label>
      {/* Clone the child input and attach the id */}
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

// ─── Input class helper ───────────────────────────────────────────────────────

function inputCn(hasError: boolean, disabled: boolean): string {
  return cn(
    "h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground",
    "placeholder:text-muted-foreground",
    "transition-colors duration-150",
    "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0 focus:border-primary/50",
    hasError
      ? "border-destructive focus:ring-destructive/40"
      : "border-input hover:border-primary/30",
    disabled && "cursor-not-allowed opacity-50 bg-muted",
  );
}
