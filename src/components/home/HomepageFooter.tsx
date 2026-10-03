import { Link } from "@tanstack/react-router";
import { Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import { useStoreConfig } from "@/providers/StoreProvider";
import { sortedCategories } from "@/config/categories";

/**
 * HOMEPAGE FOOTER — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Site-wide footer with brand info, category links, and legal.
 * All brand details are read from StoreConfig — no hard-coded values.
 *
 * Structure:
 *  • Brand column: logo mark, tagline, social links (when configured)
 *  • Quick Links: main site navigation
 *  • Categories: first 10 categories from the sorted list
 *  • Support: contact / policy links
 *  • Bottom bar: copyright + legal links
 */

// ─── Quick links ──────────────────────────────────────────────────────────────

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "Shop All", href: "/shop" },
  { label: "My Wishlist", href: "/pages" },
  { label: "Notifications", href: "/notifications" },
  { label: "Account", href: "/settings" },
] as const;

const supportLinks = [
  { label: "Contact Us", href: "/settings" },
  { label: "Shipping Policy", href: "/settings" },
  { label: "Return Policy", href: "/settings" },
  { label: "Privacy Policy", href: "/settings" },
  { label: "Terms of Service", href: "/settings" },
] as const;

// ─── Component ───────────────────────────────────────────────────────────────

type HomepageFooterProps = {
  className?: string;
};

export function HomepageFooter({ className }: HomepageFooterProps) {
  const config = useStoreConfig();
  const year = new Date().getFullYear();
  // Show first 10 categories in the footer
  const footerCategories = sortedCategories.slice(0, 10);

  return (
    <footer
      aria-label="Site footer"
      className={cn("mt-12 border-t border-border bg-card", className)}
    >
      {/* ── Main columns ─────────────────────────────────────────────── */}
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <Link
              to="/"
              className="flex items-center gap-2 group"
              aria-label={`${config.name} — home`}
            >
              <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                <Lightbulb className="size-4" />
              </span>
              <span className="text-lg font-extrabold tracking-tight text-foreground group-hover:text-primary transition-colors">
                {config.name}
              </span>
            </Link>

            <p className="mt-3 text-sm text-muted-foreground leading-relaxed max-w-[220px]">
              {config.tagline}
            </p>

            {/* Social links — only shown when configured */}
            {(config.social.instagram || config.social.facebook || config.social.whatsapp) && (
              <div className="mt-4 flex gap-3">
                {config.social.instagram && (
                  <a
                    href={config.social.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {/* Instagram icon inline SVG */}
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.75}
                      className="size-5"
                      aria-hidden="true"
                    >
                      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                      <circle cx="12" cy="12" r="4" />
                      <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" strokeWidth={0} />
                    </svg>
                  </a>
                )}
                {config.social.whatsapp && (
                  <a
                    href={config.social.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="size-5"
                      aria-hidden="true"
                    >
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                      <path d="M12 0C5.373 0 0 5.373 0 12c0 2.104.549 4.076 1.508 5.786L.057 23.857a.5.5 0 00.609.61l6.12-1.463A11.94 11.94 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.81 9.81 0 01-5.003-1.373l-.36-.213-3.73.892.924-3.642-.234-.374A9.818 9.818 0 012.182 12C2.182 6.57 6.57 2.182 12 2.182S21.818 6.57 21.818 12 17.43 21.818 12 21.818z" />
                    </svg>
                  </a>
                )}
              </div>
            )}

            {/* Contact info */}
            {config.contact.email && (
              <a
                href={`mailto:${config.contact.email}`}
                className="mt-4 block text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {config.contact.email}
              </a>
            )}
            {config.contact.phone && (
              <a
                href={`tel:${config.contact.phone}`}
                className="mt-1 block text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {config.contact.phone}
              </a>
            )}
          </div>

          {/* Quick links */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Quick Links
            </h3>
            <ul className="space-y-2.5">
              {quickLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    to={l.href}
                    className="text-sm text-foreground hover:text-primary transition-colors"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Categories
            </h3>
            <ul className="space-y-2.5">
              {footerCategories.map((cat) => (
                <li key={cat.slug}>
                  <Link
                    to="/shop"
                    search={{ cat: cat.slug }}
                    className="text-sm text-foreground hover:text-primary transition-colors"
                  >
                    {cat.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Support
            </h3>
            <ul className="space-y-2.5">
              {supportLinks.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.href}
                    className="text-sm text-foreground hover:text-primary transition-colors"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* ── Bottom bar ───────────────────────────────────────────────── */}
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 md:flex-row md:px-6">
          <p className="text-xs text-muted-foreground">
            © {year} {config.name}. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">Lighting & electrical products for Nepal</p>
        </div>
      </div>
    </footer>
  );
}
