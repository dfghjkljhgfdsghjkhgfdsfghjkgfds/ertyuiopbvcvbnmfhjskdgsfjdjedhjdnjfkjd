/**
 * MEDIA SERVER FUNCTIONS — thin wrappers safe for client import.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const uploadMedia = createServerFn({ method: "POST" })
  .validator(
    z.object({
      filename: z.string(),
      mimeType: z.string(),
      base64: z.string(),
      altText: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("./auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "media.upload");
    const { uploadMediaImpl } = await import("./media.server");
    return uploadMediaImpl({
      filename: data.filename,
      mimeType: data.mimeType,
      base64: data.base64,
      altText: data.altText ?? undefined,
      uploadedBy: admin.id,
    });
  });

export const listMedia = createServerFn({ method: "GET" })
  .validator(
    z.object({
      page: z.coerce.number().default(1),
      limit: z.coerce.number().default(24),
      search: z.string().optional(),
      mimeType: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("./auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "media.view");
    const { listMediaImpl } = await import("./media.server");
    return listMediaImpl({
      page: data.page,
      limit: data.limit,
      search: data.search,
      mimeType: data.mimeType,
    });
  });

export const deleteMedia = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("./auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "media.delete");
    const { deleteMediaImpl } = await import("./media.server");
    await deleteMediaImpl(data.id, admin.id);
    return { success: true };
  });

export const updateMediaAlt = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), altText: z.string() }))
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("./auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "media.view");
    const { dbUpdateMediaAltText } = await import("@/lib/db/repositories/media.repo");
    await dbUpdateMediaAltText(data.id, data.altText);
    return { success: true };
  });
