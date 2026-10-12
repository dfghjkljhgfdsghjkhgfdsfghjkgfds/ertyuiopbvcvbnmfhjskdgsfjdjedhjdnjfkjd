/**
 * PRODUCT FORM — Delivery & Shipping · Returns · Warranty & Guarantee · Expiry
 * Every customer-facing promise on the product page is configured here.
 */

import * as React from "react";
import type { UseFormReturn } from "react-hook-form";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { expiryLabel, guaranteeLabel, warrantyLabel, type DurationUnit } from "@/lib/fulfilment";
import type { ProductValues, ZoneRuleValues } from "@/lib/admin/product-schema";

type Form = UseFormReturn<ProductValues>;

export type FulfilmentOptions = {
  zones: {
    id: string;
    name: string;
    isActive: boolean;
    isFallback: boolean;
    minDays: number;
    maxDays: number;
    standardCharge: number;
  }[];
  policies: { id: string; name: string; returnDays: number; isDefault: boolean }[];
};

const input =
  "w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring border-border";

function Choice({
  checked,
  onSelect,
  title,
  description,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={checked}
      className={cn(
        "flex flex-1 flex-col items-start rounded-lg border p-3 text-left transition-colors",
        checked ? "border-primary bg-primary/5" : "border-border hover:bg-accent/50",
      )}
    >
      <span className="text-sm font-semibold">{title}</span>
      <span className="text-xs text-muted-foreground">{description}</span>
    </button>
  );
}

function ErrorText({ msg }: { msg?: string | undefined }) {
  return msg ? <p className="text-xs text-destructive">{msg}</p> : null;
}

// ─── Delivery & Shipping ──────────────────────────────────────────────────────

export function DeliveryTab({
  form,
  options,
}: {
  form: Form;
  options: FulfilmentOptions | undefined;
}) {
  const chargeType = form.watch("shippingChargeType");
  // Standard delivery always follows the zone delivery times
  const deliveryMode = chargeType === "standard" ? "default" : form.watch("deliveryMode");
  const rules = form.watch("zoneRules") ?? [];
  const zones = options?.zones ?? [];
  const errors = form.formState.errors;

  const ruleFor = (zoneId: string): ZoneRuleValues =>
    rules.find((r) => r.zoneId === zoneId) ?? {
      zoneId,
      isAvailable: true,
      minDays: null,
      maxDays: null,
      charge: null,
    };
  const setRule = (zoneId: string, patch: Partial<ZoneRuleValues>) => {
    const next = zones.map((z) =>
      z.id === zoneId ? { ...ruleFor(z.id), ...patch } : ruleFor(z.id),
    );
    form.setValue("zoneRules", next, { shouldDirty: true });
  };
  const num = (s: string) => (s.trim() === "" ? null : Number(s));
  const showZoneTable = true; // Always show zone table for visibility and zone management

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Delivery charge</h3>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Choice
            checked={chargeType === "standard"}
            onSelect={() => {
              form.setValue("shippingChargeType", "standard", { shouldDirty: true });
              form.setValue("deliveryMode", "default", { shouldDirty: true });
            }}
            title="Standard delivery"
            description="Each zone's standard charge (e.g. Kathmandu Valley Rs. 100)."
          />
          <Choice
            checked={chargeType === "custom"}
            onSelect={() => form.setValue("shippingChargeType", "custom", { shouldDirty: true })}
            title="Custom delivery"
            description="Your own charge per zone for this product."
          />
          <Choice
            checked={chargeType === "free"}
            onSelect={() => form.setValue("shippingChargeType", "free", { shouldDirty: true })}
            title="Free delivery"
            description="Rs. 0 everywhere it's delivered."
          />
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Delivery time</h3>
        {chargeType === "standard" ? (
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            Standard delivery uses each zone&apos;s delivery days (Delivery Zones). Choose Custom
            or Free delivery to set different days for this product.
          </p>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Choice
              checked={deliveryMode === "default"}
              onSelect={() => form.setValue("deliveryMode", "default", { shouldDirty: true })}
              title="Use zone delivery times"
              description="As configured in Delivery Zones."
            />
            <Choice
              checked={deliveryMode === "custom"}
              onSelect={() => form.setValue("deliveryMode", "custom", { shouldDirty: true })}
              title="Custom for this product"
              description="Set min–max days per zone below."
            />
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Customers see these days as the delivery window (plus at most a day or two when the
          last day falls on a holiday / non-working day, or the order comes after the cut-off).
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Weight</h3>
        <div className="grid max-w-xl gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold">Weight per unit (kg)</span>
            <input
              type="number"
              step="any"
              min={0}
              {...form.register("weightKg")}
              placeholder="e.g. 0.05 for one bulb"
              className={input}
            />
            <ErrorText msg={errors.weightKg?.message} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold">Whole product / pack weight (kg)</span>
            <input
              type="number"
              step="any"
              min={0}
              {...form.register("packageWeightKg")}
              placeholder="e.g. 10 for a box of 200"
              className={input}
            />
            <ErrorText msg={errors.packageWeightKg?.message} />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">
          Both are shown on the product page. The per-unit weight is also multiplied by the
          quantity the customer picks (e.g. 200 bulbs × 0.05 kg = 10 kg).
        </p>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Per-zone settings</h3>
          <Link to="/admin/delivery-zones" className="text-xs text-primary hover:underline">
            Manage zones →
          </Link>
        </div>
        {zones.length === 0 ? (
          <p className="text-sm text-muted-foreground">No delivery zones configured yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Zone</th>
                  <th className="px-3 py-2 text-left">Delivers here</th>
                  <th className="px-3 py-2 text-left">Min days</th>
                  <th className="px-3 py-2 text-left">Max days</th>
                  <th className="px-3 py-2 text-left">Charge (Rs.)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {zones.map((z) => {
                  const r = ruleFor(z.id);
                  const effCharge =
                    chargeType === "free"
                      ? 0
                      : chargeType === "custom"
                        ? (r.charge ?? z.standardCharge)
                        : z.standardCharge;
                  return (
                    <tr key={z.id} className={cn(!r.isAvailable && "bg-muted/40")}>
                      <td className="px-3 py-2">
                        <span className="font-medium">{z.name}</span>
                        {!z.isActive && (
                          <span className="ml-1 text-xs text-muted-foreground">(inactive)</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={r.isAvailable}
                          onChange={(e) => setRule(z.id, { isAvailable: e.target.checked })}
                          className="size-4 accent-primary"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          disabled={deliveryMode !== "custom" || !r.isAvailable}
                          value={deliveryMode === "custom" ? (r.minDays ?? "") : z.minDays}
                          placeholder={String(z.minDays)}
                          onChange={(e) => setRule(z.id, { minDays: num(e.target.value) })}
                          className={cn(input, "w-20 disabled:opacity-60")}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          disabled={deliveryMode !== "custom" || !r.isAvailable}
                          value={deliveryMode === "custom" ? (r.maxDays ?? "") : z.maxDays}
                          placeholder={String(z.maxDays)}
                          onChange={(e) => setRule(z.id, { maxDays: num(e.target.value) })}
                          className={cn(input, "w-20 disabled:opacity-60")}
                        />
                      </td>
                      <td className="px-3 py-2">
                        {chargeType === "custom" ? (
                          <input
                            type="number"
                            min={0}
                            step="any"
                            disabled={!r.isAvailable}
                            value={r.charge ?? ""}
                            placeholder={`${z.standardCharge} (standard)`}
                            onChange={(e) => setRule(z.id, { charge: num(e.target.value) })}
                            className={cn(input, "w-32 disabled:opacity-60")}
                          />
                        ) : (
                          <span className={cn(effCharge === 0 && "font-semibold text-success")}>
                            {effCharge === 0 ? "Free" : formatPrice(effCharge, storeConfig)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!showZoneTable && (
          <p className="text-xs text-muted-foreground">
            Untick “Delivers here” to stop selling this product to a zone.
          </p>
        )}
        <ErrorText msg={(errors.zoneRules as { message?: string } | undefined)?.message} />
      </section>
    </div>
  );
}

// ─── Returns ──────────────────────────────────────────────────────────────────

export function ReturnsTab({
  form,
  options,
}: {
  form: Form;
  options: FulfilmentOptions | undefined;
}) {
  const mode = form.watch("returnMode");
  const resolution = form.watch("returnResolution") ?? "both";
  const errors = form.formState.errors;
  const policies = options?.policies ?? [];
  const def = policies.find((p) => p.isDefault);
  const setResolution = (r: "refund" | "exchange" | "both") =>
    form.setValue("returnResolution", r, { shouldDirty: true });
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">What can the customer get back?</h3>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Choice
            checked={resolution === "refund"}
            onSelect={() => setResolution("refund")}
            title="Refund"
            description="Money back for the returned item."
          />
          <Choice
            checked={resolution === "exchange"}
            onSelect={() => setResolution("exchange")}
            title="Exchange"
            description="A replacement item (same product / another size or colour)."
          />
          <Choice
            checked={resolution === "both"}
            onSelect={() => setResolution("both")}
            title="Both"
            description="The customer chooses refund or exchange."
          />
        </div>
      </section>

      <h3 className="text-sm font-semibold">Return period</h3>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Choice
          checked={mode === "inherit"}
          onSelect={() => form.setValue("returnMode", "inherit", { shouldDirty: true })}
          title="Use category / store policy"
          description={`Category policy if set, else ${def ? `“${def.name}”` : "the default policy"}.`}
        />
        <Choice
          checked={mode === "policy"}
          onSelect={() => form.setValue("returnMode", "policy", { shouldDirty: true })}
          title="Choose a policy"
          description="No Returns, 7 Days, 30 Days…"
        />
      </div>
      {mode === "custom" && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          This product still uses an old custom return period
          {form.watch("returnCustomDays") != null ? ` (${form.watch("returnCustomDays")} days)` : ""}.
          Custom periods are no longer offered — choose one of the options above. It keeps working
          until you do.
        </p>
      )}
      {mode === "policy" && (
        <label className="flex max-w-md flex-col gap-1">
          <span className="text-xs font-semibold">Return policy</span>
          <select {...form.register("returnPolicyId")} className={input}>
            <option value="">Select…</option>
            {policies.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} {p.returnDays > 0 ? `(${p.returnDays} days)` : "(not returnable)"}
              </option>
            ))}
          </select>
          <ErrorText msg={errors.returnPolicyId?.message} />
        </label>
      )}
      <Link
        to="/admin/return-policies"
        className="inline-block text-xs text-primary hover:underline"
      >
        Manage return policies →
      </Link>
    </div>
  );
}

// ─── Warranty & Guarantee ─────────────────────────────────────────────────────

function DurationFields({
  form,
  durationKey,
  unitKey,
}: {
  form: Form;
  durationKey: "warrantyDuration" | "guaranteeDuration" | "shelfLifeValue";
  unitKey: "warrantyUnit" | "guaranteeUnit" | "shelfLifeUnit";
}) {
  return (
    <div className="flex gap-2">
      <input type="number" min={1} {...form.register(durationKey)} className={cn(input, "w-24")} />
      <select {...form.register(unitKey)} className={cn(input, "w-32")}>
        <option value="days">Days</option>
        <option value="months">Months</option>
        <option value="years">Years</option>
      </select>
    </div>
  );
}

export function WarrantyTab({ form }: { form: Form }) {
  const errors = form.formState.errors;
  const wType = form.watch("warrantyType");
  const gType = form.watch("guaranteeType");
  const wPreview = warrantyLabel(
    wType,
    Number(form.watch("warrantyDuration")) || null,
    (form.watch("warrantyUnit") as DurationUnit | null) ?? null,
  );
  const gPreview = guaranteeLabel(
    gType,
    Number(form.watch("guaranteeDuration")) || null,
    (form.watch("guaranteeUnit") as DurationUnit | null) ?? null,
  );
  // Default the unit so a duration typed alone is valid.
  React.useEffect(() => {
    if (wType !== "none" && !form.getValues("warrantyUnit")) form.setValue("warrantyUnit", "years");
    if (gType !== "none" && !form.getValues("guaranteeUnit"))
      form.setValue("guaranteeUnit", "months");
  }, [wType, gType, form]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-3 rounded-xl border border-border p-4">
        <h3 className="text-sm font-semibold">Warranty</h3>
        <select {...form.register("warrantyType")} className={input}>
          <option value="none">No warranty</option>
          <option value="seller">Seller warranty</option>
          <option value="brand">Brand / manufacturer warranty</option>
          <option value="custom">Custom warranty</option>
        </select>
        {wType !== "none" && (
          <>
            <DurationFields form={form} durationKey="warrantyDuration" unitKey="warrantyUnit" />
            <ErrorText msg={errors.warrantyDuration?.message} />
            <textarea
              rows={3}
              {...form.register("warrantyTerms")}
              placeholder="Terms, e.g. Covers manufacturing defects. Keep the bill for claims."
              className={input}
            />
          </>
        )}
        <p className="text-xs text-muted-foreground">
          Product page shows: <b className="text-foreground">{wPreview ?? "No warranty"}</b>
        </p>
      </section>

      <section className="space-y-3 rounded-xl border border-border p-4">
        <h3 className="text-sm font-semibold">Guarantee</h3>
        <select {...form.register("guaranteeType")} className={input}>
          <option value="none">No guarantee</option>
          <option value="available">Guarantee available</option>
          <option value="custom">Custom guarantee</option>
        </select>
        {gType !== "none" && (
          <>
            <DurationFields form={form} durationKey="guaranteeDuration" unitKey="guaranteeUnit" />
            <ErrorText msg={errors.guaranteeDuration?.message} />
            <textarea
              rows={3}
              {...form.register("guaranteeTerms")}
              placeholder="What's guaranteed, e.g. Replacement if it stops working within the period."
              className={input}
            />
          </>
        )}
        <p className="text-xs text-muted-foreground">
          Product page shows: <b className="text-foreground">{gPreview ?? "nothing"}</b>
        </p>
      </section>
      <p className="text-xs text-muted-foreground lg:col-span-2">
        Warranty and guarantee are separate from the return window (Returns tab). Each order keeps
        the terms that applied when it was placed.
      </p>
    </div>
  );
}

// ─── Expiry ───────────────────────────────────────────────────────────────────

export function ExpiryTab({ form }: { form: Form }) {
  const mode = form.watch("expiryMode");
  const errors = form.formState.errors;
  React.useEffect(() => {
    if (mode === "shelf_life" && !form.getValues("shelfLifeUnit"))
      form.setValue("shelfLifeUnit", "months");
  }, [mode, form]);
  const preview = expiryLabel(
    mode,
    form.watch("expiryDate") || null,
    Number(form.watch("shelfLifeValue")) || null,
    (form.watch("shelfLifeUnit") as DurationUnit | null) ?? null,
  );
  return (
    <div className="max-w-xl space-y-4">
      <p className="text-sm text-muted-foreground">
        For consumables (batteries, chemicals, cosmetics, food…). This is not the warranty.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Choice
          checked={mode === "none"}
          onSelect={() => form.setValue("expiryMode", "none", { shouldDirty: true })}
          title="No expiry"
          description="Nothing is shown."
        />
        <Choice
          checked={mode === "fixed"}
          onSelect={() => form.setValue("expiryMode", "fixed", { shouldDirty: true })}
          title="Fixed date"
          description="Current stock expires on a date."
        />
        <Choice
          checked={mode === "shelf_life"}
          onSelect={() => form.setValue("expiryMode", "shelf_life", { shouldDirty: true })}
          title="Shelf life"
          description="Lasts N days/months from manufacture."
        />
      </div>
      {mode === "fixed" && (
        <label className="flex max-w-xs flex-col gap-1">
          <span className="text-xs font-semibold">Expiry date</span>
          <input type="date" {...form.register("expiryDate")} className={input} />
          <ErrorText msg={errors.expiryDate?.message} />
        </label>
      )}
      {mode === "shelf_life" && (
        <div className="space-y-1">
          <span className="text-xs font-semibold">Shelf life</span>
          <DurationFields form={form} durationKey="shelfLifeValue" unitKey="shelfLifeUnit" />
          <ErrorText msg={errors.shelfLifeValue?.message} />
        </div>
      )}
      {mode !== "none" && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            {...form.register("showExpiry")}
            className="size-4 accent-primary"
          />
          Show on the product page
        </label>
      )}
      {mode !== "none" && (
        <p className="text-xs text-muted-foreground">
          Product page shows: <b className="text-foreground">{preview ?? "—"}</b>
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Batch-level expiry (different dates per stock batch) isn't tracked yet — the date here
        applies to all stock.
      </p>
    </div>
  );
}
