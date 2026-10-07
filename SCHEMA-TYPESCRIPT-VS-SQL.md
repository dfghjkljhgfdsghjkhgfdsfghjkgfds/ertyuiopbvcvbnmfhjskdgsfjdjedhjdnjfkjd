# Database Schema: TypeScript (Drizzle) vs SQL

## How It Currently Works

### Current Setup: TypeScript + Drizzle ORM

**Where**: `src/lib/db/schema/*.ts`

You're using **Drizzle ORM** to define schema in TypeScript instead of raw SQL. This is better because:

✅ Type-safe (TypeScript types sync with database)
✅ Easier to maintain (code + docs in one place)
✅ Auto-generates migrations (`.sql` files)
✅ Validates at compile time

---

## Example: Users Table

### TypeScript Version (Current)

```typescript
// File: src/lib/db/schema/users.ts

import { pgTable, text, boolean, index, uniqueIndex } from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    // Column definitions
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", {
      enum: ["customer", "admin", "editor", "viewer", "super_admin"],
    })
      .notNull()
      .default("customer"),
    isActive: boolean("is_active").notNull().default(true),
    avatarUrl: text("avatar_url"),
    phone: text("phone"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    deletedAt: text("deleted_at"),
  },
  // Indexes
  (t) => [
    uniqueIndex("idx_users_email").on(t.email),
    index("idx_users_role").on(t.role),
    index("idx_users_deleted").on(t.deletedAt),
  ],
);
```

### Equivalent SQL

```sql
-- Same table, created in raw SQL

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer'
    CHECK (role IN ('customer', 'admin', 'editor', 'viewer', 'super_admin')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  avatar_url TEXT,
  phone TEXT,
  created_at TEXT NOT NULL DEFAULT NOW(),
  updated_at TEXT NOT NULL DEFAULT NOW(),
  deleted_at TEXT
);

-- Create indexes
CREATE UNIQUE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_deleted ON users(deleted_at);
```

---

## How Drizzle Works

### Step 1: Define Schema (TypeScript)

```typescript
// src/lib/db/schema/users.ts
export const users = pgTable("users", { ... });
```

### Step 2: Generate Migrations

```bash
bunx drizzle-kit generate
```

**Result**: Creates SQL migration files

```sql
-- src/lib/db/migrations/0001_initial_schema.sql
CREATE TABLE users (...);
```

### Step 3: Apply Migrations

```bash
bunx drizzle-kit migrate
```

**Result**: Executes SQL against your Supabase database

### Step 4: Use in Code

```typescript
// Server function
const user = await db
  .select()
  .from(users)
  .where(eq(users.email, "test@example.com"))
  .then((rows) => rows[0]);
```

---

## TypeScript → SQL Mapping

### Text Field

```typescript
// TypeScript
name: text("name").notNull()

-- SQL
name TEXT NOT NULL
```

### Primary Key

```typescript
// TypeScript
id: text("id").primaryKey()

-- SQL
id TEXT PRIMARY KEY
```

### Foreign Key

```typescript
// TypeScript
userId: text("user_id")
  .notNull()
  .references(() => users.id, { onDelete: "cascade" })

-- SQL
user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE
```

### Enum/Check

```typescript
// TypeScript
role: text("role", {
  enum: ["customer", "admin", "editor"]
}).notNull()

-- SQL
role TEXT NOT NULL CHECK (role IN ('customer', 'admin', 'editor'))
```

### Default Value

```typescript
// TypeScript
isActive: boolean("is_active").notNull().default(true)

-- SQL
is_active BOOLEAN NOT NULL DEFAULT true
```

### Index

```typescript
// TypeScript
index("idx_users_role").on(t.role)

-- SQL
CREATE INDEX idx_users_role ON users(role);
```

### Unique Index

```typescript
// TypeScript
uniqueIndex("idx_users_email").on(t.email)

-- SQL
CREATE UNIQUE INDEX idx_users_email ON users(email);
```

---

## Complete Example: Products Table

### TypeScript Version

```typescript
// src/lib/db/schema/catalog.ts

export const products = pgTable(
  "products",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    price: doublePrecision("price").notNull(),
    stockQty: integer("stock_qty").notNull().default(0),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id),
    brandId: text("brand_id").references(() => brands.id),
    isPublished: boolean("is_published").notNull().default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    uniqueIndex("idx_products_slug").on(t.slug),
    index("idx_products_category").on(t.categoryId),
    index("idx_products_brand").on(t.brandId),
    index("idx_products_published").on(t.isPublished, t.deletedAt),
  ],
);
```

### Equivalent SQL

```sql
CREATE TABLE products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  price DOUBLE PRECISION NOT NULL,
  stock_qty INTEGER NOT NULL DEFAULT 0,
  category_id TEXT NOT NULL REFERENCES categories(id),
  brand_id TEXT REFERENCES brands(id),
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE UNIQUE INDEX idx_products_slug ON products(slug);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_brand ON products(brand_id);
CREATE INDEX idx_products_published ON products(is_published, deleted_at);
```

---

## How to View Generated SQL

### Method 1: Auto-Generated Migration Files

```bash
# After running: bunx drizzle-kit generate
# Check: src/lib/db/migrations/0001_*.sql
```

### Method 2: Using Drizzle Studio

```bash
bunx drizzle-kit studio
# Opens browser UI showing schema and SQL
```

### Method 3: View in Supabase Dashboard

1. Go to: https://app.supabase.com
2. Project: uyeaiqcceituhzapprii
3. SQL Editor → View existing tables

---

## Workflow: From TypeScript to Database

```
1. You write TypeScript schema
   ↓
   src/lib/db/schema/users.ts

2. Run: bunx drizzle-kit generate
   ↓
   Generates: src/lib/db/migrations/0001_*.sql

3. Run: bunx drizzle-kit migrate
   ↓
   Executes SQL against Supabase

4. Database now has your tables
   ↓
   Ready to use with db.select(), db.insert(), etc.
```

---

## Current Schema Structure

Your app has these schema files:

| File          | Tables                      | Purpose           |
| ------------- | --------------------------- | ----------------- |
| `users.ts`    | users, refresh_tokens       | Authentication    |
| `catalog.ts`  | products, categories        | Product catalog   |
| `commerce.ts` | orders, order_items         | Order management  |
| `shipping.ts` | delivery_zones, locations   | Shipping          |
| `store.ts`    | store_settings              | Store config      |
| `reviews.ts`  | reviews                     | Product reviews   |
| `homepage.ts` | hero_banners, promo_banners | Marketing content |

---

## How Queries Work

### In TypeScript (Using Drizzle)

```typescript
// SELECT query
const user = await db.select().from(users).where(eq(users.email, "test@example.com")).limit(1);

// INSERT query
await db.insert(users).values({
  id: "usr_123",
  name: "John",
  email: "john@example.com",
  passwordHash: "...",
});

// UPDATE query
await db.update(users).set({ name: "Jane" }).where(eq(users.id, "usr_123"));

// DELETE query (soft delete)
await db.update(users).set({ deletedAt: new Date().toISOString() }).where(eq(users.id, "usr_123"));
```

### Equivalent Raw SQL

```sql
-- SELECT
SELECT * FROM users WHERE email = 'test@example.com' LIMIT 1;

-- INSERT
INSERT INTO users (id, name, email, password_hash, role, is_active, created_at, updated_at)
VALUES ('usr_123', 'John', 'john@example.com', '...', 'customer', true, NOW(), NOW());

-- UPDATE
UPDATE users SET name = 'Jane' WHERE id = 'usr_123';

-- SOFT DELETE
UPDATE users SET deleted_at = NOW() WHERE id = 'usr_123';
```

---

## Benefits of TypeScript Schema Over Raw SQL

| Aspect            | TypeScript (Drizzle)               | Raw SQL                           |
| ----------------- | ---------------------------------- | --------------------------------- |
| **Type Safety**   | ✅ Full TypeScript                 | ❌ No types                       |
| **Auto-complete** | ✅ IDE helps                       | ❌ Manual                         |
| **Migrations**    | ✅ Auto-generated                  | ❌ Manual SQL files               |
| **Validation**    | ✅ Compile time                    | ❌ Runtime only                   |
| **Refactoring**   | ✅ Rename field updates everywhere | ❌ Manual find/replace            |
| **Documentation** | ✅ Code is self-documenting        | ❌ Needs comments                 |
| **Consistency**   | ✅ Single source of truth          | ❌ Schema + migration sync issues |

---

## Getting Started: 3 Commands

```bash
# 1. Generate SQL migrations from TypeScript schema
bunx drizzle-kit generate

# 2. Apply migrations to Supabase
bunx drizzle-kit migrate

# 3. View database in browser
bunx drizzle-kit studio
```

After these 3 commands:

- ✅ All tables created in Supabase
- ✅ All indexes created
- ✅ Ready to use in application
- ✅ No manual SQL needed

---

## Why You Don't Need Raw SQL

Your current setup means:

❌ **Don't do this** (manual SQL):

```sql
CREATE TABLE users (...);
```

✅ **Do this instead** (TypeScript):

```typescript
export const users = pgTable("users", { ... });
// Then: bunx drizzle-kit generate
// Then: bunx drizzle-kit migrate
```

**Result**: Same database, but with:

- Full TypeScript type safety
- Auto-generated migrations
- Better code organization
- Easy to maintain

---

## Summary

**Your app uses TypeScript + Drizzle ORM for schema:**

1. **Define schema in TypeScript** (`src/lib/db/schema/*.ts`)
2. **Generate SQL migrations** (`bunx drizzle-kit generate`)
3. **Apply to database** (`bunx drizzle-kit migrate`)
4. **Use in code** (`db.select()`, `db.insert()`, etc.)

**No need for raw SQL** — Drizzle handles everything!

---

**Status**: ✅ Schema system working correctly
**Files**: 11 schema files defining 30+ tables
**Next**: Run migrations when ready (`bunx drizzle-kit migrate`)
