import * as React from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Clock, Facebook, Instagram, Linkedin, Mail, MapPin, Phone, Youtube } from "lucide-react";
import { useCatalog, useStoreConfig, useStoreLogo } from "@/providers/StoreProvider";

/**
 * SITE FOOTER — grocery storefront (every storefront page)
 *  · Brand + contact · Departments · Account · Support (Admin → Settings → Pages)
 *  · Bottom bar: copyright · Download App badges · social icons
 *    (links come from Admin → Settings; unset ones show as "coming soon")
 */
export function SiteFooter() {
  const config = useStoreConfig();
  const logo = useStoreLogo();
  const { categories } = useCatalog();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const year = new Date().getFullYear();
  if (pathname === "/checkout") return null;

  const support = (config.footer?.supportLinks ?? []).filter((l) => l.enabled && l.label);
  const social = [
    { href: config.social.facebook, icon: Facebook, label: "Facebook" },
    { href: config.social.twitter, icon: XLogo, label: "X" },
    { href: config.social.instagram, icon: Instagram, label: "Instagram" },
    { href: config.social.linkedin, icon: Linkedin, label: "LinkedIn" },
    { href: config.social.youtube, icon: Youtube, label: "YouTube" },
  ];

  return (
    <footer className="mt-12 bg-[var(--theme-footer-bg)] text-white/80">
      <div className="mx-auto grid max-w-7xl grid-cols-3 gap-x-3 gap-y-7 px-4 py-9 sm:gap-x-6 md:gap-10 md:px-6 md:py-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-3 border-b border-white/10 pb-7 md:border-0 md:pb-0 lg:col-span-1">
          <Link to="/" aria-label={config.name} className="inline-flex rounded-xl bg-white px-3 py-2 shadow-sm">
            <img src={logo} alt={config.name} className="h-12 w-auto object-contain" />
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/70">
            {config.tagline}.
          </p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {config.contact.address && (
              <li className="flex gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-[var(--theme-highlight)]" />
                {config.contact.address}
              </li>
            )}
            {config.contact.phone && (
              <li className="flex gap-2.5">
                <Phone className="mt-0.5 size-4 shrink-0 text-[var(--theme-highlight)]" />
                <a href={`tel:${config.contact.phone}`} className="hover:text-white">
                  {config.contact.phone}
                </a>
              </li>
            )}
            {config.contact.email && (
              <li className="flex gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-[var(--theme-highlight)]" />
                <a href={`mailto:${config.contact.email}`} className="hover:text-white">
                  {config.contact.email}
                </a>
              </li>
            )}
            {config.contact.hours && (
              <li className="flex gap-2.5">
                <Clock className="mt-0.5 size-4 shrink-0 text-[var(--theme-highlight)]" />
                {config.contact.hours}
              </li>
            )}
          </ul>
        </div>

        <FooterCol title="Departments">
          {categories.slice(0, 7).map((c) => (
            <FooterLink key={c.id} to="/shop" search={{ cat: c.slug }}>
              {c.label}
            </FooterLink>
          ))}
        </FooterCol>

        <FooterCol title="Account">
          <FooterLink to="/auth" search={{ tab: "register" }}>Open account</FooterLink>
          <FooterLink to="/auth" search={{ tab: "login" }}>Sign in</FooterLink>
          <FooterLink to="/orders">My orders</FooterLink>
          <FooterLink to="/cart">Basket</FooterLink>
          <FooterLink to="/quick-order">Quick order</FooterLink>
          <FooterLink to="/settings">Settings</FooterLink>
        </FooterCol>

        <FooterCol title="Support">
          {support.map((l) => (
            <FooterLink key={l.label} to={l.href}>
              {l.label}
            </FooterLink>
          ))}
          <FooterLink to="/sitemap">Sitemap</FooterLink>
        </FooterCol>
      </div>

      <div className="border-t border-[var(--theme-footer-divide)]">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-4 py-6 md:px-6 md:pb-24 lg:flex-row lg:justify-between lg:pb-6 lg:pr-52">
          <div className="text-center text-xs text-white/60 lg:text-left">
            <p>
              © {year} {config.name}. All rights reserved.
            </p>
            {(config.payments.cod.enabled || config.payments.bankTransfer.enabled) && (
              <p className="mt-1">
                We accept{" "}
                {[config.payments.cod, config.payments.bankTransfer]
                  .filter((p) => p.enabled)
                  .map((p) => p.label)
                  .join(" · ")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="w-full text-center text-sm font-semibold text-white/85 sm:w-auto">Download App</span>
            <StoreBadge href={config.apps.appStore} kind="apple" />
            <StoreBadge href={config.apps.googlePlay} kind="google" />
          </div>

          <ul className="flex items-center gap-3">
            {social.map((s) => {
              const cls =
                "lift grid size-10 place-items-center rounded-full bg-white text-[#153153] transition-colors";
              return (
                <li key={s.label}>
                  {s.href ? (
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.label}
                      className={cls + " hover:bg-primary hover:text-white"}
                    >
                      <s.icon className="size-[18px]" />
                    </a>
                  ) : (
                    <span title={`${s.label} — coming soon`} aria-label={`${s.label} (coming soon)`} className={cls}>
                      <s.icon className="size-[18px]" />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-white sm:text-xs md:text-sm">{title}</h3>
      <ul className="mt-3 space-y-2 text-xs leading-snug sm:text-[13px] md:mt-4 md:space-y-2.5 md:text-sm">{children}</ul>
    </div>
  );
}

function FooterLink({
  to,
  search,
  children,
}: {
  to: string;
  search?: Record<string, string>;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Link
        to={to as "/"}
        {...(search ? { search: search as never } : {})}
        className="inline-block transition-all hover:translate-x-0.5 hover:text-[var(--theme-highlight)]"
      >
        {children}
      </Link>
    </li>
  );
}


function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.32l4.37 5.78L17.75 3Zm-1.08 16.17h1.7L7.4 4.74H5.58l11.09 14.43Z" />
    </svg>
  );
}

/** "Download on the App Store" / "Get it on Google Play" badge */
function StoreBadge({ href, kind }: { href: string | null; kind: "apple" | "google" }) {
  const apple = kind === "apple";
  const body = (
    <>
      {apple ? (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-6">
          <path d="M16.37 12.75c-.02-2.3 1.88-3.41 1.97-3.46-1.07-1.57-2.74-1.78-3.33-1.8-1.42-.14-2.77.83-3.49.83-.72 0-1.83-.81-3-.79-1.55.02-2.97.9-3.77 2.28-1.6 2.79-.41 6.92 1.16 9.18.76 1.11 1.67 2.35 2.87 2.3 1.15-.05 1.58-.74 2.97-.74 1.39 0 1.78.74 3 .72 1.24-.02 2.02-1.13 2.78-2.24.87-1.28 1.23-2.52 1.25-2.59-.03-.01-2.39-.92-2.41-3.65ZM14.08 5.98c.63-.77 1.06-1.83.94-2.9-.91.04-2.01.61-2.66 1.37-.58.67-1.09 1.76-.96 2.8 1.02.08 2.05-.52 2.68-1.27Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden className="size-6">
          <path fill="#34d399" d="M3.6 2.3 13.4 12l-9.8 9.7c-.35-.18-.6-.56-.6-1.03V3.33c0-.47.25-.85.6-1.03Z" />
          <path fill="#60a5fa" d="m16.8 8.6-3.4 3.4-9.8-9.7c.15-.08.33-.12.52-.12.2 0 .4.05.58.15L16.8 8.6Z" />
          <path fill="#f87171" d="m16.8 15.4-12.1 6.27c-.18.1-.38.15-.58.15-.19 0-.37-.04-.52-.12l9.8-9.7 3.4 3.4Z" />
          <path fill="#fbbf24" d="m20.4 10.6c.5.27.8.78.8 1.4s-.3 1.13-.8 1.4l-3.6 2-3.4-3.4 3.4-3.4 3.6 2Z" />
        </svg>
      )}
      <span className="flex flex-col leading-none">
        <span className="text-[9px] font-medium tracking-wide">
          {href ? (apple ? "Download on the" : "GET IT ON") : "Coming soon on"}
        </span>
        <span className="mt-0.5 text-[15px] font-semibold">{apple ? "App Store" : "Google Play"}</span>
      </span>
    </>
  );
  const cls =
    "inline-flex h-11 items-center gap-2 rounded-lg border border-white/25 bg-black px-3 text-white transition-colors";
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls + " hover:border-white/60"}>
      {body}
    </a>
  ) : (
    <span
      title="App coming soon"
      aria-label={(apple ? "App Store" : "Google Play") + " app coming soon"}
      className={cls + " cursor-default opacity-75"}
    >
      {body}
    </span>
  );
}
