/**
 * APPLY A HAND-WRITTEN SQL MIGRATION — ADS Wholesaler
 * Migrations after 0005 are plain SQL files applied once, in one transaction.
 *
 *   npm run db:migrate-address
 *   node --env-file=.env --import tsx/esm scripts/db/apply-migration.ts <file.sql>
 *
 * 0013_nepal_address_system.sql is additive and idempotent (IF NOT EXISTS), so
 * running it twice is harmless. Rollback: the matching *.down.sql file.
 */

import { readFileSync } from "node:fs";
import postgres from "postgres";

const file = process.argv[2];
if (!file) {
  console.error("Usage: apply-migration.ts <file.sql>");
  process.exit(1);
}
// Same connection rules as src/lib/db/client.ts: DATABASE_HOST/USER/PASSWORD win
// (Supabase pooler), otherwise DATABASE_DIRECT_URL / DATABASE_URL.
const host = process.env["DATABASE_HOST"];
const url = process.env["DATABASE_DIRECT_URL"] || process.env["DATABASE_URL"];
if (!host && !url) {
  console.error("Set DATABASE_HOST (+ USER/PASSWORD) or DATABASE_URL in .env.");
  process.exit(1);
}
const port0 = Number(process.env["DATABASE_PORT"] ?? 5432);
const opts = { max: 1, prepare: false, onnotice: () => {} } as const;
const sql = host
  ? postgres({
      ...opts,
      host,
      port: host.endsWith(".pooler.supabase.com") && port0 === 5432 ? 6543 : port0,
      database: process.env["DATABASE_NAME"] ?? "postgres",
      username: process.env["DATABASE_USER"] ?? "postgres",
      password: process.env["DATABASE_PASSWORD"] ?? "",
      ssl: "require",
    })
  : postgres(url!, opts);
try {
  const text = readFileSync(file, "utf8");
  await sql.begin(async (tx) => {
    await tx.unsafe(text);
  });
  console.log(`Applied ${file}`);
} catch (err) {
  console.error(`Failed to apply ${file}:`, err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
