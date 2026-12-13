/**
 * AUTH SERVER FUNCTIONS — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * CLIENT-SAFE: Only createServerFn wrappers with dynamic imports.
 * Actual DB/crypto logic lives in auth-impl.server.ts — never imported here
 * statically so the bundler keeps server-only packages out of the browser bundle.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { PublicUser } from "@/lib/auth-types";

async function loadAuthImpl() {
  return process.env["USE_DB"] !== "false"
    ? import("./auth-impl.server")
    : import("./auth-local.server");
}

// ─── Schemas (client-safe — no server imports) ────────────────────────────────

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9(][0-9\s()-]{6,19}$/, "Enter a valid phone number")
    .optional(),
  /** B2B: business details captured at registration */
  businessName: z.string().trim().min(2, "Enter your business name").max(120),
  businessType: z.string().trim().max(60).optional(),
  taxId: z.string().trim().max(40).optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Must include an uppercase letter")
    .regex(/[0-9]/, "Must include a number"),
});

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(/^$|^[+0-9][0-9\s-]{6,19}$/, "Enter a valid phone number")
    .nullable()
    .optional(),
  gender: z.enum(["", "male", "female", "other"]).nullable().optional(),
  dateOfBirth: z
    .string()
    .regex(/^$|^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
    .nullable()
    .optional(),
});

const updateAvatarSchema = z.object({
  /** data URL / base64 image, or null to remove the photo */
  image: z.string().max(5_000_000).nullable(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Must include an uppercase letter")
    .regex(/[0-9]/, "Must include a number"),
});

// ─── register ─────────────────────────────────────────────────────────────────

export const registerUser = createServerFn({ method: "POST" })
  .validator(registerSchema)
  .handler(
    async ({
      data,
    }): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> => {
      const { registerImpl } = await loadAuthImpl();
      return registerImpl(data);
    },
  );

// ─── login ────────────────────────────────────────────────────────────────────

export const loginUser = createServerFn({ method: "POST" })
  .validator(loginSchema)
  .handler(
    async ({
      data,
    }): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> => {
      const { loginImpl } = await loadAuthImpl();
      return loginImpl(data);
    },
  );

// ─── logout ───────────────────────────────────────────────────────────────────

export const logoutUser = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ success: true }> => {
    const { logoutImpl } = await loadAuthImpl();
    return logoutImpl();
  },
);

// ─── getSession ───────────────────────────────────────────────────────────────

export const getSession = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ user: PublicUser } | { user: null }> => {
    const { getSessionImpl } = await loadAuthImpl();
    return getSessionImpl();
  },
);

// ─── refreshSession ───────────────────────────────────────────────────────────

export const refreshSession = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ success: true; user: PublicUser } | { success: false }> => {
    const { refreshSessionImpl } = await loadAuthImpl();
    return refreshSessionImpl();
  },
);

// ─── updateProfile ────────────────────────────────────────────────────────────

export const updateProfile = createServerFn({ method: "POST" })
  .validator(updateProfileSchema)
  .handler(
    async ({
      data,
    }): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> => {
      const { updateProfileImpl } = await loadAuthImpl();
      return updateProfileImpl(data);
    },
  );

// ─── updateAvatar ─────────────────────────────────────────────────────────────

export const updateAvatar = createServerFn({ method: "POST" })
  .validator(updateAvatarSchema)
  .handler(
    async ({
      data,
    }): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> => {
      const { updateAvatarImpl } = await loadAuthImpl();
      return updateAvatarImpl(data.image);
    },
  );

// ─── changePassword ───────────────────────────────────────────────────────────

export const changePassword = createServerFn({ method: "POST" })
  .validator(changePasswordSchema)
  .handler(async ({ data }): Promise<{ success: true } | { success: false; error: string }> => {
    const { changePasswordImpl } = await loadAuthImpl();
    return changePasswordImpl(data);
  });

// ─── forgot password (email OTP) ──────────────────────────────────────────────

const strongPassword = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Must include an uppercase letter")
  .regex(/[0-9]/, "Must include a number");
const resetEmail = z.string().trim().email("Enter a valid email address").max(160);
const resetCode = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit code");

/** Step 1 — email a 6-digit code (same answer whether or not the account exists). */
export const requestPasswordResetFn = createServerFn({ method: "POST" })
  .validator(z.object({ email: resetEmail }))
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const { requestPasswordReset } = await import("./password-reset.server");
    return requestPasswordReset(data.email);
  });

/** Step 2 — check the code before asking for a new password. */
export const checkPasswordResetCodeFn = createServerFn({ method: "POST" })
  .validator(z.object({ email: resetEmail, code: resetCode }))
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const { checkPasswordResetCode } = await import("./password-reset.server");
    return checkPasswordResetCode(data.email, data.code);
  });

/** Step 3 — set the new password; shoppers are signed straight in. */
export const completePasswordResetFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: resetEmail,
      code: resetCode,
      password: strongPassword,
      signIn: z.boolean().default(true),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<{ ok: true; user: PublicUser | null } | { ok: false; error: string }> => {
      const { completePasswordReset } = await import("./password-reset.server");
      const r = await completePasswordReset(data.email, data.code, data.password);
      if (!r.ok) return r;
      if (!data.signIn) return { ok: true, user: null };
      const { startSession } = await import("@/lib/session.server");
      await startSession("customer", {
        id: r.user.id,
        email: r.user.email,
        name: r.user.name,
        role: r.user.role,
      });
      return { ok: true, user: r.user };
    },
  );
