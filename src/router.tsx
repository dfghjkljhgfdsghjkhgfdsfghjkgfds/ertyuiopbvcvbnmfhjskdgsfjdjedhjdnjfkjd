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
    path.startsWith("/admin") &&
    !path.startsWith("/admin/login") &&
    /Authentication required/i.test(message)
  ) {
    const back = encodeURIComponent(path + window.location.search);
    window.location.assign(`/admin/login?redirect=${back}`);
  }
}

export const getRouter = () => {
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handleAuthError }),
    mutationCache: new MutationCache({ onError: handleAuthError }),
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
