/**
 * ADMIN LOGOUT SERVER FUNCTION — LightMart
 * Safe to import from client components.
 */

import { createServerFn } from "@tanstack/react-start";

export const adminLogout = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ success: true }> => {
    const { adminLogoutImpl } = await import("./auth.server");
    return adminLogoutImpl();
  },
);
