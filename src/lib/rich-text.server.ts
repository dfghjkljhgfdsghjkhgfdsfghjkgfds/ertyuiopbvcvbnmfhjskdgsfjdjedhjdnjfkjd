/**
 * RICH TEXT (SERVER ONLY) — ADS Wholesaler
 * Prepares an admin-written / pasted HTML description for storage:
 *   1. sanitize (allowlist — see shared/utils/sanitize-html.ts)
 *   2. move embedded images to Cloudinary:
 *        • base64 data URLs (pasted screenshots, Docs images converted in the editor)
 *        • temporary third-party URLs (Google Docs "googleusercontent", Word, etc.)
 *      so descriptions stay small and fast to load. If an upload fails the
 *      original image is kept, so nothing the admin pasted is lost.
 */

import { sanitizeHtml } from "@shared/utils/sanitize-html";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** Hosts whose image links expire or need a login — copy them to our storage */
const TEMPORARY_HOSTS =
  /(googleusercontent\.com|docs\.google\.com|sharepoint\.com|onedrive|live\.com)/i;

function extFor(mime: string): string {
  return mime.includes("png")
    ? "png"
    : mime.includes("webp")
      ? "webp"
      : mime.includes("gif")
        ? "gif"
        : "jpg";
}

async function uploadBuffer(buffer: Buffer, mime: string, name: string): Promise<string | null> {
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) return null;
  const { uploadImageToCloudinary } = await import("@/lib/cloudinary");
  const folder = `${process.env["CLOUDINARY_UPLOAD_FOLDER"] || "lightmart"}/descriptions`;
  const res = await uploadImageToCloudinary(buffer, `${name}.${extFor(mime)}`, folder);
  return res.success && res.url ? res.url : null;
}

async function storeImage(src: string, index: number): Promise<string | null> {
  try {
    const data = /^data:(image\/[a-z+.-]+);base64,([\s\S]+)$/i.exec(src);
    if (data) {
      return uploadBuffer(
        Buffer.from(data[2]!.replace(/\s/g, ""), "base64"),
        data[1]!,
        `desc-${Date.now()}-${index}`,
      );
    }
    if (/^https?:\/\//i.test(src) && TEMPORARY_HOSTS.test(new URL(src).hostname)) {
      const res = await fetch(src, { signal: AbortSignal.timeout(15_000) });
      const mime = res.headers.get("content-type") ?? "";
      if (!res.ok || !mime.startsWith("image/")) return null;
      return uploadBuffer(
        Buffer.from(await res.arrayBuffer()),
        mime,
        `desc-${Date.now()}-${index}`,
      );
    }
  } catch (err) {
    console.error("[rich-text] image upload failed:", err instanceof Error ? err.message : err);
  }
  return null;
}

export async function prepareDescriptionHtml(html: string): Promise<string> {
  let clean = sanitizeHtml(html);
  const srcs = [...clean.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]!);
  const toMove = [...new Set(srcs.map((s) => s.replace(/&amp;/g, "&")))].filter(
    (s) => s.startsWith("data:") || (/^https?:/i.test(s) && TEMPORARY_HOSTS.test(s)),
  );
  // Upload a few at a time
  const results = new Map<string, string>();
  for (let i = 0; i < toMove.length; i += 4) {
    const batch = toMove.slice(i, i + 4);
    const urls = await Promise.all(batch.map((src, j) => storeImage(src, i + j)));
    batch.forEach((src, j) => urls[j] && results.set(src, urls[j]!));
  }
  for (const [from, to] of results) {
    const escaped = from.replace(/&/g, "&amp;");
    clean = clean.split(`src="${escaped}"`).join(`src="${to}"`);
  }
  return clean;
}
