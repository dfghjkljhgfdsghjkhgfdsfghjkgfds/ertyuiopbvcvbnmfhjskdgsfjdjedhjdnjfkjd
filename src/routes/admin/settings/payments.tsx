import { createFileRoute } from "@tanstack/react-router";
import { PlugZap } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
  {
    title: "Cash on Delivery",
    description: "Orders are confirmed immediately and paid at the door.",
    fields: [
      {
        key: "payments.cod.enabled",
        label: "Offer Cash on Delivery",
        type: "switch",
        get: (c) => c.payments.cod.enabled,
        wide: true,
      },
      {
        key: "payments.cod.label",
        label: "Name at checkout",
        type: "text",
        get: (c) => c.payments.cod.label,
        showIf: "payments.cod.enabled",
      },
      {
        key: "payments.cod.description",
        label: "Description",
        type: "text",
        get: (c) => c.payments.cod.description,
        showIf: "payments.cod.enabled",
      },
    ],
  },
  {
    title: "Bank Transfer",
    description:
      'Orders are placed as "Awaiting payment". Mark them Confirmed from the Orders page once the money arrives.',
    fields: [
      {
        key: "payments.bankTransfer.enabled",
        label: "Offer Bank Transfer",
        type: "switch",
        get: (c) => c.payments.bankTransfer.enabled,
        wide: true,
      },
      {
        key: "payments.bankTransfer.label",
        label: "Name at checkout",
        type: "text",
        get: (c) => c.payments.bankTransfer.label,
        showIf: "payments.bankTransfer.enabled",
      },
      {
        key: "payments.bankTransfer.description",
        label: "Description",
        type: "text",
        get: (c) => c.payments.bankTransfer.description,
        showIf: "payments.bankTransfer.enabled",
      },
      {
        key: "payments.bankTransfer.instructions",
        label: "Payment instructions",
        type: "textarea",
        get: (c) => c.payments.bankTransfer.instructions,
        placeholder: "Bank: Nabil Bank\nAccount name: Battery Mandu Pvt. Ltd.\nAccount no: 0000000000",
        help: "Shown to the customer at checkout and on the order confirmation page.",
        showIf: "payments.bankTransfer.enabled",
      },
    ],
  },
];

const GATEWAYS = ["eSewa", "Khalti", "ConnectIPS", "Card payments"];

export const Route = createFileRoute("/admin/settings/payments")({
  head: () => ({ meta: [{ title: "Payment Settings — Battery Mandu Admin" }] }),
  component: function PaymentSettingsPage() {
    return (
      <div>
        <AdminPageHeader
          title="Store Settings"
          description="Payment methods offered at checkout."
        />
        <SettingsTabs />
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4 text-sm">
          <PlugZap className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p className="text-muted-foreground">
            <span className="font-semibold text-foreground">Online gateways</span> (
            {GATEWAYS.join(", ")}) need a merchant account and a server integration before they can
            take real payments, so they can't be switched on here yet. Customers see them as “Coming
            soon”.
          </p>
        </div>
        <SettingsForm sections={SECTIONS} />
      </div>
    );
  },
});
