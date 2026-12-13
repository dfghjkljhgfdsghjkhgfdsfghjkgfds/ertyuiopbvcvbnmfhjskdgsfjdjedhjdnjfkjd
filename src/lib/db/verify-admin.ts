/**
 * VERIFY ADMIN USER — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Checks if admin user exists and verifies password hash.
 *
 * Run: npx tsx src/lib/db/verify-admin.ts
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema/index";
import { eq } from "drizzle-orm";
import bcryptjs from "bcryptjs";

const { users } = schema;

// ─── Client setup ─────────────────────────────────────────────────────────────

const queryClient = process.env["DATABASE_HOST"]
  ? postgres({
      host: process.env["DATABASE_HOST"],
      port: Number(process.env["DATABASE_PORT"] ?? 5432),
      database: process.env["DATABASE_NAME"] ?? "postgres",
      username: process.env["DATABASE_USER"] ?? "postgres",
      password: process.env["DATABASE_PASSWORD"] ?? "",
      prepare: false,
      ssl: "require",
    })
  : postgres(process.env["DATABASE_URL"] ?? "", {
      prepare: false,
      ssl: process.env["NODE_ENV"] === "production" ? "require" : "prefer",
    });

const db = drizzle(queryClient, { schema });

// ─── Main ─────────────────────────────────────────────────────────────────────

async function verifyAdmin() {
  console.log("\n🔍 Verifying admin user...\n");

  try {
    // Look for admin user
    const adminUser = await db
      .select()
      .from(users)
      .where(eq(users.email, "admin@lightmart.com"));

    if (adminUser.length === 0) {
      console.log("❌ Admin user NOT FOUND in database!\n");
      console.log("Run this to create the admin user:");
      console.log("  npm run create-admin\n");
      process.exit(1);
    }

    const user = adminUser[0]!;

    console.log("✅ Admin user found!\n");
    console.log("📋 User Details:");
    console.log("   ID:     " + user.id);
    console.log("   Email:  " + user.email);
    console.log("   Name:   " + user.name);
    console.log("   Role:   " + user.role);
    console.log("   Active: " + (user.isActive ? "✅ Yes" : "❌ No"));
    console.log("   Hash:   " + user.passwordHash.substring(0, 20) + "...");

    // Verify password
    console.log("\n🔐 Testing password verification...");
    const testPassword = "Admin@123456";
    const isValidPassword = await bcryptjs.compare(testPassword, user.passwordHash);

    if (isValidPassword) {
      console.log("✅ Password verification WORKS!\n");
      console.log("You can now log in with:");
      console.log("  Email:    admin@lightmart.com");
      console.log("  Password: Admin@123456");
      console.log("  URL:      http://localhost:8000/admin/login\n");
    } else {
      console.log("❌ Password verification FAILED!\n");
      console.log("The password hash doesn't match. Try:");
      console.log("  npm run create-admin\n");
    }

    process.exit(0);
  } catch (error) {
    console.error("\n❌ Verification failed:\n", error);
    process.exit(1);
  }
}

verifyAdmin();
