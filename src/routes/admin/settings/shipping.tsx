<<<<<<< HEAD
import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPinned, RotateCcw } from "lucide-react";
=======
import { createFileRoute } from "@tanstack/react-router";
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
  {
<<<<<<< HEAD
    title: "Delivery estimates",
    description:
      "How “Likely delivered in 2–3 days” is calculated: today → + processing days → + the zone's (or product's) transit days. Non-working days and holidays are skipped.",
    fields: [
      {
        key: "shipping.processingDays",
        label: "Processing time (days to pack & dispatch)",
        type: "number",
        get: (c) => c.shipping.processingDays,
        help: "Products can override this in their Delivery & Shipping tab.",
      },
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
        placeholder: "Asia/Kathmandu",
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
        help: "e.g. Dashain and Tihar closures. Skipped like non-working days.",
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
=======
    title: "Shipping charges",
    description:
      "Applied to every order at checkout. Products marked “Free shipping” are never charged.",
    fields: [
      {
        key: "shipping.defaultCost",
        label: "Standard delivery fee (Rs.)",
        type: "number",
        nullable: true,
        get: (c) => c.shipping.defaultShippingCost,
        help: "Blank = shipping is free on every order.",
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
      },
      {
        key: "shipping.freeThreshold",
        label: "Free delivery on orders above (Rs.)",
        type: "number",
        nullable: true,
        get: (c) => c.shipping.freeShippingThreshold,
<<<<<<< HEAD
        help: "Blank = no store-wide threshold. A zone can set its own threshold.",
=======
        help: "Blank = no free-delivery threshold.",
      },
    ],
  },
  {
    title: "Delivery promise",
    description: "Drives the “Delivery by <date>” line on product pages.",
    fields: [
      {
        key: "shipping.deliveryMinDays",
        label: "Fastest delivery (days)",
        type: "number",
        get: (c) => c.shipping.deliveryMinDays,
      },
      {
        key: "shipping.deliveryMaxDays",
        label: "Slowest delivery (days)",
        type: "number",
        get: (c) => c.shipping.deliveryMaxDays,
      },
      {
        key: "shipping.returnDays",
        label: "Return window (days)",
        type: "number",
        get: (c) => c.shipping.returnDays,
        help: "0 hides the return badge on product pages.",
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
      },
    ],
  },
];

export const Route = createFileRoute("/admin/settings/shipping")({
  head: () => ({ meta: [{ title: "Shipping Settings — LightMart Admin" }] }),
  component: function ShippingSettingsPage() {
    return (
      <div>
<<<<<<< HEAD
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
                Kathmandu Valley, Outside Valley… — areas covered, delivery days and standard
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
=======
        <AdminPageHeader title="Store Settings" description="Delivery fees and delivery times." />
        <SettingsTabs />
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
        <SettingsForm sections={SECTIONS} />
      </div>
    );
  },
});
