import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/db/schema/index.ts",
  out: "./src/lib/db/migrations",
  dbCredentials: {
    url: process.env["DATABASE_URL"] ?? "file:./dev.db",
  },
  // Verbose output during generation
  verbose: true,
  strict: true,
});
