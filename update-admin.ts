import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import bcrypt from "bcryptjs";
import * as schema from "./src/lib/db/schema/index";
import { users } from "./src/lib/db/schema/index";
import { eq } from "drizzle-orm";

const client = createClient({ url: "file:./dev.db" });
const db = drizzle(client, { schema });

async function run() {
  // Run migrations first to ensure tables exist
  await migrate(db, { migrationsFolder: "./src/lib/db/migrations" });

  const now = new Date().toISOString();
  const passwordHash = await bcrypt.hash("admin123", 12);

  // Check if user exists
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, "admin@lightmart.com"))
    .get();

  if (existing) {
    // Update password
    await db
      .update(users)
      .set({ passwordHash, updatedAt: now })
      .where(eq(users.email, "admin@lightmart.com"));
    console.log("Password updated successfully!");
  } else {
    // Create new admin user
    const id = `usr_${Date.now()}_admin`;
    await db.insert(users).values({
      id,
      name: "Admin",
      email: "admin@lightmart.com",
      passwordHash,
      role: "super_admin",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    console.log("Admin user created successfully!");
  }

  console.log("\nLogin credentials:");
  console.log("  Email:    admin@lightmart.com");
  console.log("  Password: admin123");
  process.exit(0);
}

run().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
