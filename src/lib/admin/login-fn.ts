/**
 * ADMIN LOGIN SERVER FUNCTION — ADS Wholesaler
 * Safe to import from client route files.
 * The server-only logic is lazy-imported inside the handler.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { PublicUser } from "@/lib/auth-types";

const adminLoginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const adminPinLogin = createServerFn({ method: "POST" })
  .validator(z.object({ pin: z.string().min(1, "PIN is required") }))
  .handler(async ({ data }): Promise<{ success: true } | { success: false; error: string }> => {
    const { adminPinLoginImpl } = await import("./auth.server");
    return adminPinLoginImpl(data);
  });

export const adminLogin = createServerFn({ method: "POST" })
  .validator(adminLoginSchema)
  .handler(
    async ({
      data,
    }): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> => {
      const { adminLoginImpl } = await import("./auth.server");
      return adminLoginImpl(data);
    },
  );
