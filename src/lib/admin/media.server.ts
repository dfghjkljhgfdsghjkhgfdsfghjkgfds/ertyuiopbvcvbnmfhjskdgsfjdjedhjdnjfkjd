/**
 * MEDIA UPLOAD SERVER FUNCTIONS — ADS Wholesaler Admin
 * Uploads all images to Cloudinary
 *
 * NEVER import this file from client components directly.
 * Client components import from @/lib/admin/media-fn.ts
 */

import { createServerFn } from "@tanstack/react-start";
import { getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import {
  uploadImageToCloudinary,
  deleteImageFromCloudinary,
  getFullSizeImageUrl,
  getThumbnailUrl,
} from "@/lib/cloudinary";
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

  let finalBuffer = buffer;

  // SVG sanitization
  if (mimeType === "image/svg+xml") {
    const svgText = buffer.toString("utf-8");
    const sanitized = sanitizeSvg(svgText);
    finalBuffer = Buffer.from(sanitized, "utf-8");
  }

  console.log(
    `[uploadMedia] Uploading to Cloudinary: ${filename} (${(finalBuffer.length / 1024).toFixed(2)}KB)`,
  );

  // Upload to Cloudinary
  const uploadResult = await uploadImageToCloudinary(
    finalBuffer,
    filename,
    "lightmart/media",
  );

  if (!uploadResult.success || !uploadResult.publicId) {
    console.error("[uploadMedia] Cloudinary upload failed:", uploadResult.error);
    return {
      success: false,
      error:
        uploadResult.error ||
        "Upload to Cloudinary failed. Please try again or contact support.",
    };
  }

  console.log(`[uploadMedia] Upload success: ${uploadResult.publicId}`);

  // Generate optimized URLs
  const fullUrl = getFullSizeImageUrl(uploadResult.publicId);
  const thumbnailUrl = getThumbnailUrl(uploadResult.publicId);

  // Store metadata in database
  const mediaFile = await dbInsertMediaFile({
    filename: uploadResult.publicId, // Store Cloudinary public ID
    originalName: filename,
    mimeType,
    sizeBytes: finalBuffer.byteLength,
    url: fullUrl, // Store full-size URL
    storageKey: uploadResult.publicId, // Store public ID for deletion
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

  // Delete from Cloudinary using storageKey (which contains the public ID)
  const publicId = file.storageKey;
  const deleted = await deleteImageFromCloudinary(publicId);

  if (!deleted) {
    console.warn(`[deleteMedia] Failed to delete from Cloudinary: ${publicId}`);
  }

  // Soft delete from database
  await dbSoftDeleteMediaFile(id);

  // Audit log
  await writeAuditLog({
    userId: adminId,
    action: "delete",
    resource: "media_files",
    resourceId: id,
    oldValue: { url: file.url, originalName: file.originalName, publicId },
  });
}
