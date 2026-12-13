import { createFileRoute, Link } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
  {
    title: "Return policy",
    description:
      "Shown on the customer's return form (they must accept it). Write one point per line. Leave blank to use the default text.",
    fields: [
      {
        key: "returns.policyText",
        label: "General return policy",
        type: "textarea",
        rows: 5,
        wide: true,
        get: (c) => c.returns.policyText,
      },
    ],
  },
  {
    title: "Refund terms",
    description:
      "Shown on the product page and the return form when the customer chooses a refund.",
    fields: [
      {
        key: "returns.refundTerms",
        label: "Refund terms",
        type: "textarea",
        rows: 4,
        wide: true,
        get: (c) => c.returns.refundTerms,
      },
    ],
  },
  {
    title: "Exchange terms",
    description:
      "Shown on the product page and the return form when the customer chooses an exchange (replacement item).",
    fields: [
      {
        key: "returns.exchangeTerms",
        label: "Exchange terms",
        type: "textarea",
        rows: 5,
        wide: true,
        get: (c) => c.returns.exchangeTerms,
      },
    ],
  },
];

export const Route = createFileRoute("/admin/settings/returns")({
  head: () => ({ meta: [{ title: "Returns & Exchange — ADS Wholesaler Admin" }] }),
  component: function ReturnSettingsPage() {
    return (
      <div>
        <AdminPageHeader
          title="Store Settings"
          description="Return, refund and exchange terms your customers see."
        />
        <SettingsTabs />
        <p className="mb-4 rounded-lg bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
          Return windows, accepted reasons and conditions are set per policy in{" "}
          <Link to="/admin/return-policies" className="font-semibold text-primary hover:underline">
            Return Policies
          </Link>
          . Whether a product offers refund, exchange or both is chosen in its product form →
          Returns.
        </p>
        <SettingsForm sections={SECTIONS} />
      </div>
    );
  },
});
