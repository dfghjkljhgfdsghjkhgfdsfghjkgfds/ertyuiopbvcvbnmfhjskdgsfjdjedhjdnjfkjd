/**
 * ADMIN EMAIL — is Gmail SMTP set up, and send a test email.
 * Env (in .env): SMTP_USER, SMTP_PASS (Gmail App Password), ORDER_NOTIFY_EMAIL (optional).
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function staff() {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const a = await requireAdmin();
  await requirePermission(a, "settings.view");
  return a;
}

export type EmailStatus = {
  configured: boolean;
  sender: string | null;
  notifyInbox: string | null;
};

export const adminEmailStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<EmailStatus> => {
    await staff();
    const sender = process.env["SMTP_USER"] || null;
    return {
      configured: !!(process.env["SMTP_USER"] && process.env["SMTP_PASS"]),
      sender,
      notifyInbox: process.env["ORDER_NOTIFY_EMAIL"] || sender,
    };
  },
);

export const adminSendTestEmail = createServerFn({ method: "POST" })
  .validator(z.object({ to: z.string().trim().email().max(200) }))
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; error: string }> => {
    await staff();
    const { getMailTransporter, mailFrom } = await import("@/lib/mailer.server");
    const t = getMailTransporter();
    if (!t) return { ok: false, error: "Email is not set up yet — add SMTP_USER and SMTP_PASS to .env." };
    const { getServerStoreConfig } = await import("@/lib/orders");
    const { name } = await getServerStoreConfig();
    try {
      await t.sendMail({
        from: mailFrom(name),
        to: data.to,
        subject: `Test email from ${name}`,
        text: `This is a test email from the ${name} admin panel.\n\nIf you can read this, order confirmations, status updates and password resets will be delivered.`,
      });
      return { ok: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error("[email] test send failed:", msg);
      return {
        ok: false,
        error: /Invalid login|BadCredentials|535/i.test(msg)
          ? "Gmail refused the login. SMTP_PASS must be a Gmail App Password (not your normal password)."
          : `Sending failed: ${msg.slice(0, 160)}`,
      };
    }
  });
