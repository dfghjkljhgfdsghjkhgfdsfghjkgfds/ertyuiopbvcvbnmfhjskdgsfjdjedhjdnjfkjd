#!/usr/bin/env node

/**
 * Test Supabase PostgreSQL Connection
 * Usage: node test-db-connection.mjs
 */

import postgres from "postgres";

const dbUrl =
  process.env.DATABASE_URL ||
  "postgresql://postgres:gNgHhm5a1d7yuzrI@db.uyeaiqcceituhzapprii.supabase.co:5432/postgres";

console.log("🔌 Testing Supabase PostgreSQL Connection...\n");
console.log("URL:", dbUrl.split("@")[1]); // Hide password

const sql = postgres(dbUrl, {
  connect_timeout: 10,
  idle_timeout: 5,
});

(async () => {
  try {
    console.log("⏳ Connecting...");
    const result = await sql`SELECT NOW() as current_time, version() as pg_version`;

    console.log("✅ Connection SUCCESS!\n");
    console.log("Current Time:", result[0].current_time);
    console.log("PostgreSQL:", result[0].pg_version.split(",")[0]);

    // List tables
    console.log("\n📊 Checking existing tables...");
    const tables = await sql`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name
    `;

    console.log(`Found ${tables.length} tables:`);
    tables.forEach((t) => console.log(`  - ${t.table_name}`));
  } catch (error) {
    console.error("❌ Connection FAILED\n");
    console.error("Error:", error.message);
    console.error("\nTroubleshooting:");
    console.error("1. Check Supabase project is active (not paused)");
    console.error("2. Verify credentials in .env");
    console.error("3. Check if port 5432 is blocked by firewall");
    console.error("4. Try resetting database password in Supabase dashboard");
  } finally {
    await sql.end();
    process.exit(0);
  }
})();
