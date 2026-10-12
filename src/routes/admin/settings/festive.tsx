import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
  {
    title: "Festive welcome card",
    description: "Shown once per visit on the storefront. Only the fields you fill in are shown — leave one blank to hide it.",
    fields: [
      {
        key: "display.festiveOverlayEnabled",
        label: "Show the welcome card",
        type: "switch",
        get: (c) => c.display.festiveOverlay.enabled,
        wide: true,
      },
      {
        key: "display.festiveOverlayHeading",
        label: "Heading",
        type: "text",
        get: (c) => c.display.festiveOverlay.heading,
        placeholder: "Celebrate Tihar",
        showIf: "display.festiveOverlayEnabled",
      },
      {
        key: "display.festiveOverlayButtonText",
        label: "Button text",
        type: "text",
        get: (c) => c.display.festiveOverlay.buttonText,
        placeholder: "Shop festive deals",
        showIf: "display.festiveOverlayEnabled",
      },
      {
        key: "display.festiveOverlayDescription",
        label: "Description",
        type: "textarea",
        get: (c) => c.display.festiveOverlay.description,
        showIf: "display.festiveOverlayEnabled",
      },
      {
        key: "display.festiveOverlayImageUrl",
        label: "Image",
        type: "image",
        get: (c) => c.display.festiveOverlay.imageUrl,
        showIf: "display.festiveOverlayEnabled",
        wide: true,
      },
    ],
  },
];

export const Route = createFileRoute("/admin/settings/festive")({
  head: () => ({ meta: [{ title: "Festive Overlay — Battery Mandu Admin" }] }),
  component: FestiveSettingsPage,
});

function FestiveSettingsPage() {
  return (
    <div>
      <AdminPageHeader
        title="Festive Overlay"
        description="The festival welcome card visitors see when they open the store."
      />
      <SettingsTabs />
      <SettingsForm sections={SECTIONS} />
    </div>
  );
}
