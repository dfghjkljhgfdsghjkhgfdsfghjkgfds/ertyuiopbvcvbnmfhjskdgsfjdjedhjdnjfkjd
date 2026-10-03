---
inclusion: always
---

# Security Rules

Security rules are non-negotiable and apply to every admin server function, every admin route, and every piece of data handling in this project.

---

## Authentication

### Cookies

- Access token: `lm_access` — JWT signed with `JWT_ACCESS_SECRET`, TTL 15 minutes, `HttpOnly`, `SameSite=Strict`, `Secure` in production.
- Refresh token: `lm_refresh` — JWT signed with `JWT_REFRESH_SECRET`, TTL 7 days, `HttpOnly`, `SameSite=Strict`, `Secure` in production.
- Admin API calls use a shorter-lived access token (`lm_admin_access`, TTL 5 minutes) where stricter session control is needed.
- Never set cookies without `HttpOnly`. Never set cookies without `Secure` in production.

### Passwords

- **Never store plaintext passwords.** Always use `bcryptjs` with a minimum of 12 salt rounds.
- Never log passwords, even partially.
- Never include passwords in error messages.
- Password validation: minimum 8 characters, at least one uppercase letter, at least one digit.

### JWT

- Never use `"none"` algorithm. Always `"HS256"` minimum.
- Always verify the token signature with `jwtVerify()` from `jose` before trusting any claim.
- The JWT payload includes `role`. Never trust a role claim from the client request body — always read it from the verified JWT.
- Rotate secrets via environment variables. Old tokens become invalid on secret rotation (acceptable for admin sessions).

---

## Authorization

### Server-side enforcement (non-negotiable)

- **Every admin server function must call `requireAdmin()` as its first operation.**
- `requireAdmin()` reads the access token from the HTTP cookie, verifies the JWT, checks `role IN ('admin', 'editor', 'viewer', 'super_admin')`, and throws a 401/403 if the check fails.
- Never rely on client-side role checks to protect data. Client-side checks are UI conveniences only — they do not substitute for server-side enforcement.

```ts
// Pattern: every admin server function starts with this
export const updateProduct = createServerFn({ method: "POST" })
  .validator(updateProductSchema)
  .handler(async ({ data }) => {
    const admin = await requireAdmin(); // throws 403 if not admin
    await requirePermission(admin, "products", "edit"); // throws 403 if wrong role
    // ... business logic
  });
```

### Role permissions matrix

| Role          | products | orders | customers   | banners | settings | staff | reports |
| ------------- | -------- | ------ | ----------- | ------- | -------- | ----- | ------- |
| `super_admin` | CRUD     | CRUD   | CRUD        | CRUD    | CRUD     | CRUD  | read    |
| `admin`       | CRUD     | CRUD   | read/export | CRUD    | CRUD     | —     | read    |
| `editor`      | CRUD     | read   | —           | CRUD    | —        | —     | —       |
| `viewer`      | read     | read   | —           | read    | read     | —     | read    |

- `requirePermission(admin, resource, action)` checks the role against this matrix.
- All destructive actions (DELETE, status=cancelled, hard delete) require `'admin'` or `'super_admin'` regardless of resource.

### Least-privilege principle

- Each server function requests only the permissions it needs.
- DB query helpers used in admin functions must accept a `userId` parameter — never use a single shared service-account identity for all writes.
- Read-only dashboard queries do not require write permissions even if the requesting user has them.

---

## Input Validation

- **Every mutation server function must validate input with a Zod schema.**
- Validation runs server-side inside the `createServerFn` `.validator()` call. Never skip it.
- Zod schemas are the source of truth for what fields are accepted. Strip unknown keys (Zod's `.strip()` is the default — do not use `.passthrough()` on mutation inputs).
- Maximum string lengths must be enforced for all text fields (names, descriptions, slugs, etc.).
- Numeric fields must have explicit min/max bounds.
- Slug fields must match `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` — enforce this in the Zod schema, not just the UI.

```ts
// Example: never trust free-form slug from client
const productSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must be lowercase letters, numbers, and hyphens only",
    ),
  // ...
});
```

---

## Secrets Management

- **Never expose service-role credentials to the browser.** Database URLs, auth tokens, R2 secrets, JWT secrets must only exist in server-side environment variables.
- Never import `src/lib/db/client.ts` from a client component. Never import any admin server function directly in client code (TanStack Start enforces this via the server function boundary, but be explicit).
- Do not hardcode secrets in any source file, even as fallback values in production code. The existing pattern in `src/lib/auth.ts` uses fallback strings for development only — these must not reach production builds.
- Environment variables required in production: `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`.
- Add all secret env var names to `.env.example` with placeholder values. Never commit `.env` or `.env.local`.

---

## CSRF Protection

- The existing `csrfMiddleware` in `src/start.ts` applies to all `createServerFn` calls. Do not remove it.
- Do not create admin API endpoints outside of `createServerFn` that bypass this middleware.

---

## Audit Logging

Sensitive admin mutations **must** write an entry to the `audit_logs` table. The following actions always require an audit entry:

| Action                                       | resource value         |
| -------------------------------------------- | ---------------------- |
| Admin login / logout                         | `auth`                 |
| Create / update / delete product             | `products`             |
| Create / update / delete category or brand   | `categories`, `brands` |
| Order status change                          | `orders`               |
| Customer account modification                | `customers`            |
| Voucher create / deactivate                  | `vouchers`             |
| Store settings change                        | `store_settings`       |
| Admin user create / role change / deactivate | `admin_users`          |
| Media file delete                            | `media_files`          |
| Inventory manual adjustment                  | `inventory`            |

Audit log entry shape:

```ts
{
  id:          generateId(),
  user_id:     admin.id,
  action:      'create' | 'update' | 'delete' | 'login' | 'logout' | 'status_change',
  resource:    string,         // table/domain name
  resource_id: string | null,  // the affected record's ID
  old_value:   JSON.stringify(before) | null,
  new_value:   JSON.stringify(after) | null,
  ip_address:  getRequestIP(),
  user_agent:  request headers,
  created_at:  now,
}
```

- Old/new value snapshots must **omit password hashes** even when auditing user records.
- Audit log entries are never soft-deleted and never edited after creation.

---

## Destructive Actions

- Any action that permanently deletes data or cancels an order must be protected by a confirmation dialog in the UI.
- The server function for a destructive action must independently verify the `super_admin` or `admin` role — do not allow `editor` or `viewer` roles to reach destructive endpoints even if the UI hides the button.
- Bulk delete operations must require explicit confirmation listing the count of affected records.

---

## Rate Limiting

- The existing `checkRateLimit()` in `src/lib/auth.ts` (5 attempts per IP per minute) must also apply to the admin login endpoint.
- Admin login failures must be logged to `audit_logs` with `action: 'login_failed'`.
- After 10 consecutive failed attempts from an IP within 10 minutes, block that IP for 15 minutes and log to `audit_logs`.
- In production, migrate the in-memory rate limit store to DB-backed tracking so limits survive server restarts.

---

## SQL Injection

- All DB queries use Drizzle ORM's parameterized query builder. This provides SQL injection protection by default.
- Never use string interpolation to construct SQL fragments.
- When using the `sql` tagged template for complex queries, always use Drizzle's placeholder syntax — never embed user input directly.
