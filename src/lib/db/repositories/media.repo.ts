/**
 * MEDIA REPOSITORY — LightMart
 * DB queries for the media_files table.
 */

import { eq, isNull, and, desc, like, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { mediaFiles } from "@/lib/db/schema/store";
import type { MediaFile, NewMediaFile } from "@/lib/db/schema/store";

function genId() {
  return `mf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function dbInsertMediaFile(
  data: Omit<NewMediaFile, "id" | "createdAt">,
): Promise<MediaFile> {
  const now = new Date().toISOString();
  const id = genId();
  await db.insert(mediaFiles).values({ ...data, id, createdAt: now });
  const row = await db.select().from(mediaFiles).where(eq(mediaFiles.id, id)).get();
  if (!row) throw new Error("Media file insert failed");
  return row;
}

export async function dbListMediaFiles(opts: {
  page: number;
  limit: number;
  search?: string | undefined;
  mimeType?: string | undefined;
}): Promise<{ rows: MediaFile[]; total: number }> {
  const { page, limit, search, mimeType } = opts;
  const offset = (page - 1) * limit;

  const conditions = [isNull(mediaFiles.deletedAt)];
  if (search) conditions.push(like(mediaFiles.originalName, `%${search}%`));
  if (mimeType) conditions.push(like(mediaFiles.mimeType, `${mimeType}%`));
  const where = and(...conditions);

  const [rows, countRow] = await Promise.all([
    db
      .select()
      .from(mediaFiles)
      .where(where)
      .orderBy(desc(mediaFiles.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(mediaFiles)
      .where(where)
      .get(),
  ]);

  return { rows, total: countRow?.count ?? 0 };
}

export async function dbGetMediaFile(id: string): Promise<MediaFile | null> {
  const row = await db.select().from(mediaFiles).where(eq(mediaFiles.id, id)).get();
  return row ?? null;
}

export async function dbUpdateMediaAltText(id: string, altText: string): Promise<void> {
  await db.update(mediaFiles).set({ altText }).where(eq(mediaFiles.id, id));
}

export async function dbSoftDeleteMediaFile(id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.update(mediaFiles).set({ deletedAt: now }).where(eq(mediaFiles.id, id));
}
