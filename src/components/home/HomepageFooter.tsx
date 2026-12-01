import { imgUrl } from "@/lib/image-url";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ChevronRight,
  Clock,
  Gift,
  Headset,
  House,
  LayoutGrid,
  Lightbulb,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCatalog, useStoreConfig, useStoreLogo } from "@/providers/StoreProvider";
import type { StoreConfig } from "@/config/store";
import { Diya, Kite, MarigoldStrand } from "./FestiveArt";
import { ColorSplash } from "./HoliArt";
import { SnowPeaks } from "./WinterArt";
import { useSiteTheme } from "@/lib/theme";
import { NepaliPagoda, NepaliStupa } from "./NepaliTemples";

/**
 * HOMEPAGE FOOTER — Battery Mandu (Dashain / Tihar / Chhath theme)
 * ─────────────────────────────────────────────────────────────────────────────
 * Cream panel framed by a Himalaya + temple skyline, marigold garlands and
 * diyas; a festive greeting scene on the right; maroon trust band and a
 * bottom bar with payment methods.
 */

// ─── Links ────────────────────────────────────────────────────────────────────

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "Shop All", href: "/shop" },
  { label: "My Wishlist", href: "/pages" },
  { label: "Notifications", href: "/notifications" },
  { label: "Account", href: "/settings" },
] as const;

const trustItems = [
  { icon: Truck, title: "Fast Delivery", sub: "All Over Nepal" },
  { icon: ShieldCheck, title: "Genuine Products", sub: "with Warranty" },
  { icon: RotateCcw, title: "Easy Returns", sub: "7 Days Policy" },
  { icon: Headset, title: "Expert Support", sub: "Call & Chat" },
  { icon: Gift, title: "Festival Offers", sub: "Upto 40% Off" },
];

/** Social icons — URLs come from Admin → Settings; icons with no URL are hidden. */
const socials: { key: keyof StoreConfig["social"]; label: string; bg: string; icon: ReactNode }[] =
  [
    {
      key: "instagram",
      label: "Instagram",
      bg: "bg-gradient-to-br from-amber-400 via-pink-500 to-purple-600",
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          className="size-5"
        >
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" strokeWidth={0} />
        </svg>
      ),
    },
    {
      key: "facebook",
      label: "Facebook",
      bg: "bg-blue-600",
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-5">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      ),
    },
    {
      key: "whatsapp",
      label: "WhatsApp",
      bg: "bg-green-500",
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-5">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
        </svg>
      ),
    },
    {
      key: "youtube",
      label: "YouTube",
      bg: "bg-red-600",
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-5">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      ),
    },
    {
      key: "tiktok",
      label: "TikTok",
      bg: "bg-gray-900",
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-5">
          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.890-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.910 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.050.02-12.07z" />
        </svg>
      ),
    },
  ];

// ─── Decorative SVGs ─────────────────────────────────────────────────────────

/** Wavy maroon band, snowy Himalayas and a row of real-looking temples. */
function TopSkyline() {
  return (
    <div className="relative h-28 w-full md:h-40">
      <svg
        viewBox="0 0 1400 160"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        aria-hidden
      >
        <defs>
          <linearGradient id="ft-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fcd9a8" />
            <stop offset="100%" stopColor="#fff8ec" />
          </linearGradient>
        </defs>
        <rect width="1400" height="160" fill="url(#ft-sky)" />
        {/* Himalayas — far range */}
        <path
          d="M60 120 L170 60 L230 90 L330 38 L420 95 L500 62 L590 105 L690 45 L790 100 L880 58 L980 102 L1080 48 L1180 98 L1270 66 L1360 120 Z"
          fill="#e4e7ee"
        />
        <path
          d="M170 60 L150 76 L170 70 L188 80 Z M330 38 L304 60 L330 52 L352 64 Z M690 45 L664 68 L690 60 L714 72 Z M1080 48 L1056 70 L1080 62 L1102 74 Z M880 58 L862 74 L880 68 L896 78 Z"
          fill="#ffffff"
        />
        {/* foothills */}
        <path
          d="M0 130 Q 200 100 400 122 T 800 118 T 1200 120 T 1400 112 V160 H0 Z"
          fill="#f3d2b0"
          opacity="0.7"
        />
        {/* ground with gold trim */}
        <path d="M0 140 Q 350 122 700 142 T 1400 132 V160 H0 Z" fill="#fff8ec" />
        <path
          d="M0 140 Q 350 122 700 142 T 1400 132"
          stroke="#e0a526"
          strokeWidth="3"
          fill="none"
        />
        {/* maroon top band */}
        <path d="M0 0 H1400 V16 Q 1050 44 700 22 T 0 26 Z" fill="#a3121a" />
        <path d="M0 26 Q 350 44 700 22 T 1400 16" stroke="#e0a526" strokeWidth="2.5" fill="none" />
      </svg>

      {/* Temples standing on the ground line (not stretched) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[10%] h-[72%]" aria-hidden>
        <NepaliStupa className="absolute bottom-0 left-[9%] hidden h-[55%] md:block" />
        <NepaliPagoda className="absolute bottom-0 left-[18%] h-[88%]" tiers={3} />
        <NepaliPagoda
          className="absolute bottom-0 left-[32%] hidden h-[62%] sm:block"
          tiers={2}
          plinth={3}
        />
        <NepaliPagoda
          className="absolute bottom-0 left-1/2 h-full -translate-x-1/2"
          tiers={5}
          plinth={6}
        />
        <NepaliPagoda
          className="absolute bottom-0 left-[58%] hidden h-[70%] sm:block"
          tiers={3}
          plinth={4}
        />
        <NepaliStupa className="absolute bottom-0 right-[24%] hidden h-[50%] lg:block" />
        <NepaliPagoda className="absolute bottom-0 right-[12%] h-[80%]" tiers={3} />
      </div>
    </div>
  );
}

/** Sunset scene: Himalayas, temples, bamboo swing (linge ping) and river with diyas. */
function GreetingScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 260" className={className} aria-hidden>
      <defs>
        <linearGradient id="ft-sunset" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff8ec" stopOpacity="0" />
          <stop offset="45%" stopColor="#ffd9a0" />
          <stop offset="100%" stopColor="#f59e42" />
        </linearGradient>
        <linearGradient id="ft-river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f8b26a" />
          <stop offset="100%" stopColor="#c2410c" />
        </linearGradient>
      </defs>
      <rect y="60" width="400" height="200" fill="url(#ft-sunset)" />
      <circle cx="300" cy="150" r="22" fill="#fff1b8" opacity="0.9" />
      <path
        d="M150 170 L210 110 L240 135 L290 95 L340 140 L370 120 L400 150 V200 H150 Z"
        fill="#f3c7a1"
        opacity="0.8"
      />
      <path
        d="M210 110 L198 122 L210 117 L222 126 Z M290 95 L276 110 L290 104 L304 114 Z"
        fill="#fff"
      />
      {/* temples silhouette */}
      <NepaliPagoda x={300} y={118} width={70} height={82} tiers={3} plinth={4} />
      <NepaliPagoda x={355} y={140} width={45} height={60} tiers={2} plinth={3} />
      <NepaliPagoda x={235} y={150} width={36} height={50} tiers={2} plinth={3} opacity={0.85} />
      <path d="M140 205 Q 270 185 400 200 V215 H140 Z" fill="#7c2d12" opacity="0.6" />
      {/* bamboo swing */}
      <g stroke="#5b2a0e" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M120 215 L165 95 M210 215 L165 95 M135 215 L170 100 M225 215 L170 100" />
        <path d="M150 100 H190" />
      </g>
      <g stroke="#5b2a0e" strokeWidth="1.2">
        <path d="M162 100 L158 175 M176 100 L180 175" />
      </g>
      <path d="M154 175 h30 v3 h-30z" fill="#5b2a0e" />
      {/* tree */}
      <path d="M95 215 V140" stroke="#4a2a12" strokeWidth="4" />
      <g fill="#3f6212">
        <ellipse cx="95" cy="130" rx="40" ry="16" />
        <ellipse cx="75" cy="118" rx="24" ry="10" />
        <ellipse cx="115" cy="116" rx="26" ry="11" />
      </g>
      {/* river */}
      <path d="M0 215 Q 200 205 400 212 V260 H0 Z" fill="url(#ft-river)" />
      <path
        d="M40 232 h60 M160 240 h80 M280 230 h70"
        stroke="#ffe3b3"
        strokeWidth="2"
        opacity="0.6"
      />
    </svg>
  );
}

/** Small payment-method marks (text-based, no external logos). */
function PaymentMarks() {
  return (
    <div className="flex items-center gap-2" aria-label="Accepted payments">
      <span className="rounded-md bg-white px-2 py-1 text-sm font-bold">
        <span className="text-[#41a124]">e</span>
        <span className="text-[#41a124]">Sewa</span>
      </span>
      <span className="rounded-md bg-[#5c2d91] px-2 py-1 text-sm font-bold text-white">khalti</span>
      <span className="rounded-md bg-white px-2 py-1 text-sm font-black italic tracking-tight text-[#1a1f71]">
        VISA
      </span>
      <span className="flex items-center rounded-md bg-white px-2 py-1.5" aria-label="Mastercard">
        <span className="size-4 rounded-full bg-[#eb001b]" />
        <span className="-ml-1.5 size-4 rounded-full bg-[#f79e1b] mix-blend-multiply" />
      </span>
    </div>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

type HomepageFooterProps = {
  className?: string;
};

function ColumnHeading({
  icon: Icon,
  chip,
  children,
}: {
  icon: typeof House;
  chip: string;
  children: ReactNode;
}) {
  return (
    <h3 className="mb-4 flex items-center gap-3 text-base font-bold text-foreground">
      <span className={cn("grid size-10 place-items-center rounded-xl", chip)}>
        <Icon className="size-5" />
      </span>
      {children}
    </h3>
  );
}

const supportLinkClass =
  "text-sm text-slate-600 dark:text-slate-300 transition-colors hover:text-[#b3141b]";

const linkClass =
  "group flex items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-300 transition-colors hover:text-[#b3141b]";

export function HomepageFooter({ className }: HomepageFooterProps) {
  const config = useStoreConfig();
  const logo = useStoreLogo();
  const { email, phone, address, hours } = config.contact;
  // Admin → Settings → Pages → Footer Support links
  const supportLinks = config.footer.supportLinks.filter((l) => l.enabled && l.label && l.href);
  const activeSocials = socials
    .map((s) => ({ ...s, href: config.social[s.key] }))
    .filter((s): s is typeof s & { href: string } => !!s.href);
  const year = new Date().getFullYear();
  const theme = useSiteTheme();
  // Show first 10 categories in the footer
  const footerCategories = useCatalog().categories.slice(0, 10);

  return (
    <footer
      aria-label="Site footer"
      className={cn("relative mt-12 overflow-hidden bg-[var(--theme-footer-bg)]", className)}
    >
      {/* ── Top skyline + kites ──────────────────────────────────────── */}
      <div className="relative">
        {theme === "tihar" ? (
          <TopSkyline />
        ) : theme === "winter" ? (
          <div className="pointer-events-none relative h-16" aria-hidden>
            <SnowPeaks className="absolute inset-0 h-full w-full" back="#c9d6e6" front="#e9eef4" />
          </div>
        ) : theme === "holi" ? (
          <div className="pointer-events-none relative h-14" aria-hidden>
            <ColorSplash className="absolute -top-2 left-[6%] h-16 w-20 opacity-80" />
            <ColorSplash
              className="absolute -top-3 right-[10%] h-20 w-24 opacity-80"
              colors={["#facc15", "#3b82f6", "#ec4899", "#22c55e", "#a855f7", "#f97316"]}
            />
            <ColorSplash className="absolute top-1 left-[45%] h-10 w-12 opacity-60" />
          </div>
        ) : (
          <div className="h-8" />
        )}
        <Kite
          className="pointer-events-none absolute left-[40%] top-4 hidden h-12 w-7 md:block"
          colors={["#3b82f6", "#f472b6"]}
        />
        <Kite
          className="pointer-events-none absolute right-[22%] top-6 hidden h-10 w-6 md:block"
          colors={["#22d3ee", "#facc15"]}
          delay={0.8}
        />
        <Kite
          className="pointer-events-none absolute right-[18%] top-10 hidden h-12 w-7 lg:block"
          colors={["#ef4444", "#fb923c"]}
          delay={1.5}
        />
      </div>

      {/* Marigold garlands down both sides */}
      <div className="pointer-events-none absolute left-0 top-0 hidden h-[70%] gap-0.5 sm:flex">
        <MarigoldStrand className="h-full w-6" count={26} />
        <MarigoldStrand className="h-[70%] w-5" count={18} />
      </div>
      <div className="pointer-events-none absolute right-0 top-0 hidden h-[45%] sm:flex">
        <MarigoldStrand className="h-full w-6" count={16} />
      </div>

      {/* ── Main content ─────────────────────────────────────────────── */}
      <div className="relative mx-auto max-w-7xl px-6 pb-10 pt-2 sm:px-10 md:px-12">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 xl:grid-cols-[1.2fr_1fr_1fr_1fr_1.3fr] lg:divide-x lg:divide-[var(--theme-footer-divide)]">
          {/* Brand column */}
          <div className="lg:pr-6 xl:pr-8">
            <Link
              to="/"
              className="group mb-4 flex items-center gap-3"
              aria-label={`${config.name} — home`}
            >
              {logo ? (
                <img
                  src={imgUrl(logo, 64)}
                  alt=""
                  className="size-12 rounded-xl object-contain shadow-lg"
                />
              ) : (
                <span className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground shadow-lg">
                  <Lightbulb className="size-6" />
                </span>
              )}
              <span className="leading-tight">
                <span className="block text-2xl font-bold tracking-tight text-foreground">
                  {config.name}
                </span>
                {config.slogan && (
                  <span className="block text-xs text-muted-foreground">{config.slogan}</span>
                )}
              </span>
            </Link>

            <p className="mb-5 max-w-[280px] text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {config.tagline}
            </p>

            <ul className="mb-6 space-y-3 text-sm text-slate-700 dark:text-slate-200">
              {email && (
                <li className="flex items-center gap-3">
                  <Mail className="size-4 shrink-0 text-primary" />
                  <a href={`mailto:${email}`} className="break-all hover:text-[#b3141b]">
                    {email}
                  </a>
                </li>
              )}
              {phone && (
                <li className="flex items-center gap-3">
                  <Phone className="size-4 shrink-0 text-primary" />
                  <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="hover:text-[#b3141b]">
                    {phone}
                  </a>
                </li>
              )}
              {address && (
                <li className="flex items-center gap-3">
                  <MapPin className="size-4 shrink-0 text-primary" />
                  <span className="whitespace-pre-line">{address}</span>
                </li>
              )}
              {hours && (
                <li className="flex items-center gap-3">
                  <Clock className="size-4 shrink-0 text-primary" />
                  <span>{hours}</span>
                </li>
              )}
            </ul>

            {activeSocials.length > 0 && (
              <h4 className="mb-3 text-sm font-bold text-foreground">Follow Us</h4>
            )}
            <div className="flex flex-wrap gap-2.5">
              {activeSocials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className={cn(
                    "grid size-10 place-items-center rounded-lg text-white shadow-md transition-transform hover:scale-105",
                    s.bg,
                  )}
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Quick links */}
          <div className="lg:px-6 xl:px-8">
            <ColumnHeading icon={House} chip="bg-red-100 text-red-600">
              Quick Links
            </ColumnHeading>
            <ul className="space-y-3">
              {quickLinks.map((l) => (
                <li key={l.href}>
                  <Link to={l.href} className={linkClass}>
                    {l.label}
                    <ChevronRight className="size-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories */}
          <div className="lg:px-6 xl:px-8">
            <ColumnHeading icon={LayoutGrid} chip="bg-amber-100 text-amber-600">
              Categories
            </ColumnHeading>
            <ul className="space-y-2">
              {footerCategories.map((cat) => (
                <li key={cat.slug}>
                  <Link to="/shop" search={{ cat: cat.slug }} className={linkClass}>
                    {cat.label}
                    <ChevronRight className="size-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support & App */}
          <div className="lg:px-6 xl:px-8">
            <ColumnHeading icon={Headset} chip="bg-emerald-100 text-emerald-600">
              Support
            </ColumnHeading>
            <ul className="mb-5 space-y-3">
              {supportLinks.map((l, i) => (
                <li key={i}>
                  {l.href.startsWith("/") ? (
                    <Link to={l.href} className={supportLinkClass}>
                      {l.label}
                    </Link>
                  ) : (
                    <a
                      href={l.href}
                      className={supportLinkClass}
                      {...(l.href.startsWith("http")
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                    >
                      {l.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>

            {config.apps.googlePlay && (
              <>
                <h4 className="mb-3 text-sm font-bold text-foreground">Download App</h4>
                <a
                  href={config.apps.googlePlay}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 rounded-lg bg-black px-3 py-2 text-white shadow-md transition-transform hover:scale-[1.02]"
                >
                  <svg viewBox="0 0 24 24" className="size-7" aria-hidden>
                    <path
                      d="M3.6 2.2 13.7 12 3.6 21.8c-.4-.2-.6-.7-.6-1.2V3.4c0-.5.2-1 .6-1.2Z"
                      fill="#00d7fe"
                    />
                    <path d="m16.8 8.9-3.1 3.1-10.1-9.8c.2-.1.5-.1.8.1l12.4 6.6Z" fill="#00f076" />
                    <path d="m16.8 15.1-12.4 6.6c-.3.2-.6.2-.8.1L13.7 12l3.1 3.1Z" fill="#ff3a44" />
                    <path
                      d="M20.2 12.9 16.8 15.1 13.7 12l3.1-3.1 3.4 2c.7.4.7 1.6 0 2Z"
                      fill="#ffd500"
                    />
                  </svg>
                  <span className="leading-none">
                    <span className="block whitespace-nowrap text-[10px] uppercase">Get it on</span>
                    <span className="block whitespace-nowrap text-lg font-semibold">
                      Google Play
                    </span>
                  </span>
                </a>
              </>
            )}
          </div>

          {/* Festive greeting (theme) */}
          {theme === "tihar" && (
            <div className="relative hidden min-h-[300px] xl:block xl:border-none">
              <div className="relative z-10 -mt-4 pl-6 text-center leading-[1.05]">
                <p
                  className="-rotate-6 text-[2.6rem] text-[#b3141b] drop-shadow-sm"
                  style={{ fontFamily: '"Kaushan Script", cursive' }}
                >
                  Dashain
                  <br />
                  <span className="pl-6">Tihar</span>
                  <br />
                  <span className="pl-2">Chhath</span>
                </p>
                <p
                  className="-mt-1 -rotate-6 text-3xl text-[#b3141b]"
                  style={{ fontFamily: "var(--font-festive)" }}
                >
                  को शुभकामना
                </p>
              </div>
              <GreetingScene className="absolute -bottom-10 -right-6 w-[calc(100%+3rem)] max-w-none [mask-image:linear-gradient(to_right,transparent,black_35%)]" />
              <div className="pointer-events-none absolute -bottom-8 right-0 z-10 flex gap-3">
                <Diya className="h-9 w-11" />
                <Diya className="h-8 w-10" delay={0.4} />
                <Diya className="h-9 w-11" delay={0.8} />
              </div>
            </div>
          )}
          {theme === "winter" && (
            <div className="relative hidden min-h-[260px] overflow-hidden xl:block xl:border-none">
              <div className="relative z-10 pl-6 pt-10 leading-tight">
                <p className="text-4xl font-black uppercase tracking-tight text-[#13233f]">
                  Winter
                  <br />
                  Sale
                </p>
                <p
                  className="mt-2 text-xl font-bold text-[#13233f]/70"
                  style={{ fontFamily: "var(--font-devanagari)" }}
                >
                  न्यानो जाडो, उज्यालो घर
                </p>
              </div>
            </div>
          )}
          {theme === "holi" && (
            <div className="relative hidden min-h-[260px] xl:block xl:border-none">
              <ColorSplash className="absolute inset-x-4 top-6 h-48 opacity-60" />
              <div className="relative z-10 pl-6 pt-10 text-center leading-tight">
                <p
                  className="-rotate-6 bg-gradient-to-r from-pink-600 via-purple-600 to-amber-500 bg-clip-text text-[3rem] text-transparent drop-shadow-sm"
                  style={{ fontFamily: '"Kaushan Script", cursive' }}
                >
                  Happy Holi
                </p>
                <p
                  className="mt-1 -rotate-6 text-2xl text-purple-800"
                  style={{ fontFamily: "var(--font-festive)" }}
                >
                  रंगहरूको पर्वको शुभकामना
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Diya in the bottom-left corner */}
      <div className="pointer-events-none absolute bottom-[7.5rem] left-0 hidden lg:block">
        <Diya className="h-10 w-12" delay={0.3} />
      </div>

      {/* ── Maroon trust band ────────────────────────────────────────── */}
      <div className="relative bg-gradient-to-r from-[var(--theme-band-from)] via-[var(--theme-band-via)] to-[var(--theme-band-from)] text-white">
        <svg
          viewBox="0 0 1400 20"
          preserveAspectRatio="none"
          className="absolute -top-[19px] left-0 h-5 w-full"
          aria-hidden
        >
          <path
            d="M0 20 Q 350 0 700 12 T 1400 4 V20 Z"
            style={{ fill: "var(--theme-band-edge)" }}
          />
          <path
            d="M0 20 Q 350 0 700 12 T 1400 4"
            style={{ stroke: "var(--theme-band-stroke)" }}
            strokeWidth="2.5"
            fill="none"
          />
        </svg>
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-6 py-6 sm:px-10 lg:flex-row lg:justify-between">
          <ul className="grid w-full grid-cols-2 gap-4 sm:grid-cols-3 lg:flex lg:w-auto lg:divide-x lg:divide-white/20">
            {trustItems.map(({ icon: Icon, title, sub }) => (
              <li key={title} className="flex items-center gap-3 lg:px-6 lg:first:pl-0">
                <Icon
                  className="size-8 shrink-0 text-[var(--theme-highlight)]"
                  strokeWidth={1.75}
                />
                <span className="text-sm leading-tight">
                  <span className="block font-semibold">{title}</span>
                  <span className="text-white/80">{sub}</span>
                </span>
              </li>
            ))}
          </ul>
          <p
            className="text-festive-gold shrink-0 -rotate-3 text-center text-2xl leading-tight"
            style={{ fontFamily: "var(--font-festive)" }}
          >
            उज्यालो घर,
            <br />
            उज्यालो भविष्य
          </p>
        </div>

        {/* ── Bottom bar ─────────────────────────────────────────────── */}
        <div className="border-t border-white/15 bg-[var(--theme-band-bottom)]">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-4 sm:px-10 md:flex-row">
            <p className="text-sm text-white/85">
              © {year} {config.name}. All rights reserved.
            </p>
            <div className="flex gap-5 text-xs text-white/75">
              <Link to="/blog" className="hover:text-white">
                Blog
              </Link>
              <Link to="/privacy" className="hover:text-white">
                Privacy
              </Link>
              <Link to="/terms" className="hover:text-white">
                Terms
              </Link>
              <Link to="/sitemap" className="hover:text-white">
                Sitemap
              </Link>
            </div>
            <PaymentMarks />
          </div>
        </div>
      </div>
    </footer>
  );
}
