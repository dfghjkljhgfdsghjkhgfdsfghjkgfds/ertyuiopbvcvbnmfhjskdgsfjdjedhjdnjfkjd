/**
 * DATABASE CLIENT — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Drizzle ORM client backed by Supabase (PostgreSQL via the `postgres` driver).
 *
 * CONNECTION OPTIONS (set in .env):
 *
 * Option A — Direct connection URL (Direct Connection in Supabase dashboard):
 *   DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
 *
 * Option B — Supabase pooler (recommended for serverless / edge; IPv4-only):
 *   DATABASE_URL=postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres
 *
 * Special characters in password MUST be URL-encoded in the connection string:
 *   @ → %40   # → %23   * → %2A   $ → %24
 *
 * Option C — Explicit params (avoids URL-encoding entirely):
 *   DATABASE_HOST=aws-0-[REGION].pooler.supabase.com
 *   DATABASE_PORT=5432
 *   DATABASE_USER=postgres.[PROJECT-REF]
 *   DATABASE_PASSWORD=raw-password-no-encoding-needed
 *   DATABASE_NAME=postgres
 *
 * This file MUST only be imported from server-side code (server functions,
 * seed scripts, repository files). Never import it in client components.
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "@/lib/db/schema/index";

// ─── Connection ───────────────────────────────────────────────────────────────

// Supabase's session-mode pooler (port 5432) caps total clients (15 on the free
// tier), so keep each process's pool small and close idle sockets quickly.
//
// Opening a connection to the (overseas) database costs several seconds, so a
// long-running server keeps a few open for a while (one stays warm via the
// ping below). Serverless instances (Vercel) are many and short-lived, so they
// release them quickly. In session mode they hold at most 2 — otherwise they
// use up all 15 slots and every other server gets "max clients reached". The
// transaction-mode pooler (the default, see poolerPort) has no such limit, and
// each connection runs one query at a time (max_pipeline below), so allow 4.
const serverless = !!process.env["VERCEL"];
const sessionMode = process.env["DATABASE_POOL_MODE"] === "session";
const POOL_OPTIONS = {
  max: Number(process.env["DATABASE_POOL_MAX"] ?? (serverless ? (sessionMode ? 2 : 4) : 3)),
  idle_timeout: serverless ? 20 : 5 * 60, // seconds
  max_lifetime: 30 * 60,
  connect_timeout: 15,
  // Never send a query on a connection that is still waiting for another
  // query's answer. Supabase's transaction-mode pooler (:6543) mixes up
  // pipelined queries: the later one is left waiting for input forever
  // (pg_stat_activity: active / ClientRead), so the request hangs until the
  // platform kills it with a 504. 0 = one query per connection at a time.
  max_pipeline: 0,
} as const;

// Supabase's session-mode pooler (:5432) allows only 15 clients in total, which
// serverless instances exhaust quickly ("max clients reached in session mode").
// The transaction-mode pooler (:6543) is built for this, so route pooler
// traffic there. Set DATABASE_POOL_MODE=session to opt out.
function poolerPort(host: string, port: number): number {
  if (sessionMode) return port;
  return host.endsWith(".pooler.supabase.com") && port === 5432 ? 6543 : port;
}

function createConnection(): postgres.Sql {
  // Option C: explicit params take priority (avoids URL-encoding issues)
  const dbHost = process.env["DATABASE_HOST"];
  if (dbHost) {
    return postgres({
      host: dbHost,
      port: poolerPort(dbHost, Number(process.env["DATABASE_PORT"] ?? 5432)),
      database: process.env["DATABASE_NAME"] ?? "postgres",
      username: process.env["DATABASE_USER"] ?? "postgres",
      password: process.env["DATABASE_PASSWORD"] ?? "",
      prepare: false, // required for PgBouncer / Supabase pooler
      ssl: "require",
      ...POOL_OPTIONS,
    });
  }

  // Option A / B: connection URL
  const url = process.env["DATABASE_URL"];
  if (!url) {
    throw new Error(
      "DATABASE_URL environment variable is not set. " +
        "Add it to your .env file (see .env.example).",
    );
  }

  const parsed = new URL(url);
  const port = poolerPort(parsed.hostname, Number(parsed.port || 5432));
  if (String(port) !== (parsed.port || "5432")) parsed.port = String(port);

  return postgres(parsed.toString(), {
    prepare: false, // required for PgBouncer / Supabase pooler
    ssl: process.env["NODE_ENV"] === "production" ? "require" : "prefer",
    ...POOL_OPTIONS,
  });
}

// Reuse one pool per process. Without this, every Vite hot-reload of this module
// opened a fresh pool and leaked the old one until the pooler refused new clients.
const globalForDb = globalThis as unknown as { __lightmartSql?: postgres.Sql };
const isNewPool = !globalForDb.__lightmartSql;
const queryClient = globalForDb.__lightmartSql ?? createConnection();
globalForDb.__lightmartSql = queryClient;

// postgres.js's sql.begin() only pins its connection while pipelining is
// allowed, so with max_pipeline: 0 (above) every BEGIN failed with
// "UNSAFE_TRANSACTION" and db.transaction() — placing orders, saving
// addresses, admin bulk edits — always threw. Run transactions on a reserved
// connection instead; it still sends one query at a time.
(queryClient as unknown as { begin: unknown }).begin = async <T>(
  fn: (tx: postgres.Sql) => T | Promise<T>,
): Promise<T> => {
  const conn = await queryClient.reserve();
  try {
    await conn`begin`;
    try {
      const result = await fn(conn);
      await conn`commit`;
      return result;
    } catch (err) {
      await conn`rollback`.catch(() => {});
      throw err;
    }
  } finally {
    conn.release();
  }
};

// Warm up: open a few connections in parallel at startup and keep one alive
// with a light ping, so the first visitors don't wait for TLS handshakes.
if (
  isNewPool &&
  !serverless &&
  typeof window === "undefined" &&
  process.env["DB_WARMUP"] !== "false"
) {
  const warm = () =>
    Promise.all([1, 2].map(() => queryClient`select 1`)).catch(() => {
      // database unreachable — real queries will report it
    });
  void warm();
  const timer = setInterval(() => {
    queryClient`select 1`.catch(() => {});
  }, 4 * 60_000);
  (timer as { unref?: () => void }).unref?.();
}

// ─── Transactions ─────────────────────────────────────────────────────────────

// With max_pipeline: 0, postgres-js's own sql.begin() never marks its
// connection as reserved, so every BEGIN fails with UNSAFE_TRANSACTION and
// db.transaction() (checkout, reviews, reordering…) always throws. Run
// transactions on an explicitly reserved connection instead — still one query
// at a time, so the no-pipelining fix above is kept.
type TxSql = postgres.Sql & { savepoint?: unknown };

async function reservedBegin(
  optionsOrFn: string | ((sql: TxSql) => unknown),
  maybeFn?: (sql: TxSql) => unknown,
): Promise<unknown> {
  const fn = typeof optionsOrFn === "function" ? optionsOrFn : maybeFn!;
  const options = typeof optionsOrFn === "string" ? optionsOrFn.replace(/[^a-z ]/gi, "") : "";
  const reserved = (await queryClient.reserve()) as TxSql & { release: () => void };
  let savepoints = 0;
  // Nested db.transaction() inside a transaction → SAVEPOINT
  reserved.savepoint = async (nested: (sql: TxSql) => unknown) => {
    const name = `s${++savepoints}`;
    await reserved.unsafe(`savepoint ${name}`);
    try {
      const result = await nested(reserved);
      await reserved.unsafe(`release savepoint ${name}`);
      return result;
    } catch (err) {
      await reserved.unsafe(`rollback to savepoint ${name}`);
      throw err;
    }
  };
  try {
    await reserved.unsafe(`begin ${options}`);
    try {
      const result = await fn(reserved);
      await reserved.unsafe("commit");
      return result;
    } catch (err) {
      await reserved.unsafe("rollback").catch(() => {
        // connection already broken — the server rolls back on its own
      });
      throw err;
    }
  } finally {
    reserved.release();
  }
}
(queryClient as unknown as { begin: typeof reservedBegin }).begin = reservedBegin;

// ─── Drizzle instance ─────────────────────────────────────────────────────────

export const db = drizzle(queryClient, { schema });

// ─── Type helpers ─────────────────────────────────────────────────────────────

export type DB = typeof db;
