/**
 * MAILER — Gmail SMTP transport shared by order emails and password resets.
 * Env: SMTP_USER (Gmail address), SMTP_PASS (Gmail App Password).
 */

import nodemailer from "nodemailer";

let transporter: nodemailer.Transporter | null = null;

/** null when SMTP_USER / SMTP_PASS are not set. */
export function getMailTransporter(): nodemailer.Transporter | null {
  const user = process.env["SMTP_USER"];
  const pass = process.env["SMTP_PASS"];
  if (!user || !pass) return null;
  transporter ??= nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass: pass.replace(/\s+/g, "") },
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 10_000,
  });
  return transporter;
}

/** "Store Name" <smtp-user@gmail.com> */
export function mailFrom(storeName: string): string {
  return `"${storeName.replace(/"/g, "")}" <${process.env["SMTP_USER"]}>`;
}
