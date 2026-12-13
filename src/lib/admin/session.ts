/**
 * ADMIN SESSION SERVER FUNCTION — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Exports ONLY the createServerFn wrapper.
 * Route files (admin.tsx, login.tsx) import from THIS file — never from
 * auth.server.ts directly — so the bundler's import-protection plugin sees
 * only the safe RPC bridge, not the raw server module imports.
 */

import { createServerFn } from "@tanstack/react-start";
import type { AdminSession } from "./auth-types";

// Lazy-import the server implementation so the module-level server imports
// in auth.server.ts are never evaluated in the client bundle.
export const getAdminSessionFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ admin: AdminSession } | { admin: null }> => {
    const { getAdminSessionServer } = await import("./auth.server");
    const session = await getAdminSessionServer();
    if (!session) return { admin: null };
    return { admin: session };
  },
);
