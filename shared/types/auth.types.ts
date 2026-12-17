/**
 * AUTH TYPES — ADS Wholesaler (CLIENT-SAFE)
 * ─────────────────────────────────────────────────────────────────────────────
 * Pure type definitions — no imports of bcryptjs, jose, or any Node modules.
 * Safe to import from client routes and components.
 * Canonical location: shared/types/auth.types.ts
 * Original: src/lib/auth-types.ts (shim re-exports from here)
 */

/** Role values — must stay in sync with users DB schema enum */
export type UserRole =
  | "customer"
  | "admin"
  | "editor"
  | "viewer"
  | "super_admin"
  | "catalog_manager"
  | "order_manager"
  | "content_manager"
  | "customer_support";

/** Full user record shape (matches DB users row, minus internal fields) */
export type User = {
  id: string;
  name: string;
  email: string;
  /** bcrypt hash — never send to client */
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  avatarUrl: string | null;
  phone: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Safe user shape for client — no password hash */
export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  phone: string | null;
  gender: string | null;
  /** YYYY-MM-DD */
  dateOfBirth: string | null;
  createdAt: string;
  /** Wholesale approval — prices and checkout need "approved" */
  businessStatus?: "pending" | "approved" | "rejected";
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

export type JWTPayload = {
  sub: string; // userId
  email: string;
  name: string;
  role: UserRole; // included for admin route guards
};
