import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { SettingsForm, type SettingsSection } from "@/components/admin/settings/SettingsForm";

const SECTIONS: SettingsSection[] = [
  {
    title: "Store details",
    description: "Shown in the header, footer, emails and browser tab.",
    fields: [
      { key: "store.name", label: "Store name", type: "text", get: (c) => c.name },
      {
        key: "store.siteUrl",
        label: "Website URL",
        type: "text",
        get: (c) => c.siteUrl,
        placeholder: "https://www.adswholesaler.com",
        help: "Used for links in sitemaps and social previews.",
      },
      {
        key: "store.slogan",
        label: "Slogan",
        type: "text",
        get: (c) => c.slogan,
        placeholder: "Brighten Every Home",
        help: "Shown under the store name in the footer.",
      },
      {
        key: "store.tagline",
        label: "Tagline",
        type: "text",
        get: (c) => c.tagline,
        wide: true,
      },
      {
        key: "store.logoPath",
        label: "Logo",
        type: "image",
        get: (c) => c.logoPath,
        wide: true,
      },
    ],
  },
  {
    title: "Contact",
    description: "Shown in the footer and on order confirmations.",
    fields: [
      { key: "contact.email", label: "Support email", type: "text", get: (c) => c.contact.email },
      { key: "contact.phone", label: "Phone", type: "text", get: (c) => c.contact.phone },
      {
        key: "contact.address",
        label: "Address",
        type: "textarea",
        get: (c) => c.contact.address,
      },
      {
        key: "contact.hours",
        label: "Business hours",
        type: "text",
        get: (c) => c.contact.hours,
        placeholder: "Mon - Sat: 9AM - 7PM",
      },
    ],
  },
  {
    title: "Currency & region",
    fields: [
      { key: "currency.code", label: "Currency code", type: "text", get: (c) => c.currencyCode },
      { key: "currency.symbol", label: "Symbol", type: "text", get: (c) => c.currencySymbol },
      {
        key: "currency.position",
        label: "Symbol position",
        type: "select",
        get: (c) => c.currencyPosition,
        options: [
          { value: "prefix", label: "Before amount ($1,299)" },
          { value: "suffix", label: "After amount (1,299 $)" },
        ],
      },
      {
        key: "store.locale",
        label: "Number format locale",
        type: "text",
        get: (c) => c.locale,
        help: "e.g. en-US",
      },
    ],
  },
  {
    title: "Social links",
    description: "Leave blank to hide an icon.",
    fields: [
      { key: "social.facebook", label: "Facebook", type: "text", get: (c) => c.social.facebook },
      { key: "social.instagram", label: "Instagram", type: "text", get: (c) => c.social.instagram },
      { key: "social.twitter", label: "X / Twitter", type: "text", get: (c) => c.social.twitter },
      { key: "social.youtube", label: "YouTube", type: "text", get: (c) => c.social.youtube },
      {
        key: "social.whatsapp",
        label: "WhatsApp link",
        type: "text",
        get: (c) => c.social.whatsapp,
        placeholder: "https://wa.me/1XXXXXXXXXX",
      },
      { key: "social.tiktok", label: "TikTok", type: "text", get: (c) => c.social.tiktok },
      { key: "social.linkedin", label: "LinkedIn", type: "text", get: (c) => c.social.linkedin },
    ],
  },
  {
    title: "Mobile app",
    description: 'Shown as the "Download App" badges in the footer. Leave blank to hide a badge.',
    fields: [
      {
        key: "apps.googlePlay",
        label: "Google Play link",
        type: "text",
        get: (c) => c.apps.googlePlay,
        placeholder: "https://play.google.com/store/apps/details?id=com.example.app",
        wide: true,
      },
      {
        key: "apps.appStore",
        label: "App Store link",
        type: "text",
        get: (c) => c.apps.appStore,
        placeholder: "https://apps.apple.com/app/id0000000000",
        wide: true,
      },
    ],
  },
  {
    title: "Catalog display",
    fields: [
      {
        key: "display.productsPerPage",
        label: "Products per page",
        type: "number",
        get: (c) => c.display.productsPerPage,
      },
      {
        key: "display.relatedProductsCount",
        label: "Related products on product page",
        type: "number",
        get: (c) => c.display.relatedProductsCount,
      },
      {
        key: "display.lowStockThreshold",
        label: "Low-stock warning at",
        type: "number",
        nullable: true,
        get: (c) => c.display.lowStockThreshold,
        help: 'Shows "Only N left" at or below this quantity. Blank = never.',
      },
    ],
  },
  {
    title: "Product page buttons",
    description:
      'The "Order on WhatsApp" and "Call Now" buttons under Add to cart on every product page.',
    fields: [
      {
        key: "contactButtons.whatsapp.enabled",
        label: "Show the WhatsApp button",
        type: "switch",
        get: (c) => c.contactButtons.whatsapp.enabled,
        wide: true,
      },
      {
        key: "contactButtons.whatsapp.number",
        label: "WhatsApp number",
        type: "text",
        get: (c) => c.contactButtons.whatsapp.number,
        placeholder: "+1 512 555 0123",
        help: "With country code. The button opens a WhatsApp chat with this number.",
        showIf: "contactButtons.whatsapp.enabled",
      },
      {
        key: "contactButtons.whatsapp.label",
        label: "WhatsApp button text",
        type: "text",
        get: (c) => c.contactButtons.whatsapp.label,
        placeholder: "Order on WhatsApp",
        showIf: "contactButtons.whatsapp.enabled",
      },
      {
        key: "contactButtons.whatsapp.message",
        label: "Pre-filled WhatsApp message",
        type: "textarea",
        get: (c) => c.contactButtons.whatsapp.message,
        help: "{product} becomes the product name (with the chosen option) and {url} the product link.",
        showIf: "contactButtons.whatsapp.enabled",
        wide: true,
      },
      {
        key: "contactButtons.call.enabled",
        label: "Show the Call button",
        type: "switch",
        get: (c) => c.contactButtons.call.enabled,
        wide: true,
      },
      {
        key: "contactButtons.call.number",
        label: "Phone number to call",
        type: "text",
        get: (c) => c.contactButtons.call.number,
        placeholder: "+1 512 555 0123",
        showIf: "contactButtons.call.enabled",
      },
      {
        key: "contactButtons.call.label",
        label: "Call button text",
        type: "text",
        get: (c) => c.contactButtons.call.label,
        placeholder: "Call Now",
        help: "The number is shown after this text.",
        showIf: "contactButtons.call.enabled",
      },
    ],
  },
  {
    title: "Homepage popup",
    description: "A promo banner that appears once per visit, shortly after the homepage opens.",
    fields: [
      {
        key: "display.popupEnabled",
        label: "Show the promo popup",
        type: "switch",
        get: (c) => c.display.promoPopup.enabled,
        wide: true,
      },
      {
        key: "display.popupImageUrl",
        label: "Popup banner image",
        type: "image",
        get: (c) => c.display.promoPopup.imageUrl,
        help: "Use a wide banner (about 2:1). The whole image is the popup.",
        wide: true,
        showIf: "display.popupEnabled",
      },
      {
        key: "display.popupLinkUrl",
        label: "Where the button goes",
        type: "text",
        get: (c) => c.display.promoPopup.linkUrl,
        placeholder: "/shop?cat=fruits-vegetables",
        help: "A page like /shop?cat=… or a full https:// link.",
        showIf: "display.popupEnabled",
      },
      {
        key: "display.popupDelaySeconds",
        label: "Show after (seconds)",
        type: "number",
        get: (c) => c.display.promoPopup.delaySeconds,
        help: "How long after the homepage opens. 0 = immediately.",
        showIf: "display.popupEnabled",
      },
    ],
  },
  {
    title: "Customer chat",
    description: "The floating Messages button customers use to chat with the store.",
    fields: [
      {
        key: "display.chatWidgetEnabled",
        label: "Show the Messages chat button",
        type: "switch",
        get: (c) => c.display.chatWidgetEnabled,
        help: "Turn off to hide it on every storefront page. Existing chats stay in Admin → Messages.",
        wide: true,
      },
    ],
  },
];

export const Route = createFileRoute("/admin/settings/")({
  head: () => ({ meta: [{ title: "Settings — ADS Wholesaler Admin" }] }),
  component: GeneralSettingsPage,
});

function GeneralSettingsPage() {
  return (
    <div>
      <AdminPageHeader
        title="Store Settings"
        description="Manage your global store configuration."
      />
      <SettingsTabs />
      <SettingsForm sections={SECTIONS} />
    </div>
  );
}
