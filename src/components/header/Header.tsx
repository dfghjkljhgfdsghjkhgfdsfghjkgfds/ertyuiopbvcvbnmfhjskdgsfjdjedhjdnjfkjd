import { confirmLogout } from "@/lib/confirm-logout";
import * as React from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowLeft,
  Bell,
  ChevronDown,
  ChevronRight,
  Clock3,
  LayoutGrid,
  Menu,
  Phone,
  Search,
  Truck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import { useCatalog, useStoreConfig } from "@/providers/StoreProvider";
import { useUnreadNotificationCount } from "@/lib/notification-read";
import { formatPrice } from "@/config/store";
import { HeaderLogo } from "@/components/header/HeaderLogo";
import { HeaderSearchBar } from "@/components/header/HeaderSearchBar";
import { ProfileMenu } from "@/components/header/ProfileMenu";
import { CartButton } from "@/components/header/CartButton";
import { imgUrl } from "@/lib/image-url";
import { DeliveryLocationButton, DeliveryLocationDialog } from "@/components/header/DeliveryLocation";

/**
 * HEADER — grocery wholesale storefront
 * ─────────────────────────────────────────────────────────────────────────────
 *  1. Utility bar   — delivery promise · hours / phone (scrolls away)
 *  2. Main row      — logo · search · notifications · account · cart (sticky)
 *  3. Nav bar       — All Departments mega-menu · page links · price-unlock CTA
 *  Mobile: logo + icons, a search button row and a department chip scroller.
 */

const STORE_LINKS = [
  { to: "/", label: "Home" },
  { to: "/shop", label: "Shop All" },
  { to: "/quick-order", label: "Quick Order" },
  { to: "/specials", label: "Offers" },
  { to: "/categories", label: "Departments" },
  { to: "/brands", label: "Brands" },
  { to: "/contact", label: "Contact" },
] as const;

/** Orange nav visibility: hidden while scrolling down, back on scroll up / at the top. */
const NAV_THRESHOLD = 10; // px of scroll before the direction counts
const NAV_HEIGHT = 48; // h-12 — nothing hides until the nav spacer has scrolled away

function useNavVisible(): boolean {
  const [visible, setVisible] = React.useState(true);
  React.useEffect(() => {
    let lastY = window.scrollY;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = Math.max(window.scrollY, 0);
      if (y <= NAV_THRESHOLD) {
        setVisible(true);
        lastY = y;
        return;
      }
      const delta = y - lastY;
      if (Math.abs(delta) < NAV_THRESHOLD) return;
      if (delta > 0) {
        if (y > NAV_HEIGHT) setVisible(false);
      } else {
        setVisible(true);
      }
      lastY = y;
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);
  return visible;
}

export function Header() {
  const { user } = useAuth();
  const config = useStoreConfig();
  const unread = useUnreadNotificationCount(!!user);
  const isHome = useRouterState({ select: (st) => st.location.pathname === "/" });
  const isProduct = useRouterState({ select: (st) => st.location.pathname.startsWith("/product/") });
  const [mobileSearchOpen, setMobileSearchOpen] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const free = config.shipping.freeShippingThreshold;
  const navVisible = useNavVisible();

  return (
    <>
      {/* ── 1. Utility bar ─────────────────────────────────────────────── */}
      <div className="hidden [background:var(--topbar-bg)] text-[12px] text-white/90 md:block">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-3 md:px-6">
          <p className="flex min-w-0 items-center gap-2 truncate">
            <Truck className="size-3.5 shrink-0 text-[var(--theme-highlight)]" aria-hidden />
            <span className="truncate">
              {free ? (
                <>
                  <strong className="font-semibold text-white">Free Texas delivery</strong> on orders over{" "}
                  {formatPrice(free, config)}
                </>
              ) : (
                <strong className="font-semibold text-white">Wholesale grocery delivery across Texas</strong>
              )}

            </span>
          </p>
          <div className="hidden shrink-0 items-center gap-4 md:flex">
            {config.contact.hours && (
              <span className="flex items-center gap-1.5">
                <Clock3 className="size-3.5" aria-hidden />
                {config.contact.hours}
              </span>
            )}
            {config.contact.phone && (
              <a href={`tel:${config.contact.phone}`} className="flex items-center gap-1.5 hover:text-white">
                <Phone className="size-3.5" aria-hidden />
                {config.contact.phone}
              </a>
            )}
            <Link to="/orders" className="hover:text-white">
              Track order
            </Link>
            <Link to="/contact" className="hover:text-white">
              Help
            </Link>
          </div>
        </div>
      </div>

      <DeliveryLocationDialog />

      {/* ── 2 + 3. Sticky header ────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 shadow-[var(--shadow-xs)] backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2.5 sm:gap-3 md:gap-6 md:px-6 md:py-3.5">
          <HeaderLogo className="shrink-0" />
          <DeliveryLocationButton className="hidden shrink-0 lg:flex" />

          <div className="hidden flex-1 md:flex">
            <HeaderSearchBar variant="default" className="w-full" />
          </div>
          <div className="min-w-[2px] flex-1 md:hidden" />

          <div className="flex shrink-0 items-center gap-1 md:gap-2">
            <Link
              to="/notifications"
              aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
              className="relative grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-brand-soft hover:text-primary"
            >
              <Bell className="size-5" />
              {unread > 0 && (
                <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-card bg-pop px-1 text-[10px] font-bold leading-none text-pop-foreground">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
            <ProfileMenu className="hidden md:block" />
            <div className="hidden md:block">
              <CartButton variant="pill" />
            </div>
            {/* Mobile: the bottom bar has the basket — only product pages (no bottom bar) need it here */}
            {isProduct && (
              <div className="md:hidden">
                <CartButton variant="icon" />
              </div>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-brand-soft hover:text-primary md:hidden"
            >
              <Menu className="size-5" />
            </button>
          </div>
        </div>

        {/* Mobile search */}
        <div className="px-3 pb-2.5 md:hidden">
          <DeliveryLocationButton compact className="mb-2 w-full" />
          <button
            type="button"
            onClick={() => setMobileSearchOpen(true)}
            className="flex h-11 w-full items-center gap-3 rounded-full border border-border bg-secondary/60 px-4 text-sm text-muted-foreground"
            aria-label="Open product search"
          >
            <Search className="size-4.5 text-primary" />
            <span>Search groceries, brands, SKU…</span>
          </button>
        </div>

        {/* Desktop nav bar — hangs below the main row so hiding it never shifts the page */}
        <div
          className="pointer-events-none absolute inset-x-0 top-full hidden md:block [clip-path:inset(0_0_-100vh_0)]"
          data-nav-visible={navVisible}
        >
        <nav
          aria-label="Main"
          aria-hidden={!navVisible}
          inert={!navVisible}
          className={cn(
            "text-[var(--nav-fg)] [background:var(--nav-bg)] transition-transform duration-[250ms] ease-in-out motion-reduce:transition-none",
            navVisible ? "pointer-events-auto translate-y-0" : "-translate-y-full",
          )}
        >
          <div className="mx-auto flex h-12 max-w-7xl items-center gap-1 px-4 lg:px-6">
            <DepartmentsMenu />
            <ul className="ml-2 flex items-center">
              {STORE_LINKS.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.to as "/"}
                    className="relative flex h-12 items-center gap-1.5 whitespace-nowrap px-2 text-sm font-medium lg:px-3 text-[var(--nav-fg)]/85 xl:px-3.5 transition-colors hover:bg-[color-mix(in_oklab,var(--nav-fg)_8%,transparent)] hover:text-[var(--nav-fg)]"
                    activeOptions={{ exact: true, includeHash: false }}
                    activeProps={{ className: "!text-[var(--nav-fg)] font-semibold after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t after:bg-[var(--theme-highlight)]" }}
                  >
                    {"hot" in l && (
                      <span className="inline-flex size-1.5 rounded-full bg-pop" aria-hidden />
                    )}
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>
        </div>

        {/* Mobile department chips (homepage) */}
        {isHome && <MobileDepartmentChips />}
      </header>
      {/* Reserves the nav bar's height in the page flow (the nav itself overlays it) */}
      <div className="hidden h-12 md:block" aria-hidden />

      {mobileSearchOpen && <MobileSearchOverlay onClose={() => setMobileSearchOpen(false)} />}
      {mobileMenuOpen && <MobileMenuDrawer onClose={() => setMobileMenuOpen(false)} />}
    </>
  );
}

// ─── All Departments mega-menu ────────────────────────────────────────────────

function DepartmentsMenu() {
  const { categories } = useCatalog();
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const ref = React.useRef<HTMLDivElement>(null);
  const pathname = useRouterState({ select: (s) => s.location.href });

  React.useEffect(() => setOpen(false), [pathname]);
  React.useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = categories[active];

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        aria-expanded={open}
        className="flex h-12 items-center gap-2 whitespace-nowrap bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-[var(--primary-hover)]"
      >
        <LayoutGrid className="size-4" />
        All Departments
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && categories.length > 0 && (
        <div className="absolute left-0 top-full z-50 flex w-[720px] overflow-hidden rounded-b-2xl border border-border bg-card text-foreground shadow-[var(--shadow-lg)] animate-in fade-in-0 slide-in-from-top-1 duration-150">
          <ul className="w-64 shrink-0 border-r border-border bg-secondary/40 py-2">
            {categories.map((c, i) => (
              <li key={c.id}>
                <Link
                  to="/shop"
                  search={{ cat: c.slug }}
                  onMouseEnter={() => setActive(i)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-2 text-sm font-medium transition-colors",
                    i === active ? "bg-card text-primary" : "hover:bg-card/70",
                  )}
                >
                  <CatThumb image={c.image} className="size-7" />
                  <span className="flex-1 truncate">{c.label}</span>
                  <ChevronRight className="size-3.5 opacity-50" />
                </Link>
              </li>
            ))}
          </ul>
          {current && (
            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold">{current.label}</h3>
                <Link to="/shop" search={{ cat: current.slug }} className="text-xs font-bold text-primary hover:underline">
                  Shop all →
                </Link>
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-1.5">
                {current.subcategories.map((s) => (
                  <li key={s.id ?? s.slug}>
                    <Link
                      to="/shop"
                      search={{ cat: current.slug, sub: s.slug }}
                      className="block rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-brand-soft hover:text-primary"
                    >
                      {s.label}
                    </Link>
                  </li>
                ))}
              </ul>
              {current.image && (
                <Link
                  to="/shop"
                  search={{ cat: current.slug }}
                  className="relative mt-auto block h-32 overflow-hidden rounded-xl"
                >
                  <img src={current.image} alt="" className="size-full object-cover" loading="lazy" />
                  <span className="absolute inset-0 bg-gradient-to-r from-brand-deep/80 to-transparent" />
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-extrabold text-white">
                    Fresh {current.label}
                  </span>
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Mobile department chips ──────────────────────────────────────────────────

function MobileDepartmentChips() {
  const { categories } = useCatalog();
  if (categories.length === 0) return null;
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-2.5 md:hidden">
      {categories.map((c) => (
        <Link
          key={c.id}
          to="/shop"
          search={{ cat: c.slug }}
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground"
        >
          <CatThumb image={c.image} className="size-5" />
          {c.label}
        </Link>
      ))}
    </div>
  );
}

// ─── Mobile search overlay ────────────────────────────────────────────────────

const RECENT_KEY = "grocery-recent-searches";

function MobileSearchOverlay({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = React.useState("");
  const [recent, setRecent] = React.useState<string[]>([]);

  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
      if (Array.isArray(saved)) setRecent(saved.filter((x): x is string => typeof x === "string").slice(0, 8));
    } catch {
      setRecent([]);
    }
  }, []);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  function save(items: string[]) {
    setRecent(items);
    localStorage.setItem(RECENT_KEY, JSON.stringify(items));
  }
  function run(term: string) {
    const v = term.trim();
    if (!v) return;
    save([v, ...recent.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, 8));
    navigate({ to: "/shop", search: { q: v } });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-background md:hidden" role="dialog" aria-modal="true" aria-label="Search">
      <div className="flex h-14 items-center gap-3 border-b border-border px-4">
        <button type="button" onClick={onClose} aria-label="Close search" className="grid size-9 place-items-center rounded-full hover:bg-accent">
          <ArrowLeft className="size-5" />
        </button>
        <span className="text-base font-bold">Search</span>
      </div>
      <div className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(query);
          }}
          className="relative"
        >
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search groceries"
            className="h-12 w-full rounded-full border border-border bg-card px-5 pr-12 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          <button type="submit" aria-label="Search" className="absolute right-1 top-1 grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
            <Search className="size-4.5" />
          </button>
        </form>
        <div className="mt-5 flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-sm font-bold">Recent</h2>
          {recent.length > 0 && (
            <button type="button" onClick={() => save([])} className="text-sm font-medium text-primary">
              Clear all
            </button>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Your recent searches will appear here.</p>
        ) : (
          <ul>
            {recent.map((item) => (
              <li key={item} className="flex items-center gap-3 border-b border-border/70 py-3.5">
                <Clock3 className="size-4 text-muted-foreground" />
                <button type="button" onClick={() => run(item)} className="min-w-0 flex-1 truncate text-left text-sm font-semibold">
                  {item}
                </button>
                <button type="button" onClick={() => save(recent.filter((r) => r !== item))} aria-label={`Remove ${item}`} className="grid size-8 place-items-center text-muted-foreground">
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ─── Mobile menu drawer ───────────────────────────────────────────────────────

function MobileMenuDrawer({ onClose }: { onClose: () => void }) {
  const { user, logout } = useAuth();
  const { categories } = useCatalog();
  const navigate = useNavigate();

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm animate-in fade-in-0 md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="absolute right-0 top-0 flex h-full w-[300px] flex-col bg-card shadow-[var(--shadow-lg)] animate-in slide-in-from-right duration-200">
        <div className="flex items-center justify-between bg-primary px-4 py-3 text-primary-foreground">
          <span className="text-base font-bold">Menu</span>
          <button type="button" onClick={onClose} aria-label="Close menu" className="grid size-9 place-items-center rounded-full hover:bg-primary-foreground/15">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {user ? (
            <div className="mb-4 rounded-xl bg-brand-soft p-3">
              <p className="text-sm font-bold">{user.name}</p>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
          ) : (
            <div className="mb-4 rounded-xl bg-brand-soft p-3">
              <p className="text-sm font-bold">Wholesale prices are for businesses</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Register free to see prices and order.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link to="/auth" search={{ tab: "login" }} onClick={onClose} className="rounded-full border border-primary py-2 text-center text-sm font-semibold text-primary">
                  Sign in
                </Link>
                <Link to="/auth" search={{ tab: "register" }} onClick={onClose} className="rounded-full bg-primary py-2 text-center text-sm font-semibold text-primary-foreground">
                  Register
                </Link>
              </div>
            </div>
          )}
          <nav className="space-y-0.5">
            {STORE_LINKS.map((l) => (
              <Link key={l.label} to={l.to as "/"} onClick={onClose} className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent">
                {l.label}
              </Link>
            ))}
            {user && (
              <>
                <Link to="/orders" onClick={onClose} className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent">
                  My orders
                </Link>
                <Link to="/quick-order" onClick={onClose} className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent">
                  Quick order &amp; buy again
                </Link>
                <Link to="/settings" onClick={onClose} className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent">
                  Account settings
                </Link>
              </>
            )}
          </nav>
          <p className="mt-5 px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Departments</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {categories.map((c) => (
              <Link
                key={c.id}
                to="/shop"
                search={{ cat: c.slug }}
                onClick={onClose}
                className="flex items-center gap-2 rounded-lg border border-border px-2 py-2 text-xs font-semibold"
              >
                <CatThumb image={c.image} className="size-5" />
                <span className="truncate">{c.label}</span>
              </Link>
            ))}
          </div>
        </div>
        {user && (
          <div className="border-t border-border p-4">
            <button
              type="button"
              onClick={async () => {
                if (!(await confirmLogout())) return;
                logout();
                onClose();
                navigate({ to: "/" });
              }}
              className="w-full rounded-full bg-destructive/10 py-2.5 text-sm font-semibold text-destructive hover:bg-destructive/20"
            >
              Log out
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Small round category photo used in menus and chips */
function CatThumb({ image, className }: { image: string | null | undefined; className?: string }) {
  return (
    <span className={cn("block shrink-0 overflow-hidden rounded-full bg-secondary", className)}>
      {image && <img src={imgUrl(image, 64)} alt="" loading="lazy" className="size-full object-cover" />}
    </span>
  );
}
