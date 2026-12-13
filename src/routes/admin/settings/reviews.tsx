import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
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
  head: () => ({ meta: [{ title: "Review Settings — ADS Wholesaler Admin" }] }),
  component: function ReviewSettingsPage() {
    return (
      <div>
        <AdminPageHeader title="Store Settings" description="Customer review rules." />
        <SettingsTabs />
        <div className="mb-4 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm">
          <p className="font-semibold text-foreground">Who can review</p>
          <p className="text-muted-foreground">
            Only verified buyers: the customer must be signed in and their order of the product must
            be marked <b>Delivered</b>. Each customer can review a product once.
          </p>
        </div>
        <SettingsForm sections={SECTIONS} />
      </div>
    );
  },
});
