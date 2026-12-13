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
import { getSession, logoutUser } from "@/lib/auth-server";
import type { PublicUser } from "@/lib/auth-types";

type AuthContextValue = {
  user: PublicUser | null;
  setUser: (user: PublicUser | null) => void;
  logout: () => void;
};

const AuthCtx = createContext<AuthContextValue>({
  user: null,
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

  // Restore the signed-in customer after a page load (the session lives in an
  // httpOnly cookie, so only the server can tell us who it is).
  useEffect(() => {
    // Admin pages use their own (separate) admin session.
    if (initialUser || isAdminBrowserPath(window.location.pathname)) return;
    getSession()
      .then((res) => {
        if (res.user) setUserState((current) => current ?? res.user);
      })
      .catch(() => {
        // stay signed-out in the UI
      });
  }, [initialUser]);

  const setUser = useCallback((u: PublicUser | null) => {
    setUserState(u);
  }, []);

  const logout = useCallback(() => {
    setUserState(null);
    // Always end the server session too (idempotent if already signed out), then
    // hard-reload so every page re-renders with prices hidden (B2B price gate).
    logoutUser()
      .catch(() => {})
      .finally(() => {
        if (typeof window !== "undefined") window.location.assign("/");
      });
  }, []);

  return <AuthCtx.Provider value={{ user, setUser, logout }}>{children}</AuthCtx.Provider>;
}
