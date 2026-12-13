/**
 * DB ERROR HELPERS — ADS Wholesaler
 * Postgres error-code checks shared by repositories and server functions.
 */

/** True when `err` is a Postgres unique-constraint violation (SQLSTATE 23505). */
export function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; cause?: { code?: string }; message?: string };
  return (
    e.code === "23505" ||
    e.cause?.code === "23505" ||
    /duplicate key value|UNIQUE constraint failed/i.test(e.message ?? "")
  );
}
