/**
 * AUTH CONTEXT — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides the authenticated user to the entire component tree.
 * Wraps StoreProvider in __root.tsx.
 *
 * Usage:
 *   const { user, setUser, logout } = useAuth();
 */

import { isAdminBrowserPath } from "@/lib/admin-path";
import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { getSession, logoutUser } from "@/lib/auth-server";
import type { PublicUser } from "@/lib/auth-types";

type AuthContextValue = {
  user: PublicUser | null;
  authResolved: boolean;
  setUser: (user: PublicUser | null) => void;
  logout: () => void;
};

const AuthCtx = createContext<AuthContextValue>({
  user: null,
  authResolved: false,
  setUser: () => {},
  logout: () => {},
});

export function useAuth(): AuthContextValue {
  return useContext(AuthCtx);
}

type AuthProviderProps = {
  children: ReactNode;
  initialUser: PublicUser | null;
};

export function AuthProvider({ children, initialUser }: AuthProviderProps) {
  const [user, setUserState] = useState<PublicUser | null>(initialUser);
  const [authResolved, setAuthResolved] = useState<boolean>(!!initialUser);
  const queryClient = useQueryClient();
  const router = useRouter();

  // Restore the signed-in customer after a page load (the session lives in an
  // httpOnly cookie, so only the server can tell us who it is).
  useEffect(() => {
    // Admin pages use their own (separate) admin session.
    if (initialUser || isAdminBrowserPath(window.location.pathname)) {
      setAuthResolved(true);
      return;
    }
    getSession()
      .then((res) => {
        if (res.user) {
          setUserState((current) => current ?? res.user);
          void queryClient.invalidateQueries();
          void router.invalidate();
        }
      })
      .catch(() => {
        // stay signed-out in the UI
      })
      .finally(() => {
        setAuthResolved(true);
      });
  }, [initialUser, queryClient, router]);

  const setUser = useCallback(
    (u: PublicUser | null) => {
      setUserState(u);
      setAuthResolved(true);
      if (u) {
        void queryClient.invalidateQueries();
        void router.invalidate();
      }
    },
    [queryClient, router],
  );

  const logout = useCallback(() => {
    setUserState(null);
    setAuthResolved(true);
    try {
      localStorage.removeItem("lm_cart_v1");
      localStorage.removeItem("lm_cart_unselected_v1");
    } catch {
      // ignore storage errors
    }
    queryClient.clear();
    // Always end the server session too (idempotent if already signed out), then
    // hard-reload so every page re-renders with prices hidden (B2B price gate).
    logoutUser()
      .catch(() => {})
      .finally(() => {
        if (typeof window !== "undefined") window.location.assign("/");
      });
  }, [queryClient]);

  return (
    <AuthCtx.Provider value={{ user, authResolved, setUser, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}
