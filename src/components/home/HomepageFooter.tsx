import { Link } from "@tanstack/react-router";
import { Lightbulb, Mail, Phone, MapPin, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCatalog, useStoreConfig } from "@/providers/StoreProvider";

/**
 * HOMEPAGE FOOTER — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Enhanced footer with social media, app links, and better design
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
<<<<<<< HEAD
  // Show first 10 categories in the footer
  const footerCategories = useCatalog().categories.slice(0, 10);
=======
  // Show first 8 categories in the footer
  const footerCategories = useCatalog().categories.slice(0, 8);
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b

  return (
    <footer
      aria-label="Site footer"
      className={cn("mt-12 bg-gradient-to-b from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-950", className)}
    >
      {/* ── Main content ─────────────────────────────────────────────── */}
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          {/* Brand column */}
          <div className="md:col-span-1">
            <Link
              to="/"
              className="flex items-center gap-3 group mb-4"
              aria-label={`${config.name} — home`}
            >
              <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground shadow-lg">
                <Lightbulb className="size-5" />
              </span>
              <span className="text-xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                {config.name}
              </span>
            </Link>

            <p className="mb-6 text-sm text-muted-foreground leading-relaxed max-w-[280px]">
              {config.tagline}
            </p>

            {/* Contact info */}
            <div className="space-y-3 mb-6">
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <Mail className="size-4 text-primary" />
                <a
                  href="mailto:hello@lightmart.com"
                  className="hover:text-foreground transition-colors"
                >
                  hello@lightmart.com
                </a>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <Phone className="size-4 text-primary" />
                <a
                  href="tel:+9771234567"
                  className="hover:text-foreground transition-colors"
                >
                  +977-1-234567
                </a>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <MapPin className="size-4 text-primary" />
                <span>Kathmandu, Nepal</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <Clock className="size-4 text-primary" />
                <span>Mon - Sat: 9AM - 7PM</span>
              </div>
            </div>

            {/* Social links */}
            <div>
              <h4 className="text-sm font-semibold mb-3 text-foreground">Follow Us</h4>
              <div className="flex gap-3">
                {/* Instagram */}
                <a
                  href="https://instagram.com/lightmart_nepal"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="flex items-center justify-center size-9 rounded-lg bg-gradient-to-br from-pink-500 to-purple-600 text-white hover:scale-105 transition-transform shadow-md"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" strokeWidth={0} />
                  </svg>
                </a>

                {/* Facebook */}
                <a
                  href="https://facebook.com/lightmart.nepal"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="flex items-center justify-center size-9 rounded-lg bg-blue-600 text-white hover:scale-105 transition-transform shadow-md"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="size-4">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                </a>

                {/* WhatsApp */}
                <a
                  href="https://wa.me/9771234567"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="flex items-center justify-center size-9 rounded-lg bg-green-500 text-white hover:scale-105 transition-transform shadow-md"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="size-4">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                  </svg>
                </a>

                {/* YouTube */}
                <a
                  href="https://youtube.com/@lightmartnepal"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube"
                  className="flex items-center justify-center size-9 rounded-lg bg-red-600 text-white hover:scale-105 transition-transform shadow-md"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="size-4">
                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                  </svg>
                </a>

                {/* TikTok */}
                <a
                  href="https://tiktok.com/@lightmart.nepal"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="TikTok"
                  className="flex items-center justify-center size-9 rounded-lg bg-gray-900 text-white hover:scale-105 transition-transform shadow-md"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="size-4">
                    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
                  </svg>
                </a>
              </div>
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h3 className="mb-4 text-sm font-bold text-foreground">
              Quick Links
            </h3>
            <ul className="space-y-3">
              {quickLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    to={l.href}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 group"
                  >
                    <span className="w-0 group-hover:w-2 h-px bg-primary transition-all duration-200"></span>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="mb-4 text-sm font-bold text-foreground">
              Categories
            </h3>
            <ul className="space-y-3">
              {footerCategories.map((cat) => (
                <li key={cat.slug}>
                  <Link
                    to="/shop"
                    search={{ cat: cat.slug }}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 group"
                  >
                    <span className="w-0 group-hover:w-2 h-px bg-primary transition-all duration-200"></span>
                    {cat.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support & App */}
          <div>
            <h3 className="mb-4 text-sm font-bold text-foreground">
              Support
            </h3>
            <ul className="space-y-3 mb-6">
              {supportLinks.slice(0, 4).map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.href}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 group"
                  >
                    <span className="w-0 group-hover:w-2 h-px bg-primary transition-all duration-200"></span>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>

            {/* App Download */}
            <div>
              <h4 className="text-sm font-semibold mb-3 text-foreground">Download App</h4>
              <div className="space-y-3">
                <a
                  href="https://play.google.com/store/apps/details?id=com.lightmart.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3 rounded-lg border border-border hover:border-primary transition-colors bg-card"
                >
                  <div className="size-8 rounded bg-gradient-to-br from-green-500 to-blue-600 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" fill="white" className="size-5">
                      <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Get it on</p>
                    <p className="text-sm font-semibold text-foreground">Google Play</p>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Bottom bar ───────────────────────────────────────────────── */}
      <div className="border-t border-border bg-card/50">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 md:flex-row md:px-6">
          <div className="text-center md:text-left">
            <p className="text-sm text-muted-foreground">
              © {year} {config.name}. All rights reserved.
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Lighting & electrical products for Nepal • Made with ❤️ in Kathmandu
            </p>
          </div>
          
          <div className="flex gap-6 text-xs text-muted-foreground">
            <Link to="/privacy" className="hover:text-foreground transition-colors">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground transition-colors">Terms</Link>
            <Link to="/sitemap" className="hover:text-foreground transition-colors">Sitemap</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}