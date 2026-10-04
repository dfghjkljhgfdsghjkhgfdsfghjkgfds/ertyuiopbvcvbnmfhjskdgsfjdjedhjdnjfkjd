import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./src/lib/db/schema/index";
import { users } from "./src/lib/db/schema/index";
import { eq } from "drizzle-orm";

const client = createClient({ url: "file:./dev.db" });
const db = drizzle(client, { schema });

async function run() {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, "admin@lightmart.com"))
    .get();

  console.log(existing);
  process.exit(0);
}

run();
