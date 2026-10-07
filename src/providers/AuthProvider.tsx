<<<<<<< HEAD
// SHIM — canonical location moved to frontend/app/providers/AuthProvider.tsx
export * from "@frontend/app/providers/AuthProvider";
=======
/**
 * AUTH CONTEXT — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides the authenticated user to the entire component tree.
 * Wraps StoreProvider in __root.tsx.
 *
 * Usage:
 *   const { user, setUser, logout } = useAuth();
 */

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
    if (initialUser || window.location.pathname.startsWith("/admin")) return;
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
    // Always end the server session too (idempotent if already signed out).
    logoutUser().catch(() => {});
  }, []);

  return <AuthCtx.Provider value={{ user, setUser, logout }}>{children}</AuthCtx.Provider>;
}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
