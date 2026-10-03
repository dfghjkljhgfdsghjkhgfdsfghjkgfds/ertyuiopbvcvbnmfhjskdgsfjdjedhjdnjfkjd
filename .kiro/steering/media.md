---
inclusion: always
---

# Media & File Upload Architecture

## Overview

All admin-managed image fields (product images, category images, brand logos, hero banner images, promo images, etc.) must go through a single, reusable media system. There is no one-off file handling per entity — every upload flows through the same pipeline.

---

## Supported File Formats

The following image formats are supported for upload through the admin panel:

| Format | MIME type       | Notes                                                              |
| ------ | --------------- | ------------------------------------------------------------------ |
| JPEG   | `image/jpeg`    | Preferred for photos                                               |
| JPG    | `image/jpeg`    | Same as JPEG                                                       |
| PNG    | `image/png`     | Preferred for logos with transparency                              |
| WEBP   | `image/webp`    | Preferred output format for product images                         |
| AVIF   | `image/avif`    | Modern format; pass-through without re-encode                      |
| GIF    | `image/gif`     | Allowed for animated content only; not re-encoded                  |
| SVG    | `image/svg+xml` | Must be sanitized before storage and serving (see SVG rules below) |

**Do not accept any other file types.** Reject uploads with a clear error if the MIME type or file extension does not match the list above. Validate the MIME type server-side by reading the file's magic bytes — do not trust the `Content-Type` header or file extension alone.

---

## SVG Safety

SVGs are a vector injection risk. Every uploaded SVG **must** be sanitized before being stored or served.

### Sanitization rules

- Strip all `<script>` tags and their contents.
- Strip all `on*` event attributes (`onclick`, `onload`, `onerror`, etc.).
- Strip all `<foreignObject>` elements.
- Strip all `javascript:` URI references in `href`, `xlink:href`, `src`, and similar attributes.
- Strip `<use>` elements referencing external URLs.
- Strip `<!DOCTYPE` and XML processing instructions outside the root `<svg>` element.
- Preserve all visual SVG elements: paths, shapes, text, gradients, filters, symbols, defs.

### Implementation

Use a server-side sanitization library. Acceptable options (in preference order):

1. `@mattkrick/sanitize-svg` — purpose-built, lightweight
2. `DOMPurify` run in a Node.js context with `jsdom`

Never serve a raw uploaded SVG without sanitization. Sanitization must happen in the server function **before** writing to storage.

### SVG storage

- Store sanitized SVG as UTF-8 text with a `.svg` extension.
- Serve with `Content-Type: image/svg+xml` and `Content-Security-Policy: sandbox` header.
- Do not resize or convert SVGs — serve them as-is after sanitization.

---

## Upload Pipeline

```
Client (react-dropzone)
  → POST to admin server function (createServerFn, multipart/form-data)
  → Server: validate file type (magic bytes check)
  → Server: validate file size (max 10 MB)
  → Server: check admin role (requireAdmin())
  → Server: for SVG — sanitize
  → Server: for raster images — resize + convert with sharp
  → Server: generate UUID-based storage key (never use original filename as key)
  → Server: PUT to Cloudflare R2 (or write to public/uploads/ in dev)
  → Server: insert row into media_files table
  → Return: { id, url, filename, mimeType } to client
```

### File naming

- Storage key format: `media/<year>/<month>/<uuid>.<ext>` (e.g. `media/2026/09/a1b2c3d4-e5f6-7890-abcd-ef1234567890.webp`)
- Never use the original filename as the storage key — this prevents path traversal and filename collision attacks.
- The original filename is stored in `media_files.original_name` for display purposes only.

---

## Image Processing (raster formats)

All raster image uploads (JPEG, PNG, WEBP, AVIF) are processed with `sharp` on the server before storage.

### Product images

- Full size: resize to max 2000×2000px, maintain aspect ratio, convert to WEBP at 85% quality.
- Thumbnail: resize to 400×400px (cover crop), convert to WEBP at 80% quality. Stored alongside full size with `_thumb` suffix in the key.

### Category / brand logos

- Resize to max 800×800px, convert to WEBP at 90% quality.
- For PNG originals with transparency: preserve alpha channel in WEBP output.

### Hero banners

- Resize to max 1920×900px, maintain aspect ratio, convert to WEBP at 88% quality.

### GIFs

- Do not re-encode or resize GIFs (would lose animation). Store as-is after MIME validation and size check.

### AVIF

- Pass through without re-encoding (sharp AVIF encode is CPU-intensive). Store as-is.

---

## Media Library

The admin media library (`/admin/media`) provides:

- Grid view of all uploaded files with thumbnails
- Filter by MIME type, uploader, upload date
- Search by original filename or alt text
- Alt text editing in-place
- Bulk delete (soft delete in DB, hard delete in R2 — with confirmation dialog)
- "Pick from library" modal used by product images, brand logos, banner images, and any other image field

### `ImagePicker` component

A shared `src/components/admin/shared/ImagePicker.tsx` component is used by every admin form that needs an image field. It offers:

- Upload new file (triggers the upload pipeline)
- Pick from media library
- Clear / remove
- Preview of the selected image
- Display of alt text

Do not build one-off image upload UIs per entity. Always use `ImagePicker`.

---

## Storage Configuration

### Development

```
Storage:   public/uploads/ (served statically by Vite dev server)
URL:       http://localhost:3000/uploads/<uuid>.<ext>
```

### Production

```
Storage:   Cloudflare R2
URL:       https://<R2_PUBLIC_DOMAIN>/media/<year>/<month>/<uuid>.<ext>
```

Required environment variables for production:

```
R2_ENDPOINT=          # e.g. https://<account-id>.r2.cloudflarestorage.com
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_PUBLIC_DOMAIN=     # public bucket URL or CDN domain
```

The upload server function checks `process.env.NODE_ENV` to choose the storage backend. No other code needs to know which backend is active.

---

## `media_files` Table

Every uploaded file has a record in the `media_files` DB table regardless of which entity uses it. This enables the media library, prevents orphaned files, and allows future garbage collection.

```ts
media_files: {
  id:            string,   // UUID
  filename:      string,   // storage key
  original_name: string,   // original upload filename (display only)
  mime_type:     string,
  size_bytes:    number,
  url:           string,   // public serving URL
  storage_key:   string,   // R2 object key or local path
  alt_text:      string | null,
  uploaded_by:   string,   // user_id (FK → users)
  created_at:    string,   // ISO 8601
}
```

When an image is deleted:

1. Soft-delete (set `deleted_at`) in `media_files`.
2. Delete the object from R2 (or remove from `public/uploads/`).
3. Write to `audit_logs`.
4. Entities that reference the deleted image URL will show a broken image — this is acceptable and expected. The admin UI should warn before deleting a file that is in use.

---

## Security Rules for Uploads

- Only authenticated admin users may upload files.
- File size limit: 10 MB per file.
- File type validation: magic bytes check server-side (not just extension or `Content-Type` header).
- MIME types are validated against the explicit allow-list above.
- Storage keys are UUIDs — never derived from user input.
- SVGs are sanitized before storage.
- The upload endpoint is protected by `requireAdmin()` and the CSRF middleware.
- Never allow the client to specify the storage key, bucket, or destination path.
