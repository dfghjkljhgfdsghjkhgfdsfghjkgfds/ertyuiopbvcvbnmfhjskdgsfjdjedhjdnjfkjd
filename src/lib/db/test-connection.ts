/**
 * TEST DATABASE CONNECTION — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Tests if the database is reachable and credentials are correct.
 *
 * Run: npx tsx src/lib/db/test-connection.ts
 */

import postgres from "postgres";

async function testConnection() {
  console.log("\n🔌 Testing database connection...\n");

  const dbUrl = process.env["DATABASE_URL"];
  const dbHost = process.env["DATABASE_HOST"];
  const dbPort = process.env["DATABASE_PORT"];
  const dbUser = process.env["DATABASE_USER"];
  const dbPass = process.env["DATABASE_PASSWORD"];
  const dbName = process.env["DATABASE_NAME"];

  console.log("📋 Configuration:");
  console.log("   Host:     " + (dbHost || "from URL"));
  console.log("   Port:     " + (dbPort || "5432"));
  console.log("   User:     " + (dbUser || "from URL"));
  console.log("   Database: " + (dbName || "postgres"));
  console.log("   URL:      " + (dbUrl ? dbUrl.substring(0, 50) + "..." : "Not set"));

  try {
    let sql: postgres.Sql;

    if (dbHost) {
      console.log("\n🔑 Using explicit connection parameters...");
      sql = postgres({
        host: dbHost,
        port: Number(dbPort ?? 5432),
        database: dbName ?? "postgres",
        username: dbUser ?? "postgres",
        password: dbPass ?? "",
        prepare: false,
        ssl: "require",
        max: 1,
        connect_timeout: 10,
      });
    } else {
      console.log("\n🔑 Using DATABASE_URL...");
      if (!dbUrl) {
        throw new Error("DATABASE_URL not set in .env");
      }
      sql = postgres(dbUrl, {
        prepare: false,
        ssl: "require",
        max: 1,
        connect_timeout: 10,
      });
    }

    console.log("🔄 Connecting...");
    const result = await sql`SELECT NOW() as time, version()`;

    console.log("\n✅ CONNECTION SUCCESSFUL!\n");
    console.log("📊 Database Info:");
    console.log("   Server time: " + result[0]?.time);
    console.log("   Version:     " + (result[0]?.version?.substring(0, 50) || "unknown"));

    await sql.end();
    console.log("\n✅ Connection closed cleanly\n");
    process.exit(0);
  } catch (error) {
    console.error("\n❌ CONNECTION FAILED!\n");

    if (error instanceof Error) {
      console.error("Error:", error.message);

      if (error.message.includes("ECONNREFUSED")) {
        console.log("\n🔍 Troubleshooting ECONNREFUSED:");
        console.log("   • Host or port is wrong");
        console.log("   • Database server is not running");
        console.log("   • Firewall is blocking the connection");
        console.log("   • Network is unreachable");
      } else if (error.message.includes("authentication")) {
        console.log("\n🔍 Troubleshooting authentication error:");
        console.log("   • Username or password is wrong");
        console.log("   • User doesn't have permission to connect");
        console.log("   • Database role is disabled");
      } else if (error.message.includes("EHOSTUNREACH")) {
        console.log("\n🔍 Host is unreachable:");
        console.log("   • Check internet connection");
        console.log("   • Check firewall settings");
        console.log("   • Try using a VPN if in restricted network");
      } else if (error.message.includes("timeout")) {
        console.log("\n🔍 Connection timeout:");
        console.log("   • Server is not responding");
        console.log("   • Network is too slow");
        console.log("   • Firewall is blocking the connection");
      }

      console.log("\n📋 Full error:");
      console.log(error.message);

      if ("code" in error) {
        console.log("Error code: " + error.code);
      }
    }

    console.log("\n💡 Next steps:");
    console.log("   1. Check your .env file has correct DATABASE_URL");
    console.log("   2. Verify Supabase project is not paused");
    console.log("   3. Check your internet connection");
    console.log("   4. Check firewall/VPN settings");
    console.log("   5. Verify credentials at https://supabase.com\n");

    process.exit(1);
  }
}

testConnection();
