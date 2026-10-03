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
import { StoreProvider } from "@/providers/StoreProvider";
import { AuthProvider } from "@/providers/AuthProvider";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { storeConfig } from "@/config/store";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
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

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "LightMart - Best Batteries, Inverters & Lights Online Store in Nepal" },
      { name: "description", content: "Buy premium quality batteries, inverters, LED lights, ceiling lights, pendant lights, wall lights, and electrical accessories online at LightMart. Smarten, Havells, Philips, Brilliant brands. Free delivery across Nepal." },
      { name: "keywords", content: "batteries online nepal, inverter price nepal, LED lights nepal, Smarten battery, ceiling lights, pendant lights, wall lights, flood lights, jhumar lights, electrical accessories, power backup, solar panels, Havells, Philips, Brilliant" },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
      { property: "og:title", content: "LightMart - Best Batteries, Inverters & Lights Online Store" },
      { property: "og:description", content: "Buy premium quality batteries, inverters, LED lights and electrical accessories online. Smarten, Havells, Philips, Brilliant brands. Free delivery across Nepal." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://lightmart.com" },
      { property: "og:site_name", content: "LightMart" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "LightMart - Best Batteries, Inverters & Lights" },
      { name: "twitter:description", content: "Buy premium batteries, inverters, LED lights. Smarten, Havells, Philips brands." },
      { name: "theme-color", content: "#3b82f6" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "canonical", href: "https://lightmart.com" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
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
  return (
    <html lang="en">
      <head>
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
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAdminRoute = pathname.startsWith("/admin");

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider initialUser={null}>
        <StoreProvider>
          {isAdminRoute ? (
            // Admin routes: no storefront chrome — AdminLayout in admin.tsx handles the shell
            <Outlet />
          ) : (
            <div className="min-h-screen bg-background font-sans pb-20 md:pb-0">
              <Header />
              {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
              <Outlet />
              <BottomNav />
              {/* Cart drawer — mounted here so it's available on every page */}
              <CartDrawer />
            </div>
          )}
        </StoreProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
