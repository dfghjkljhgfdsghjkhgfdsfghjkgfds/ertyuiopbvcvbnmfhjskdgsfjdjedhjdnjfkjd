/**
 * REVIEW PHOTOS — ADS Wholesaler (SERVER ONLY)
 * ─────────────────────────────────────────────────────────────────────────────
 * Customer review photos: JPG / PNG / WEBP only, max 5 MB each.
 *   • The file type is detected from the bytes (magic numbers) — the client's
 *     filename and declared MIME type are never trusted.
 *   • Files get random storage keys under public/uploads/reviews/.
 *   • Deleting a review or a photo removes the file too.
 *
 * Production: swap writeFile/deleteFile for object storage (R2/S3) — the rest
 * of the flow (validation, keys, DB rows) stays the same.
 */

import * as path from "node:path";
import * as fs from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";

export const MAX_REVIEW_PHOTO_BYTES = 5 * 1024 * 1024;

type Sniffed = { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

/** Identify JPEG / PNG / WEBP by their leading bytes. Anything else → null. */
export function sniffImage(buf: Buffer): Sniffed | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export type ValidatedPhoto = { buffer: Buffer; mime: Sniffed["mime"]; ext: Sniffed["ext"] };

/** Decode + validate uploads. Returns an error message for the first bad file. */
export function validatePhotos(
  photos: { base64: string }[],
): { ok: true; photos: ValidatedPhoto[] } | { ok: false; error: string } {
  const out: ValidatedPhoto[] = [];
  for (const [i, p] of photos.entries()) {
    const raw = p.base64.includes(",") ? p.base64.slice(p.base64.indexOf(",") + 1) : p.base64;
    const buffer = Buffer.from(raw, "base64");
    if (buffer.byteLength === 0) return { ok: false, error: `Photo ${i + 1} is empty.` };
    if (buffer.byteLength > MAX_REVIEW_PHOTO_BYTES) {
      return { ok: false, error: `Photo ${i + 1} is larger than 5 MB.` };
    }
    const kind = sniffImage(buffer);
    if (!kind) return { ok: false, error: `Photo ${i + 1} must be a JPG, PNG or WEBP image.` };
    out.push({ buffer, ...kind });
  }
  return { ok: true, photos: out };
}

const UPLOAD_DIR = () => path.join(process.cwd(), "public", "uploads", "reviews");

/** Write files; returns rows ready for review_images (caller inserts them). */
export async function storePhotos(reviewId: string, photos: ValidatedPhoto[]) {
  await fs.mkdir(UPLOAD_DIR(), { recursive: true });
  const saved: { key: string; url: string; mime: string; size: number }[] = [];
  try {
    for (const p of photos) {
      const key = `${reviewId}-${randomBytes(8).toString("hex")}.${p.ext}`;
      await fs.writeFile(path.join(UPLOAD_DIR(), key), p.buffer);
      saved.push({ key, url: `/uploads/reviews/${key}`, mime: p.mime, size: p.buffer.byteLength });
    }
  } catch (err) {
    await removeFiles(saved.map((s) => s.key));
    throw err;
  }
  return saved;
}

export async function removeFiles(keys: string[]): Promise<void> {
  await Promise.all(
    keys.map((k) =>
      // Keys are generated here — still refuse anything that isn't a bare filename.
      /^[\w.-]+$/.test(k)
        ? fs.unlink(path.join(UPLOAD_DIR(), k)).catch(() => undefined)
        : undefined,
    ),
  );
}

/** Keep products.rating / ratings_count in step with approved reviews. */
export async function recomputeProductRating(productId: string): Promise<void> {
  const { db } = await import("@/lib/db/client");
  const { reviews } = await import("@/lib/db/schema/reviews");
  const { products } = await import("@/lib/db/schema/catalog");
  const [agg] = await db
    .select({
      count: sql<number>`count(*)::int`,
      avg: sql<number>`coalesce(avg(${reviews.rating}), 0)::float`,
    })
    .from(reviews)
    .where(
      and(
        eq(reviews.productId, productId),
        eq(reviews.status, "approved"),
        isNull(reviews.deletedAt),
      ),
    );
  await db
    .update(products)
    .set({ rating: Math.round((agg?.avg ?? 0) * 10) / 10, ratingsCount: agg?.count ?? 0 })
    .where(eq(products.id, productId));
}
