import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPinned, RotateCcw } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
  {
    title: "Delivery estimates",
    description:
      "How “Likely delivered in 2–3 days” is calculated: today + the zone's (or product's) min–max days. If the last day is a non-working day or holiday it moves to the next working day.",
    fields: [
      {
        key: "shipping.cutoffHour",
        label: "Same-day cut-off hour (0–23, store time)",
        type: "number",
        nullable: true,
        get: (c) => c.shipping.cutoffHour,
        help: "Orders at or after this hour start processing the next day. Blank = no cut-off.",
      },
      {
        key: "shipping.estimateDisplay",
        label: "Show the estimate as",
        type: "select",
        get: (c) => c.shipping.estimateDisplay,
        options: [
          { value: "range", label: "Days — “Likely delivered in 2–3 days”" },
          { value: "date", label: "Dates — “Likely delivered by 11 Oct”" },
        ],
      },
      {
        key: "store.timezone",
        label: "Store time zone",
        type: "text",
        get: (c) => c.timezone,
        placeholder: "America/Chicago",
      },
      {
        key: "shipping.nonWorkingDays",
        label: "Non-working days (no dispatch / delivery)",
        type: "weekdays",
        wide: true,
        get: (c) => c.shipping.nonWorkingDays,
        help: "Highlighted days are skipped when counting delivery days.",
      },
      {
        key: "shipping.holidays",
        label: "Holidays (one YYYY-MM-DD date per line)",
        type: "dates",
        get: (c) => c.shipping.holidays,
        placeholder: "2026-10-21\n2026-10-22",
        help: "e.g. Thanksgiving and Christmas closures. Skipped like non-working days.",
      },
    ],
  },
  {
    title: "Delivery charges",
    description:
      "Charges per destination are set on each delivery zone (Standard charge) and can be overridden per product (Custom / Free delivery).",
    fields: [
      {
        key: "shipping.cartRule",
        label: "When a cart has several products",
        type: "select",
        wide: true,
        get: (c) => c.shipping.cartRule,
        options: [
          { value: "highest", label: "Charge once — the highest delivery charge in the cart" },
          { value: "sum", label: "Charge each product line (charges are added up)" },
          { value: "per_item", label: "Charge per unit (charge × quantity, added up)" },
        ],
        help: "Free-delivery products never add a charge.",
      },
      {
        key: "shipping.freeThreshold",
        label: "Free delivery on orders above ($)",
        type: "number",
        nullable: true,
        get: (c) => c.shipping.freeShippingThreshold,
        help: "Blank = no store-wide threshold. A zone can set its own threshold.",
      },
      {
        key: "shipping.showFreeThresholdMessage",
        label: "Show free-delivery threshold on product pages",
        type: "switch",
        wide: true,
        get: (c) => c.shipping.showFreeShippingThresholdMessage ?? false,
        help: "When enabled, customers see Free delivery on orders above & below the delivery charge.",
      },
    ],
  },
  {
    title: "Store pickup",
    description:
      "Lets customers tick “I will pick up at the store” at checkout — no delivery charge and no delivery address needed. The store address and hours from Settings → General are shown to them.",
    fields: [
      {
        key: "shipping.pickupEnabled",
        label: "Offer store pickup at checkout",
        type: "switch",
        get: (c) => c.shipping.pickupEnabled ?? true,
        wide: true,
      },
    ],
  },
];

export const Route = createFileRoute("/admin/settings/shipping")({
  head: () => ({ meta: [{ title: "Shipping Settings — ADS Wholesaler Admin" }] }),
  component: function ShippingSettingsPage() {
    return (
      <div>
        <AdminPageHeader title="Store Settings" description="Delivery times, charges and rules." />
        <SettingsTabs />
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <Link
            to="/admin/delivery-zones"
            className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent/50"
          >
            <MapPinned className="mt-0.5 size-5 text-primary" />
            <span>
              <span className="block text-sm font-semibold">Delivery zones →</span>
              <span className="block text-xs text-muted-foreground">
                Austin Metro, Rest of Texas… — areas covered, delivery days and standard
                charge.
              </span>
            </span>
          </Link>
          <Link
            to="/admin/return-policies"
            className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent/50"
          >
            <RotateCcw className="mt-0.5 size-5 text-primary" />
            <span>
              <span className="block text-sm font-semibold">Return policies →</span>
              <span className="block text-xs text-muted-foreground">
                No Returns, 7 Days, 30 Days… — assign them to categories and products.
              </span>
            </span>
          </Link>
        </div>
        <SettingsForm sections={SECTIONS} />
      </div>
    );
  },
});
