import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Clock, Headset, Mail, MapPin, MessageCircle, Phone, type LucideIcon } from "lucide-react";
import { storeConfig } from "@/config/store";
import { CONTENT_PAGES } from "@/config/pages";
import { loadBootstrap } from "@/lib/bootstrap-query";
import { absoluteUrl, breadcrumbJsonLd, jsonLdScript } from "@/lib/seo";
import { useStoreConfig } from "@/providers/StoreProvider";
import { openSellerChat } from "@/components/chat/chat-events";
import { cn } from "@/lib/utils";

/** CONTACT US — details from Admin → Settings (General + Pages) */
export const Route = createFileRoute("/contact")({
  loader: ({ context }) => loadBootstrap(context.queryClient),
  head: ({ loaderData }) => {
    const config = loaderData?.config ?? storeConfig;
    const title = `Contact Us — ${config.name}`;
    const description = config.contact.intro;
    const url = absoluteUrl(config.siteUrl, "/contact");
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        jsonLdScript({
          "@context": "https://schema.org",
          "@type": "ContactPage",
          name: title,
          url,
          about: { "@id": `${absoluteUrl(config.siteUrl)}#store` },
        }),
        jsonLdScript(
          breadcrumbJsonLd(config.siteUrl, [
            { name: "Home", path: "/" },
            { name: "Contact Us", path: "/contact" },
          ]),
        ),
      ],
    };
  },
  component: ContactPage,
});

function ContactCard({
  icon: Icon,
  chip,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  chip: string;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <span className={cn("mb-4 grid size-11 place-items-center rounded-xl", chip)}>
        <Icon className="size-5" />
      </span>
      <p className="font-semibold text-foreground">{title}</p>
      <div className="mt-1 flex-1 text-sm text-muted-foreground">{children}</div>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const btn =
  "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold shadow-sm transition-colors";

function ContactPage() {
  const config = useStoreConfig();
  const { email, phone, address, hours, intro, mapEmbedUrl } = config.contact;
  const whatsapp = config.social.whatsapp;
  const tel = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;

  return (
    <div className="bg-background pb-16">
      {/* Header */}
      <div className="border-b border-orange-100 bg-gradient-to-br from-orange-50 via-amber-50 to-background">
        <div className="mx-auto max-w-6xl px-4 py-10 md:px-6 md:py-14">
          <nav aria-label="Breadcrumb" className="mb-4 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">
              Home
            </Link>
            <span className="mx-1.5">/</span>
            <span className="text-foreground">Contact Us</span>
          </nav>
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg md:size-14">
              <Headset className="size-6 md:size-7" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-4xl">
                Contact {config.name}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground md:text-base">{intro}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-8 px-4 pt-8 md:px-6 lg:pt-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ContactCard
            icon={MessageCircle}
            chip="bg-blue-100 text-blue-600"
            title="Chat with us"
            action={
              <button
                type="button"
                onClick={() => openSellerChat({ title: "Contact" })}
                className={cn(btn, "bg-primary text-primary-foreground hover:bg-primary/90")}
              >
                Start chat
              </button>
            }
          >
            Message our team right here on the website.
          </ContactCard>

          {phone && (
            <ContactCard
              icon={Phone}
              chip="bg-orange-100 text-orange-600"
              title="Call us"
              action={
                <a href={tel!} className={cn(btn, "bg-orange-500 text-white hover:bg-orange-600")}>
                  <Phone className="size-4" /> Call now
                </a>
              }
            >
              <a href={tel!} className="font-medium text-foreground hover:text-primary">
                {phone}
              </a>
            </ContactCard>
          )}

          {whatsapp && (
            <ContactCard
              icon={MessageCircle}
              chip="bg-green-100 text-green-600"
              title="WhatsApp"
              action={
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(btn, "bg-green-500 text-white hover:bg-green-600")}
                >
                  Open WhatsApp
                </a>
              }
            >
              Send us a message or photos of what you need.
            </ContactCard>
          )}

          {email && (
            <ContactCard
              icon={Mail}
              chip="bg-violet-100 text-violet-600"
              title="Email"
              action={
                <a
                  href={`mailto:${email}`}
                  className={cn(
                    btn,
                    "border border-border bg-card text-foreground hover:bg-accent",
                  )}
                >
                  Send email
                </a>
              }
            >
              <a
                href={`mailto:${email}`}
                className="break-all font-medium text-foreground hover:text-primary"
              >
                {email}
              </a>
            </ContactCard>
          )}
        </div>

        {(address || hours || mapEmbedUrl) && (
          <div className="grid gap-4 lg:grid-cols-[1fr_1.6fr]">
            <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
              {address && (
                <div className="flex gap-3">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold text-foreground">Visit us</p>
                    <p className="whitespace-pre-line text-sm text-muted-foreground">{address}</p>
                  </div>
                </div>
              )}
              {hours && (
                <div className="flex gap-3">
                  <Clock className="mt-0.5 size-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold text-foreground">Opening hours</p>
                    <p className="text-sm text-muted-foreground">{hours}</p>
                  </div>
                </div>
              )}
            </div>
            {mapEmbedUrl && (
              <iframe
                title={`${config.name} location`}
                src={mapEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-72 w-full rounded-2xl border border-border shadow-sm lg:h-full lg:min-h-72"
              />
            )}
          </div>
        )}

        {/* Policies */}
        <div className="rounded-2xl border border-orange-100 bg-orange-50/60 p-5 md:p-6">
          <p className="mb-3 font-semibold text-foreground">Quick answers</p>
          <div className="flex flex-wrap gap-2">
            {CONTENT_PAGES.map((p) => (
              <Link
                key={p.key}
                to={p.path}
                className="rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:border-primary hover:text-primary"
              >
                {config.pages[p.key].title}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
