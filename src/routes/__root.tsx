import { absoluteUrl } from "@/lib/seo";
import { COLOR_MODE_SCRIPT, useApplyColorMode } from "@/lib/color-mode";
import { ConfirmHost } from "@frontend/admin/shared/ConfirmHost";
import { activeTheme, THEME_PREVIEW_SCRIPT } from "@/lib/theme";
import { useThemePreview } from "@/components/theme/ThemeSwitcher";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { BottomNav } from "@/components/shop/BottomNav";
import { Header } from "@/components/header/Header";
import { SiteFooter } from "@/components/home/SiteFooter";
import { SubscribeBanner } from "@/components/home/SubscribeBanner";
import { MotionEffects } from "@/components/MotionEffects";
import { StoreProvider } from "@/providers/StoreProvider";
import { AuthProvider } from "@/providers/AuthProvider";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { Toaster } from "@/components/ui/sonner";
import { storeConfig } from "@/config/store";
import { loadBootstrap } from "@/lib/bootstrap-query";
import { NotFoundPage } from "@/components/NotFoundPage";

function NotFoundComponent() {
  return <NotFoundPage />;
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

const FALLBACK_TITLE = "ADS Wholesaler — B2B Grocery Supplier in Texas";
const FALLBACK_DESCRIPTION =
  "Wholesale groceries for Texas businesses — fresh produce, dairy, meat, pantry staples, beverages and household supplies by the case. Register free to see wholesale prices.";
const FALLBACK_KEYWORDS =
  "wholesale grocery texas, grocery distributor, restaurant supply, bulk groceries, wholesale produce, foodservice supplier";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Store settings + categories + brands from the DB (see getStorefrontBootstrap).
  // Cached for a minute so client-side navigation doesn't refetch on every click.
  // On DB failure the site still renders with the static config.
  loader: ({ context }) => loadBootstrap(context.queryClient),
  staleTime: 60_000,
  head: ({ loaderData }) => {
    const config = loaderData?.config ?? storeConfig;
    const seo = config.seo;
    const title = seo.metaTitle || FALLBACK_TITLE;
    const description = seo.metaDescription || FALLBACK_DESCRIPTION;
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title },
        { name: "description", content: description },
        { name: "keywords", content: seo.keywords || FALLBACK_KEYWORDS },
        {
          name: "robots",
          content: seo.allowIndexing
            ? "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
            : "noindex, nofollow",
        },
        ...(seo.googleVerification
          ? [{ name: "google-site-verification", content: seo.googleVerification }]
          : []),
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: config.name },
        { property: "og:locale", content: "en_US" },
        // Share image: Admin → Settings → SEO image, else the store logo (absolute URL)
        {
          property: "og:image",
          content: seo.ogImageUrl
            ? /^https?:\/\//.test(seo.ogImageUrl)
              ? seo.ogImageUrl
              : absoluteUrl(config.siteUrl, seo.ogImageUrl)
            : absoluteUrl(config.siteUrl, "/images/logoo.png"),
        },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "theme-color", content: "#f26b1d" },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        { rel: "manifest", href: "/manifest.webmanifest" },
        { rel: "apple-touch-icon", href: "/images/logoo.png" },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Fraunces:opsz,wght@9..144,600;9..144,800&display=swap",
        },
        {
          rel: "icon",
          type: "image/png",
          href:
            config.logoPath && config.logoPath !== storeConfig.logoPath && config.logoPath !== "/logo.svg" && config.logoPath !== "/images/logo.png"
              ? config.logoPath
              : "/images/logoo.png",
        },
      ],
    };
  },
  beforeLoad: async () => {
    // user context starts as null; AuthProvider manages state after login
    return { user: null };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const preview = useThemePreview();
  // Storefront theme (Admin → Settings → Theme); the admin panel keeps the base look.
  const theme = useRouterState({
    select: (s) => {
      if (s.location.pathname.startsWith("/admin")) return undefined;
      if (preview) return preview;
      const root = s.matches.find((m) => m.routeId === "__root__");
      const data = root?.loaderData as { config?: { display?: { theme?: unknown } } } | undefined;
      return activeTheme(data?.config?.display?.theme);
    },
  });
  return (
    <html lang="en" data-theme={theme} suppressHydrationWarning>
      <head>
        {/* Dark mode + previewed theme before first paint */}
        <script dangerouslySetInnerHTML={{ __html: COLOR_MODE_SCRIPT + THEME_PREVIEW_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const bootstrap = Route.useLoaderData();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAdminRoute = pathname.startsWith("/admin");
  // Shopper's light / dark choice; the admin panel always stays light
  useApplyColorMode(isAdminRoute);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((error) =>
        console.warn("Service worker registration failed", error),
      );
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider initialUser={null}>
        <StoreProvider
          config={bootstrap?.config ?? storeConfig}
          categories={bootstrap?.categories}
          brands={bootstrap?.brands}
        >
          {isAdminRoute ? (
            // Admin routes: no storefront chrome — AdminLayout in admin.tsx handles the shell
            <Outlet />
          ) : (
            <div className="min-h-screen bg-background font-sans pb-20 md:pb-0">

              <Header />
              {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
              <div key={pathname} className="page-enter">
                <Outlet />
              </div>
              <MotionEffects />
              {/* "Get the Best Wholesale Deals" — above the footer, not on sign-in / cart / checkout */}
              {!["/auth", "/cart", "/checkout"].some((p) => pathname.startsWith(p)) && (
                <SubscribeBanner className="-mb-12 mt-12 md:mt-16" />
              )}
              <SiteFooter />
              {/* Product pages use their own fixed "Add to cart / Buy now" bar on mobile */}
              {!pathname.startsWith("/product/") && <BottomNav />}
              {/* Cart drawer — mounted here so it's available on every page */}
              <CartDrawer />
              {/* "Messages" — chat with the seller (launcher hidden where a checkout bar sits) */}
              <ChatWidget
                className={
                  pathname === "/cart" || pathname === "/checkout" ? "hidden md:flex" : undefined
                }
                // Product pages have an "Add to cart / Buy now" bar at the bottom —
                // float a small round button above it instead of covering it.
                compact={pathname.startsWith("/product/")}
              />
            </div>
          )}
        </StoreProvider>
        {/* Styled confirm dialogs on the storefront (the admin mounts its own) */}
        {!isAdminRoute && <ConfirmHost />}
        {/* Toast notifications (admin save confirmations, storefront feedback) */}
        <Toaster position="top-center" richColors closeButton />
      </AuthProvider>
    </QueryClientProvider>
  );
}
