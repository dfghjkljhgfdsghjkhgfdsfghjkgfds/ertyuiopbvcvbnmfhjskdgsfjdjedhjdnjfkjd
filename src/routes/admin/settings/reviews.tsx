import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
  {
    title: "Who can review",
    fields: [
      {
        key: "reviews.requireLogin",
        label: "Customers must be signed in",
        type: "switch",
        get: (c) => c.reviews.requireLogin,
        help: "Recommended — reviews no longer collect an email address.",
      },
      {
        key: "reviews.requirePurchase",
        label: "Only verified buyers",
        type: "switch",
        get: (c) => c.reviews.requirePurchase,
        help: "Only customers who ordered the product can review it.",
      },
      {
        key: "reviews.autoApprove",
        label: "Publish reviews immediately",
        type: "switch",
        get: (c) => c.reviews.autoApprove,
        help: "Off = every review waits in Admin → Reviews for approval.",
      },
    ],
  },
  {
    title: "Review photos",
    fields: [
      {
        key: "reviews.allowPhotos",
        label: "Allow customers to upload photos",
        type: "switch",
        get: (c) => c.reviews.allowPhotos,
      },
      {
        key: "reviews.maxPhotos",
        label: "Maximum photos per review",
        type: "number",
        showIf: "reviews.allowPhotos",
        get: (c) => c.reviews.maxPhotos,
        help: "JPG, PNG or WEBP, up to 5 MB each.",
      },
    ],
  },
];

export const Route = createFileRoute("/admin/settings/reviews")({
  head: () => ({ meta: [{ title: "Review Settings — LightMart Admin" }] }),
  component: function ReviewSettingsPage() {
    return (
      <div>
        <AdminPageHeader title="Store Settings" description="Customer review rules." />
        <SettingsTabs />
        <SettingsForm sections={SECTIONS} />
      </div>
    );
  },
});
