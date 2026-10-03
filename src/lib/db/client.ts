/**
 * DATABASE CLIENT — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Drizzle ORM client backed by libSQL / Turso.
 *
 * LOCAL DEV:  Set DATABASE_URL=file:./dev.db   (SQLite file in project root)
 * PRODUCTION: Set DATABASE_URL=libsql://...    (Turso edge DB)
 *             Set DATABASE_AUTH_TOKEN=...       (Turso auth token)
 *
 * This file MUST only be imported from server-side code (server functions,
 * seed scripts, repository files). Never import it in client components.
 */

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "@/lib/db/schema/index";

// ─── Connection ───────────────────────────────────────────────────────────────

const url = process.env["DATABASE_URL"] ?? "file:./dev.db";
const authToken = process.env["DATABASE_AUTH_TOKEN"];

const libsqlClient = createClient({
  url,
  ...(authToken ? { authToken } : {}),
});

// ─── Drizzle instance ─────────────────────────────────────────────────────────

export const db = drizzle(libsqlClient, { schema });

// ─── Type helpers ─────────────────────────────────────────────────────────────

export type DB = typeof db;
