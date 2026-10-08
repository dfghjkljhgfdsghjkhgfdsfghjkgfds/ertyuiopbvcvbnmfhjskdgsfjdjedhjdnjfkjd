/**
 * CLOUDINARY IMAGE UPLOAD INTEGRATION
 * ─────────────────────────────────────────────────────────────────────────
 * Handles all image uploads to Cloudinary
 * Server-side only (uses API secret)
 */

import { v2 as cloudinary } from "cloudinary";

// ─── Configure Cloudinary ────────────────────────────────────────────────────

cloudinary.config({
  cloud_name: process.env["CLOUDINARY_CLOUD_NAME"],
  api_key: process.env["CLOUDINARY_API_KEY"],
  api_secret: process.env["CLOUDINARY_API_SECRET"],
});

// ─── Types ───────────────────────────────────────────────────────────────────

export interface UploadResult {
  success: boolean;
  url?: string;
  publicId?: string;
  error?: string;
}

export interface ImageDimensions {
  width: number;
  height: number;
}

// ─── Upload Functions ────────────────────────────────────────────────────────

/**
 * Upload image buffer to Cloudinary
 * @param buffer Image file buffer
 * @param filename Original filename
 * @param folder Cloudinary folder (optional)
 */
export async function uploadImageToCloudinary(
  buffer: Buffer,
  filename: string,
  folder?: string,
): Promise<UploadResult> {
  try {
    const uploadFolder = folder || process.env["CLOUDINARY_UPLOAD_FOLDER"] || "lightmart";

    // Upload to Cloudinary with retry logic
    let lastError: Error | null = null;
    const maxRetries = 2;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await new Promise<any>((resolve, reject) => {
          // Create timeout promise
          const timeoutId = setTimeout(() => {
            reject(new Error(`Upload timeout after ${120}s (attempt ${attempt + 1})`));
          }, 120000); // 2 minutes timeout

          const uploadStream = cloudinary.uploader.upload_stream(
            {
              folder: uploadFolder,
              resource_type: "auto",
              quality: "auto",
              fetch_format: "auto",
              flags: "progressive", // Progressive JPEG
              timeout: 120000, // Increased from 60s to 2 minutes
            },
            (error, result) => {
              clearTimeout(timeoutId);
              if (error) reject(error);
              else resolve(result);
            },
          );

          uploadStream.end(buffer);
        });

        return {
          success: true,
          url: result.secure_url,
          publicId: result.public_id,
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        console.warn(`Upload attempt ${attempt + 1} failed:`, lastError.message);

        // Don't retry if it's an auth error
        if (
          lastError.message.includes("401") ||
          lastError.message.includes("authentication")
        ) {
          throw lastError;
        }

        // Wait before retry (exponential backoff)
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
        }
      }
    }

    throw lastError || new Error("Upload failed after all retries");
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Upload failed",
    };
  }
}

/**
 * Delete image from Cloudinary
 * @param publicId Image public ID
 */
export async function deleteImageFromCloudinary(publicId: string): Promise<boolean> {
  try {
    await cloudinary.uploader.destroy(publicId);
    return true;
  } catch (error) {
    console.error("Cloudinary delete error:", error);
    return false;
  }
}

/**
 * Transform image URL with optimizations
 * Useful for creating thumbnails, different sizes, etc.
 */
export function getOptimizedImageUrl(
  publicId: string,
  dimensions?: ImageDimensions,
  quality = 85,
): string {
  const params = [];

  if (dimensions) {
    params.push(`w_${dimensions.width}`);
    params.push(`h_${dimensions.height}`);
    params.push("c_fill"); // Fill crop mode
  }

  params.push(`q_${quality}`);
  params.push("f_auto"); // Auto format (webp, etc)

  const transformation = params.join(",");
  return `https://res.cloudinary.com/${process.env["CLOUDINARY_CLOUD_NAME"]}/image/upload/${transformation}/${publicId}`;
}

/**
 * Create thumbnail URL from original image
 */
export function getThumbnailUrl(publicId: string): string {
  return getOptimizedImageUrl(publicId, { width: 400, height: 400 }, 80);
}

/**
 * Create full-size product image URL
 */
export function getFullSizeImageUrl(publicId: string): string {
  return getOptimizedImageUrl(
    publicId,
    { width: 2000, height: 2000 },
    parseInt(process.env["CLOUDINARY_QUALITY"] || "85"),
  );
}

// ─── Batch Operations ────────────────────────────────────────────────────────

/**
 * Upload multiple images in parallel
 */
export async function uploadMultipleImages(
  files: Array<{ buffer: Buffer; filename: string }>,
  folder?: string,
): Promise<UploadResult[]> {
  return Promise.all(
    files.map((file) => uploadImageToCloudinary(file.buffer, file.filename, folder)),
  );
}

/**
 * Delete multiple images in parallel
 */
export async function deleteMultipleImages(publicIds: string[]): Promise<boolean[]> {
  return Promise.all(publicIds.map((id) => deleteImageFromCloudinary(id)));
}

// ─── Validation ──────────────────────────────────────────────────────────────

/**
 * Check if file is a valid image
 */
export function isValidImageType(mimeType: string): boolean {
  const validTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif",
    "image/svg+xml",
  ];
  return validTypes.includes(mimeType);
}

/**
 * Check file size (max 10MB)
 */
export function isValidImageSize(sizeBytes: number, maxMB = 10): boolean {
  return sizeBytes <= maxMB * 1024 * 1024;
}

// ─── Export Client-Safe Functions ────────────────────────────────────────────

/**
 * Client-safe upload config (no secrets!)
 * Use this for client-side image uploads if needed
 */
export function getClientUploadConfig() {
  return {
    cloudName: process.env["CLOUDINARY_CLOUD_NAME"],
    uploadPreset: process.env["CLOUDINARY_UPLOAD_PRESET"], // Must create in Cloudinary dashboard
  };
}
