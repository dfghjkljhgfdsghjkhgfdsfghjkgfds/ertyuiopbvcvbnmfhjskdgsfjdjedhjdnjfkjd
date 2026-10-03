/**
 * MEDIA UPLOAD SERVER FUNCTIONS — LightMart Admin
 * Local dev: saves to public/uploads/
 * Production: swap writeLocalFile for R2 upload.
 *
 * NEVER import this file from client components directly.
 * Client components import from @/lib/admin/media-fn.ts
 */

import { createServerFn } from "@tanstack/react-start";
import { getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import * as path from "node:path";
import * as fs from "node:fs/promises";
import { requireAdmin, requirePermission } from "@/lib/admin/auth.server";
import {
  dbInsertMediaFile,
  dbListMediaFiles,
  dbUpdateMediaAltText,
  dbSoftDeleteMediaFile,
} from "@/lib/db/repositories/media.repo";
import { writeAuditLog } from "@/lib/db/repositories/audit.repo";

// ─── Allowed MIME types ────────────────────────────────────────────────────────

const ALLOWED_MIME = new Set([
  "image/svg+xml",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
  "image/gif",
]);

const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

// ─── SVG sanitizer (server-side, strips dangerous elements) ───────────────────

function sanitizeSvg(content: string): string {
  // Remove script tags and their contents
  let safe = content.replace(/<script[\s\S]*?<\/script>/gi, "");
  // Remove event attributes
  safe = safe.replace(/\s+on\w+\s*=\s*["'][^"']*["']/gi, "");
  safe = safe.replace(/\s+on\w+\s*=\s*[^\s>]*/gi, "");
  // Remove javascript: URIs
  safe = safe.replace(/javascript\s*:/gi, "");
  // Remove foreignObject
  safe = safe.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "");
  // Remove DOCTYPE
  safe = safe.replace(/<!DOCTYPE[^>]*>/gi, "");
  return safe;
}

// ─── Local dev file writer ────────────────────────────────────────────────────

async function writeLocalFile(filename: string, buffer: Buffer): Promise<string> {
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadDir, { recursive: true });
  const filePath = path.join(uploadDir, filename);
  await fs.writeFile(filePath, buffer);
  return `/uploads/${filename}`;
}

// ─── Upload implementation ────────────────────────────────────────────────────

export async function uploadMediaImpl(data: {
  filename: string;
  mimeType: string;
  base64: string;
  altText?: string | undefined;
  uploadedBy: string;
}): Promise<
  | { success: true; file: Awaited<ReturnType<typeof dbInsertMediaFile>> }
  | { success: false; error: string }
> {
  const { filename, mimeType, base64, altText, uploadedBy } = data;

  if (!ALLOWED_MIME.has(mimeType)) {
    return {
      success: false,
      error: `File type "${mimeType}" is not allowed. Supported: SVG, PNG, JPG, JPEG, WEBP, AVIF, GIF.`,
    };
  }

  const buffer = Buffer.from(base64, "base64");
  if (buffer.byteLength > MAX_SIZE_BYTES) {
    return { success: false, error: "File exceeds maximum size of 10 MB." };
  }

  // Generate UUID-based storage key
  const ext = filename.split(".").pop()?.toLowerCase() ?? "bin";
  const uuid = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const storageKey = `${uuid}.${ext}`;

  let finalBuffer = buffer;

  // SVG sanitization
  if (mimeType === "image/svg+xml") {
    const svgText = buffer.toString("utf-8");
    const sanitized = sanitizeSvg(svgText);
    finalBuffer = Buffer.from(sanitized, "utf-8");
  }

  const url = await writeLocalFile(storageKey, finalBuffer);

  const mediaFile = await dbInsertMediaFile({
    filename: storageKey,
    originalName: filename,
    mimeType,
    sizeBytes: finalBuffer.byteLength,
    url,
    storageKey,
    altText: altText ?? null,
    uploadedBy,
  });

  return { success: true, file: mediaFile };
}

// ─── List implementation ──────────────────────────────────────────────────────

export async function listMediaImpl(opts: {
  page: number;
  limit: number;
  search?: string | undefined;
  mimeType?: string | undefined;
}) {
  return dbListMediaFiles(opts);
}

// ─── Delete implementation ────────────────────────────────────────────────────

export async function deleteMediaImpl(id: string, adminId: string): Promise<void> {
  const file = await (await import("@/lib/db/repositories/media.repo")).dbGetMediaFile(id);
  if (!file) return;

  await dbSoftDeleteMediaFile(id);
  await writeAuditLog({
    userId: adminId,
    action: "delete",
    resource: "media_files",
    resourceId: id,
    oldValue: { url: file.url, originalName: file.originalName },
  });
}
