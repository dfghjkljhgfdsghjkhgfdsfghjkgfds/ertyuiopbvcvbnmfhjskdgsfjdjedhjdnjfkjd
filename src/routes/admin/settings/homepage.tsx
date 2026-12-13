import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";
import { TRUST_BAR_ICONS, TRUST_BAR_SLOTS } from "@/config/store";

// One section per trust-bar badge (the strip of service promises on the homepage)
const SECTIONS: SettingsSection[] = TRUST_BAR_SLOTS.map((n) => ({
  title: `Trust bar — badge ${n}`,
  ...(n === 1
    ? { description: "The row of service promises on the homepage (Free Delivery, Easy Returns…)." }
    : {}),
  fields: [
    {
      key: `trustBar.${n}.enabled`,
      label: "Show this badge",
      type: "switch",
      get: (c) => c.display.trustBar[n - 1]?.enabled,
    },
    {
      key: `trustBar.${n}.icon`,
      label: "Icon",
      type: "select",
      get: (c) => c.display.trustBar[n - 1]?.icon,
      options: TRUST_BAR_ICONS.map((i) => ({ value: i.value, label: i.label })),
      showIf: `trustBar.${n}.enabled`,
    },
    {
      key: `trustBar.${n}.title`,
      label: "Title",
      type: "text",
      get: (c) => c.display.trustBar[n - 1]?.title,
      placeholder: "Free Delivery",
      showIf: `trustBar.${n}.enabled`,
    },
    {
      key: `trustBar.${n}.sub`,
      label: "Subtitle",
      type: "text",
      get: (c) => c.display.trustBar[n - 1]?.sub,
      placeholder: "Orders over $500",
      showIf: `trustBar.${n}.enabled`,
    },
  ],
}));

export const Route = createFileRoute("/admin/settings/homepage")({
  head: () => ({ meta: [{ title: "Homepage Settings — ADS Wholesaler Admin" }] }),
  component: HomepageSettingsPage,
});

function HomepageSettingsPage() {
  return (
    <div>
      <AdminPageHeader
        title="Homepage Settings"
        description="Edit the service badges shown on the storefront homepage."
      />
      <SettingsTabs />
      <SettingsForm sections={SECTIONS} />
    </div>
  );
}
