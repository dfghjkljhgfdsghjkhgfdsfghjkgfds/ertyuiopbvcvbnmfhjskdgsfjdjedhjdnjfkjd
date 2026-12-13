/**
 * CREATE DEFAULT ADMIN USER — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Creates a default super_admin user for initial setup.
 *
 * Run: npx tsx src/lib/db/create-admin.ts
 *
 * Usage:
 *   npm run create-admin
 *   or
 *   npx tsx src/lib/db/create-admin.ts
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema/index";
import { eq } from "drizzle-orm";
import bcryptjs from "bcryptjs";

const { users } = schema;

// ─── Configuration ────────────────────────────────────────────────────────────

// Default admin credentials (CHANGE IN PRODUCTION!)
const DEFAULT_ADMIN = {
  email: "admin@lightmart.com",
  password: "Admin@123456", // Min 8 chars, uppercase, digit
  name: "Admin User",
  role: "super_admin" as const,
};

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

async function createAdmin() {
  console.log("\n🔐 Creating default admin user...\n");

  try {
    // Check if admin already exists
    const existing = await db.select().from(users).where(eq(users.email, DEFAULT_ADMIN.email));

    if (existing.length > 0) {
      console.log(`✅ Admin user already exists: ${DEFAULT_ADMIN.email}\n`);
      console.log("📧 Email:    " + DEFAULT_ADMIN.email);
      console.log("🔑 Password: " + DEFAULT_ADMIN.password);
      console.log("\n");
      process.exit(0);
    }

    // Hash password
    console.log("🔒 Hashing password...");
    const hashedPassword = await bcryptjs.hash(DEFAULT_ADMIN.password, 12);

    // Generate admin ID
    const adminId = `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();

    // Create admin user
    console.log("📝 Creating admin user in database...");
    await db.insert(users).values({
      id: adminId,
      email: DEFAULT_ADMIN.email,
      passwordHash: hashedPassword,
      name: DEFAULT_ADMIN.name,
      role: DEFAULT_ADMIN.role,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    console.log("\n✅ Admin user created successfully!\n");
    console.log("📧 Email:    " + DEFAULT_ADMIN.email);
    console.log("🔑 Password: " + DEFAULT_ADMIN.password);
    console.log("👤 Name:     " + DEFAULT_ADMIN.name);
    console.log("🛡️  Role:     " + DEFAULT_ADMIN.role);
    console.log("\n⚠️  IMPORTANT:");
    console.log("   1. Go to http://localhost:8000/admin/login");
    console.log("   2. Sign in with the email and password above");
    console.log("   3. CHANGE the password immediately after first login");
    console.log("   4. Delete create-admin.ts after use (it contains plaintext password)");
    console.log("\n");

    process.exit(0);
  } catch (error) {
    console.error("\n❌ Failed to create admin user:\n", error);
    process.exit(1);
  }
}

createAdmin();
