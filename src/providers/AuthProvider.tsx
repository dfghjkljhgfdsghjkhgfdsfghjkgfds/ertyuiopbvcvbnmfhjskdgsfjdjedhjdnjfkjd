/**
 * AUTH CONTEXT — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides the authenticated user to the entire component tree.
 * Wraps StoreProvider in __root.tsx.
 *
 * Usage:
 *   const { user, setUser, logout } = useAuth();
 */

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import type { PublicUser } from "@/lib/auth";

type AuthContextValue = {
  user:    PublicUser | null;
  setUser: (user: PublicUser | null) => void;
  logout:  () => void;
};

const AuthCtx = createContext<AuthContextValue>({
  user:    null,
  setUser: () => {},
  logout:  () => {},
});

export function useAuth(): AuthContextValue {
  return useContext(AuthCtx);
}

type AuthProviderProps = {
  children:    ReactNode;
  initialUser: PublicUser | null;
};

export function AuthProvider({ children, initialUser }: AuthProviderProps) {
  const [user, setUserState] = useState<PublicUser | null>(initialUser);

  const setUser = useCallback((u: PublicUser | null) => {
    setUserState(u);
  }, []);

  const logout = useCallback(() => {
    setUserState(null);
  }, []);

  return (
    <AuthCtx.Provider value={{ user, setUser, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}
