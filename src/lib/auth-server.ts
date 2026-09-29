/**
 * AUTH SERVER FUNCTIONS — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * TanStack Start server functions using the correct server-core APIs:
 *   getCookie / setCookie / deleteCookie from @tanstack/react-start/server
 *   getRequestIP for rate limiting
 */

import { createServerFn } from "@tanstack/react-start";
import {
  getCookie,
  setCookie,
  deleteCookie,
  getRequestIP,
} from "@tanstack/react-start/server";
import { z } from "zod";
import {
  getUserByEmail,
  getUserById,
  createUser,
  hashPassword,
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  storeRefreshToken,
  consumeRefreshToken,
  revokeRefreshToken,
  checkRateLimit,
} from "@/lib/auth";
import type { PublicUser } from "@/lib/auth";

// ─── Cookie config ────────────────────────────────────────────────────────────

const IS_PROD       = process.env["NODE_ENV"] === "production";
const ACCESS_TTL    = 15 * 60;           // 15 minutes (seconds)
const REFRESH_TTL   = 7 * 24 * 60 * 60; // 7 days (seconds)

const cookieBase = {
  httpOnly:  true,
  sameSite:  "strict" as const,
  path:      "/",
  secure:    IS_PROD,
};

// ─── Schemas ──────────────────────────────────────────────────────────────────

const registerSchema = z.object({
  name:     z.string().min(2,  "Name must be at least 2 characters"),
  email:    z.string().email("Enter a valid email address"),
  password: z
    .string()
    .min(8,  "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Must include an uppercase letter")
    .regex(/[0-9]/, "Must include a number"),
});

const loginSchema = z.object({
  email:    z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const updateProfileSchema = z.object({
  name:  z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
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
  .handler(async ({ data }): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> => {
    const { name, email, password } = data;

    if (getUserByEmail(email)) {
      return { success: false, error: "An account with this email already exists." };
    }

    const hashed = await hashPassword(password);
    const user   = createUser(name, email, hashed);

    const accessToken  = await signAccessToken({ sub: user.id, email: user.email, name: user.name });
    const refreshToken = await signRefreshToken(user.id);
    storeRefreshToken(user.id, refreshToken);

    setCookie("lm_access",  accessToken,  { ...cookieBase, maxAge: ACCESS_TTL  });
    setCookie("lm_refresh", refreshToken, { ...cookieBase, maxAge: REFRESH_TTL });

    const { password: _, ...publicUser } = user;
    return { success: true, user: publicUser };
  });

// ─── login ────────────────────────────────────────────────────────────────────

export const loginUser = createServerFn({ method: "POST" })
  .validator(loginSchema)
  .handler(async ({ data }): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> => {
    const { email, password } = data;

    // Rate limit by IP
    const ip   = getRequestIP({ xForwardedFor: true }) ?? "unknown";
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      return { success: false, error: "Too many login attempts. Please wait 1 minute and try again." };
    }

    const user = getUserByEmail(email);
    if (!user) {
      return { success: false, error: "Invalid email or password." };
    }

    const valid = await verifyPassword(password, user.password);
    if (!valid) {
      return { success: false, error: "Invalid email or password." };
    }

    const accessToken  = await signAccessToken({ sub: user.id, email: user.email, name: user.name });
    const refreshToken = await signRefreshToken(user.id);
    storeRefreshToken(user.id, refreshToken);

    setCookie("lm_access",  accessToken,  { ...cookieBase, maxAge: ACCESS_TTL  });
    setCookie("lm_refresh", refreshToken, { ...cookieBase, maxAge: REFRESH_TTL });

    const { password: _, ...publicUser } = user;
    return { success: true, user: publicUser };
  });

// ─── logout ───────────────────────────────────────────────────────────────────

export const logoutUser = createServerFn({ method: "POST" })
  .handler(async (): Promise<{ success: true }> => {
    const refreshToken = getCookie("lm_refresh");

    if (refreshToken) {
      const userId = await verifyRefreshToken(refreshToken);
      if (userId) revokeRefreshToken(userId);
    }

    deleteCookie("lm_access",  { ...cookieBase });
    deleteCookie("lm_refresh", { ...cookieBase });

    return { success: true };
  });

// ─── getSession ───────────────────────────────────────────────────────────────

export const getSession = createServerFn({ method: "GET" })
  .handler(async (): Promise<{ user: PublicUser } | { user: null }> => {
    const accessToken = getCookie("lm_access");
    if (!accessToken) return { user: null };

    const payload = await verifyAccessToken(accessToken);
    if (!payload)   return { user: null };

    const user = getUserById(payload.sub);
    if (!user)      return { user: null };

    const { password: _, ...publicUser } = user;
    return { user: publicUser };
  });

// ─── refreshSession ───────────────────────────────────────────────────────────

export const refreshSession = createServerFn({ method: "POST" })
  .handler(async (): Promise<{ success: true; user: PublicUser } | { success: false }> => {
    const refreshToken = getCookie("lm_refresh");
    if (!refreshToken) return { success: false };

    const userId = await verifyRefreshToken(refreshToken);
    if (!userId)   return { success: false };

    const valid = consumeRefreshToken(userId, refreshToken);
    if (!valid)    return { success: false };

    const user = getUserById(userId);
    if (!user)     return { success: false };

    const newAccess  = await signAccessToken({ sub: user.id, email: user.email, name: user.name });
    const newRefresh = await signRefreshToken(user.id);
    storeRefreshToken(user.id, newRefresh);

    setCookie("lm_access",  newAccess,  { ...cookieBase, maxAge: ACCESS_TTL  });
    setCookie("lm_refresh", newRefresh, { ...cookieBase, maxAge: REFRESH_TTL });

    const { password: _, ...publicUser } = user;
    return { success: true, user: publicUser };
  });

// ─── updateProfile ────────────────────────────────────────────────────────────

export const updateProfile = createServerFn({ method: "POST" })
  .validator(updateProfileSchema)
  .handler(async ({ data }): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> => {
    const accessToken = getCookie("lm_access");
    if (!accessToken) return { success: false, error: "Not authenticated." };

    const payload = await verifyAccessToken(accessToken);
    if (!payload)     return { success: false, error: "Session expired." };

    const user = getUserById(payload.sub);
    if (!user)        return { success: false, error: "User not found." };

    const existing = getUserByEmail(data.email);
    if (existing && existing.id !== user.id) {
      return { success: false, error: "Email is already in use." };
    }

    user.name  = data.name;
    user.email = data.email.toLowerCase();

    const { password: _, ...publicUser } = user;
    return { success: true, user: publicUser };
  });

// ─── changePassword ───────────────────────────────────────────────────────────

export const changePassword = createServerFn({ method: "POST" })
  .validator(changePasswordSchema)
  .handler(async ({ data }): Promise<{ success: true } | { success: false; error: string }> => {
    const accessToken = getCookie("lm_access");
    if (!accessToken) return { success: false, error: "Not authenticated." };

    const payload = await verifyAccessToken(accessToken);
    if (!payload)     return { success: false, error: "Session expired." };

    const user = getUserById(payload.sub);
    if (!user)        return { success: false, error: "User not found." };

    const currentValid = await verifyPassword(data.currentPassword, user.password);
    if (!currentValid) return { success: false, error: "Current password is incorrect." };

    user.password = await hashPassword(data.newPassword);
    return { success: true };
  });
