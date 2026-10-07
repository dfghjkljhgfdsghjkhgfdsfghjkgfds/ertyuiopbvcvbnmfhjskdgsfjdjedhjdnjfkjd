import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
  {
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
      },
      {
        key: "shipping.freeThreshold",
        label: "Free delivery on orders above (Rs.)",
        type: "number",
        nullable: true,
        get: (c) => c.shipping.freeShippingThreshold,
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
      },
    ],
  },
];

export const Route = createFileRoute("/admin/settings/shipping")({
  head: () => ({ meta: [{ title: "Shipping Settings — LightMart Admin" }] }),
  component: function ShippingSettingsPage() {
    return (
      <div>
        <AdminPageHeader title="Store Settings" description="Delivery fees and delivery times." />
        <SettingsTabs />
        <SettingsForm sections={SECTIONS} />
      </div>
    );
  },
});
