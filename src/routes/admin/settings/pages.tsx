import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";
import { CONTENT_PAGES, FOOTER_LINK_SLOTS } from "@/config/pages";

const FORMAT_HELP =
  "Formatting: ## Heading · ### Sub-heading · - bullet · 1. numbered · **bold** · [link text](/contact) · > note. " +
  "Placeholders {store} {email} {phone} {address} {hours} are filled in automatically. Clear the box and save to restore the default text.";

const SECTIONS: SettingsSection[] = [
  {
    title: "Footer — Support links",
    description:
      'The links in the footer "Support" column. Use a site path like /contact, or a full https:// link.',
    fields: FOOTER_LINK_SLOTS.flatMap((n) => [
      {
        key: `footer.support.${n}.enabled` as const,
        label: `Show link ${n}`,
        type: "switch" as const,
        get: (c) => c.footer.supportLinks[n - 1]?.enabled,
        wide: true,
      },
      {
        key: `footer.support.${n}.label` as const,
        label: "Label",
        type: "text" as const,
        get: (c) => c.footer.supportLinks[n - 1]?.label,
        showIf: `footer.support.${n}.enabled` as const,
      },
      {
        key: `footer.support.${n}.href` as const,
        label: "Link",
        type: "text" as const,
        get: (c) => c.footer.supportLinks[n - 1]?.href,
        placeholder: "/contact",
        showIf: `footer.support.${n}.enabled` as const,
      },
    ]),
  },
  {
    title: "Contact page (/contact)",
    description:
      "Phone, email, address, hours and WhatsApp come from the General tab. Cards with no value are hidden.",
    fields: [
      {
        key: "contact.intro",
        label: "Intro text",
        type: "textarea",
        get: (c) => c.contact.intro,
      },
      {
        key: "contact.mapEmbedUrl",
        label: "Google Map embed link",
        type: "text",
        get: (c) => c.contact.mapEmbedUrl,
        placeholder: "https://www.google.com/maps/embed?pb=…",
        help: 'Google Maps → your shop → Share → "Embed a map" → copy only the link inside src="…".',
        wide: true,
      },
    ],
  },
  ...CONTENT_PAGES.map((p): SettingsSection => ({
    title: `${p.label} (${p.path})`,
    fields: [
      {
        key: `pages.${p.key}.title`,
        label: "Page title",
        type: "text",
        get: (c) => c.pages[p.key].title,
      },
      {
        key: `pages.${p.key}.intro`,
        label: "Short summary",
        type: "text",
        get: (c) => c.pages[p.key].intro,
        help: "Shown under the title and in Google search results.",
      },
      {
        key: `pages.${p.key}.body`,
        label: "Page content",
        type: "textarea",
        rows: 18,
        get: (c) => c.pages[p.key].body,
        help: FORMAT_HELP,
      },
    ],
  })),
];

export const Route = createFileRoute("/admin/settings/pages")({
  head: () => ({ meta: [{ title: "Pages Settings — ADS Wholesaler Admin" }] }),
  component: PagesSettingsPage,
});

function PagesSettingsPage() {
  return (
    <div>
      <AdminPageHeader
        title="Pages & Policies"
        description="Edit the Contact page, policy pages and the footer Support links."
      />
      <SettingsTabs />
      <SettingsForm sections={SECTIONS} />
    </div>
  );
}
