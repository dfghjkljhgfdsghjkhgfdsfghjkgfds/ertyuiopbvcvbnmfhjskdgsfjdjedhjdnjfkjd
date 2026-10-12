/**
 * APPLY A HAND-WRITTEN SQL MIGRATION — LightMart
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
const url = process.env["DATABASE_DIRECT_URL"] || process.env["DATABASE_URL"];
if (!url) {
  console.error("DATABASE_URL is not set (add it to .env).");
  process.exit(1);
}

const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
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
