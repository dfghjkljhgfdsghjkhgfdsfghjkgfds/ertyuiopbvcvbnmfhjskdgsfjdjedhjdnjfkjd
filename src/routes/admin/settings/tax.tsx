import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
  {
    title: "Tax",
    description:
      "When prices already include tax, nothing extra is added at checkout. Otherwise the rate below is added on top of the (discounted) subtotal.",
    fields: [
      {
        key: "tax.pricesIncludeTax",
        label: "Product prices include tax",
        type: "switch",
        get: (c) => c.tax.pricesIncludeTax,
        help: 'Shows "Inclusive of all taxes" on product pages.',
        wide: true,
      },
      {
        key: "tax.label",
        label: "Tax name",
        type: "text",
        get: (c) => c.tax.label,
        placeholder: "Sales tax",
      },
      {
        key: "tax.defaultRate",
        label: "Tax rate",
        type: "percent",
        nullable: true,
        get: (c) => c.tax.defaultRate,
        placeholder: "8.25",
        help: "Texas: 6.25% state + up to 2% local (max 8.25%). Blank = no tax. Customers marked Tax exempt in Users never pay tax.",
      },
      {
        key: "tax.registrationNumber",
        label: "Texas sales tax permit no.",
        help: "Printed on invoices.",
        type: "text",
        get: (c) => c.tax.registrationNumber,
      },
    ],
  },
];

export const Route = createFileRoute("/admin/settings/tax")({
  head: () => ({ meta: [{ title: "Tax Settings — ADS Wholesaler Admin" }] }),
  component: function TaxSettingsPage() {
    return (
      <div>
        <AdminPageHeader title="Store Settings" description="Sales tax added at checkout. Most groceries are tax-free in Texas — check with the Texas Comptroller which of your items are taxable." />
        <SettingsTabs />
        <SettingsForm sections={SECTIONS} />
      </div>
    );
  },
});
