import { ADMIN_PUBLIC_PATH, adminPathRewrite, isAdminBrowserPath } from "@/lib/admin-path";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

/**
 * When an admin server function reports the session is gone, send the user to
 * the admin login (and back here afterwards) instead of showing raw errors.
 */
function handleAuthError(error: unknown) {
  if (typeof window === "undefined") return;
  const message = error instanceof Error ? error.message : String(error);
  const path = window.location.pathname;
  if (
    isAdminBrowserPath(path) &&
    !path.startsWith(`${ADMIN_PUBLIC_PATH}/login`) &&
    /Authentication required/i.test(message)
  ) {
    const back = encodeURIComponent(path + window.location.search);
    window.location.assign(`${ADMIN_PUBLIC_PATH}/login?redirect=${back}`);
  }
}

export const getRouter = () => {
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handleAuthError }),
    mutationCache: new MutationCache({ onError: handleAuthError }),
    defaultOptions: {
      queries: {
        // Every server call crosses to a distant database — reuse what we
        // already have for a bit instead of refetching on each mount.
        staleTime: 30_000,
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    // Admin panel is served at /A1S2D3 (see lib/admin-path.ts)
    rewrite: adminPathRewrite,
    scrollRestoration: true,
    // Start loading a page when the user hovers / touches its link
    defaultPreload: "intent",
    defaultPreloadDelay: 50,
    // Don't re-run route loaders (root bootstrap, homepage…) on every navigation
    defaultStaleTime: 30_000,
    defaultPreloadStaleTime: 30_000,
  });

  return router;
};
