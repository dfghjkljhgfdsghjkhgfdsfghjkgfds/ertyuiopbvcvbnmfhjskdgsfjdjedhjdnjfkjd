/**
 * IMAGE UPLOAD SERVER FUNCTION
 * ─────────────────────────────────────────────────────────────────────────
 * Handles image uploads to Cloudinary
 * Used by admin panel for product images, banners, etc.
 */

import { createServerFn } from "@tanstack/start";
import { z } from "zod";
import {
  uploadImageToCloudinary,
  deleteImageFromCloudinary,
  isValidImageType,
  isValidImageSize,
  getFullSizeImageUrl,
  getThumbnailUrl,
} from "@/lib/cloudinary";

// ─── Validation Schema ───────────────────────────────────────────────────────

const uploadImageSchema = z.object({
  fileBuffer: z.unknown().describe("Image file as buffer"),
  filename: z.string().min(1).max(200).describe("Original filename"),
  folder: z.string().optional().describe("Cloudinary folder (optional)"),
});

const deleteImageSchema = z.object({
  publicId: z.string().min(1).describe("Cloudinary public ID"),
});

// ─── Upload Image Function ──────────────────────────────────────────────────

export const uploadImage = createServerFn({ method: "POST" })
  .validator(uploadImageSchema)
  .handler(
    async ({
      data,
    }): Promise<
      | {
          success: true;
          publicId: string;
          url: string;
          thumbnailUrl: string;
          filename: string;
        }
      | { success: false; error: string }
    > => {
      try {
        const { fileBuffer, filename, folder } = data;

        // Validate fileBuffer is actually a Buffer
        if (!Buffer.isBuffer(fileBuffer)) {
          return {
            success: false,
            error: "Invalid file. Please upload an image file.",
          };
        }

        // Validate image type
        if (!filename.match(/\.(jpg|jpeg|png|webp|gif|svg)$/i)) {
          return {
            success: false,
            error: "Invalid file type. Only image files allowed.",
          };
        }

        // Validate file size (max 10MB)
        if (!isValidImageSize(fileBuffer.length, 10)) {
          return {
            success: false,
            error: `File too large (${(fileBuffer.length / 1024 / 1024).toFixed(2)}MB). Maximum 10MB allowed.`,
          };
        }

        console.log(
          `[uploadImage] Starting upload: ${filename} (${(fileBuffer.length / 1024).toFixed(2)}KB)`,
        );

        // Upload to Cloudinary
        const result = await uploadImageToCloudinary(fileBuffer, filename, folder);

        if (!result.success || !result.url || !result.publicId) {
          console.error("[uploadImage] Cloudinary upload failed:", result.error);
          return {
            success: false,
            error:
              result.error ||
              "Upload to cloud storage failed. Please try again or contact support.",
          };
        }

        console.log(`[uploadImage] Upload success: ${result.publicId}`);

        // Generate optimized URLs
        const thumbnailUrl = getThumbnailUrl(result.publicId);
        const fullUrl = getFullSizeImageUrl(result.publicId);

        return {
          success: true,
          publicId: result.publicId,
          url: fullUrl,
          thumbnailUrl: thumbnailUrl,
          filename: filename,
        };
      } catch (error) {
        console.error("[uploadImage] Unexpected error:", error);
        return {
          success: false,
          error:
            error instanceof Error
              ? error.message
              : "An unexpected error occurred during upload.",
        };
      }
    },
  );

// ─── Delete Image Function ──────────────────────────────────────────────────

export const deleteImage = createServerFn({ method: "POST" })
  .validator(deleteImageSchema)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const { publicId } = data;

      const deleted = await deleteImageFromCloudinary(publicId);

      if (!deleted) {
        return {
          success: false,
          error: "Failed to delete image",
        };
      }

      return { success: true };
    } catch (error) {
      console.error("Delete error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Delete failed",
      };
    }
  });

// ─── Batch Delete Function ──────────────────────────────────────────────────

export const deleteMultipleImages = createServerFn({ method: "POST" })
  .validator(
    z.object({
      publicIds: z.array(z.string().min(1)),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<{ success: true; deleted: number } | { success: false; error: string }> => {
      try {
        const { publicIds } = data;

        let deletedCount = 0;
        for (const id of publicIds) {
          const deleted = await deleteImageFromCloudinary(id);
          if (deleted) deletedCount++;
        }

        return {
          success: true,
          deleted: deletedCount,
        };
      } catch (error) {
        console.error("Batch delete error:", error);
        return {
          success: false,
          error: error instanceof Error ? error.message : "Batch delete failed",
        };
      }
    },
  );
