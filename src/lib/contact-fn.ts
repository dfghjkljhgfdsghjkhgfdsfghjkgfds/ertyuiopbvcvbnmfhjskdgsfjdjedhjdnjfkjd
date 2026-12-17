/**
 * CONTACT FORM — ADS Wholesaler
 * Saves every Contact page message so staff see it in Admin → Contact Forms.
 * Safe to import from client files; server-only code is lazy-imported.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const contactInquirySchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(120),
  email: z.string().trim().email("Enter a valid email address").max(200),
  phone: z.string().trim().max(40).optional(),
  business: z.string().trim().max(160).optional(),
  subject: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1, "Write a message").max(4000),
  /** Honeypot: real visitors never fill this hidden field. */
  website: z.string().max(200).optional(),
});

export const submitContactInquiry = createServerFn({ method: "POST" })
  .validator(contactInquirySchema)
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const { saveContactInquiry } = await import("./contact.server");
    return saveContactInquiry(data);
  });
