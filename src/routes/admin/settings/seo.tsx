import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
  {
    title: "Search engine defaults",
    description:
      "Used on the homepage and any page without its own SEO fields. Products, categories and brands can override these in their own SEO tab.",
    fields: [
      {
        key: "seo.metaTitle",
        label: "Meta title",
        type: "text",
        get: (c) => c.seo.metaTitle,
        help: "Aim for 50–60 characters.",
        wide: true,
      },
      {
        key: "seo.metaDescription",
        label: "Meta description",
        type: "textarea",
        get: (c) => c.seo.metaDescription,
        help: "Aim for 140–160 characters — shown under your link in Google.",
      },
      {
        key: "seo.keywords",
        label: "Keywords",
        type: "textarea",
        get: (c) => c.seo.keywords,
        placeholder: "wholesale grocery texas, restaurant supply, …",
      },
    ],
  },
  {
    title: "Social sharing",
    fields: [
      {
        key: "seo.ogImageUrl",
        label: "Default share image",
        type: "image",
        get: (c) => c.seo.ogImageUrl,
        help: "Shown when your site is shared on Facebook, WhatsApp, etc. 1200×630 works best.",
        wide: true,
      },
    ],
  },
  {
    title: "Indexing",
    fields: [
      {
        key: "seo.allowIndexing",
        label: "Allow search engines to index this site",
        type: "switch",
        get: (c) => c.seo.allowIndexing,
        help: "Turn off while the store is still being set up.",
        wide: true,
      },
      {
        key: "seo.googleVerification",
        label: "Google Search Console verification code",
        type: "text",
        get: (c) => c.seo.googleVerification,
        help: "The content value of the google-site-verification meta tag.",
        wide: true,
      },
    ],
  },
];

export const Route = createFileRoute("/admin/settings/seo")({
  head: () => ({ meta: [{ title: "SEO Settings — ADS Wholesaler Admin" }] }),
  component: function SeoSettingsPage() {
    return (
      <div>
        <AdminPageHeader title="Store Settings" description="Search engine and social defaults." />
        <SettingsTabs />
        <SettingsForm sections={SECTIONS} />
      </div>
    );
  },
});
