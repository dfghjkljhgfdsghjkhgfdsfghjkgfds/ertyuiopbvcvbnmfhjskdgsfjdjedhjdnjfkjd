/**
 * ORDER EMAILS — Battery Mandu (server only)
 * ─────────────────────────────────────────────────────────────────────────────
 * After every successful order two emails go out through Gmail SMTP:
 *   1. "New order" alert to the store inbox (ORDER_NOTIFY_EMAIL)
 *   2. "Order confirmed" receipt to the customer's checkout email
 *
 * Env:
 *   SMTP_USER          Gmail address that sends the mail
 *   SMTP_PASS          Gmail App Password (Google Account → Security → App passwords)
 *   ORDER_NOTIFY_EMAIL Store inbox for new-order alerts (defaults to SMTP_USER)
 *
 * When SMTP_USER / SMTP_PASS are missing, emails are skipped (logged) and the
 * order is unaffected. Sending never throws and is capped by a timeout so it
 * can't hang checkout.
 */

import nodemailer from "nodemailer";
import type { Order } from "@/lib/orders";

const SEND_TIMEOUT_MS = 10_000;

const PAYMENT_LABELS: Record<string, string> = {
  cash_on_delivery: "Cash on Delivery",
  bank_transfer: "Bank Transfer",
  online_payment: "Online Payment",
};

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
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

function esc(v: string | null | undefined): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(order: Order, amount: number): string {
  const code = order.currencyCode === "NPR" ? "Rs." : order.currencyCode;
  return `${code} ${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function addressLines(order: Order): string {
  const a = order.shippingAddress;
  return [
    a.address,
    a.ward ? `Ward ${a.ward}` : null,
    a.landmark ? `Near ${a.landmark}` : null,
    [a.city, a.district, a.state].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .map((l) => esc(l))
    .join("<br>");
}

function orderTable(order: Order): string {
  const rows = order.items
    .map(
      (i) => `<tr>
        <td style="padding:8px;border-bottom:1px solid #eee">${esc(i.productName)}${
          i.variantLabel ? `<br><span style="color:#777;font-size:12px">${esc(i.variantLabel)}</span>` : ""
        }</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${i.quantity}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${money(order, i.lineTotal)}</td>
      </tr>`,
    )
    .join("");
  const line = (label: string, value: string, bold = false) =>
    `<tr><td colspan="2" style="padding:6px 8px;text-align:right;${bold ? "font-weight:bold" : "color:#555"}">${label}</td>
     <td style="padding:6px 8px;text-align:right;${bold ? "font-weight:bold" : ""}">${value}</td></tr>`;
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">
    <thead><tr style="background:#f6f6f6">
      <th style="padding:8px;text-align:left">Product</th>
      <th style="padding:8px">Qty</th>
      <th style="padding:8px;text-align:right">Total</th>
    </tr></thead>
    <tbody>${rows}
      ${line("Subtotal", money(order, order.subtotal))}
      ${order.discountTotal > 0 ? line("Discount", `− ${money(order, order.discountTotal)}`) : ""}
      ${line("Delivery", order.shippingCost > 0 ? money(order, order.shippingCost) : "Free")}
      ${order.taxAmount > 0 ? line("Tax", money(order, order.taxAmount)) : ""}
      ${line("Order total", money(order, order.orderTotal), true)}
    </tbody>
  </table>`;
}

function details(order: Order): string {
  const a = order.shippingAddress;
  const placed = new Date(order.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu" });
  return `<table style="font-size:14px;margin:12px 0">
    <tr><td style="color:#777;padding-right:12px">Order ID</td><td><b>${esc(order.id)}</b></td></tr>
    <tr><td style="color:#777;padding-right:12px">Placed on</td><td>${esc(placed)}</td></tr>
    <tr><td style="color:#777;padding-right:12px">Payment</td><td>${esc(PAYMENT_LABELS[order.paymentMethodId] ?? order.paymentMethodId)}</td></tr>
  </table>
  <h3 style="margin:16px 0 6px">Delivery address</h3>
  <p style="margin:0;font-size:14px;line-height:1.5"><b>${esc(a.fullName)}</b><br>${esc(a.phone)}<br>${esc(a.email)}<br>${addressLines(order)}</p>
  ${order.notes ? `<p style="font-size:14px"><b>Note:</b> ${esc(order.notes)}</p>` : ""}`;
}

function layout(storeName: string, body: string): string {
  return `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#222">
    <div style="background:#f59e0b;color:#fff;padding:16px 20px;font-size:20px;font-weight:bold">${esc(storeName)}</div>
    <div style="padding:20px;border:1px solid #eee;border-top:0">${body}</div>
  </div>`;
}

function withTimeout<T>(p: Promise<T>): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("email send timed out")), SEND_TIMEOUT_MS),
    ),
  ]);
}

/** Send the store alert and the customer confirmation. Never throws. */
export async function sendOrderEmails(order: Order, storeName: string): Promise<void> {
  const t = getTransporter();
  if (!t) {
    console.warn("[order-email] SMTP_USER / SMTP_PASS not set — skipping order emails");
    return;
  }
  const from = `"${storeName.replace(/"/g, "")}" <${process.env["SMTP_USER"]}>`;
  const storeInbox = process.env["ORDER_NOTIFY_EMAIL"] || process.env["SMTP_USER"]!;
  const customer = order.shippingAddress;

  const storeMail = t.sendMail({
    from,
    to: storeInbox,
    replyTo: customer.email,
    subject: `New order ${order.id} — ${money(order, order.orderTotal)} from ${customer.fullName}`,
    html: layout(
      storeName,
      `<h2 style="margin-top:0">New order received</h2>
       ${details(order)}
       <h3 style="margin:16px 0 6px">Items</h3>
       ${orderTable(order)}`,
    ),
  });

  const customerMail = t.sendMail({
    from,
    to: customer.email,
    replyTo: storeInbox,
    subject: `Your order ${order.id} is confirmed — ${storeName}`,
    html: layout(
      storeName,
      `<h2 style="margin-top:0">Thank you for your order, ${esc(customer.fullName)}!</h2>
       <p style="font-size:14px">We've received your order and will contact you soon about delivery.</p>
       ${details(order)}
       <h3 style="margin:16px 0 6px">Items</h3>
       ${orderTable(order)}
       <p style="font-size:13px;color:#777;margin-top:20px">Questions? Just reply to this email.</p>`,
    ),
  });

  const results = await Promise.allSettled([withTimeout(storeMail), withTimeout(customerMail)]);
  results.forEach((r, i) => {
    if (r.status === "rejected") {
      console.error(`[order-email] ${i === 0 ? "store alert" : "customer confirmation"} failed`, r.reason);
    }
  });
}

// ─── Status updates ──────────────────────────────────────────────────────────

const STATUS_COPY: Record<Order["status"], { label: string; color: string; message: string }> = {
  pending: {
    label: "Order received",
    color: "#6b7280",
    message: "We've received your order and will review it shortly.",
  },
  payment_pending: {
    label: "Awaiting payment",
    color: "#d97706",
    message: "We're waiting for your payment. Your order will be processed once it's received.",
  },
  confirmed: {
    label: "Confirmed",
    color: "#2563eb",
    message: "Good news — your order is confirmed and will be packed soon.",
  },
  processing: {
    label: "Processing",
    color: "#2563eb",
    message: "Your order is being packed and prepared for shipping.",
  },
  shipped: {
    label: "Shipped",
    color: "#7c3aed",
    message: "Your order has been shipped and is on its way to you.",
  },
  out_for_delivery: {
    label: "Out for delivery",
    color: "#ea580c",
    message: "Your order is out for delivery and will reach you today. Please keep your phone reachable.",
  },
  delivered: {
    label: "Delivered",
    color: "#16a34a",
    message: "Your order has been delivered. Thank you for shopping with us!",
  },
  cancelled: {
    label: "Cancelled",
    color: "#dc2626",
    message: "Your order has been cancelled. If you didn't request this, please reply to this email.",
  },
  refunded: {
    label: "Refunded",
    color: "#dc2626",
    message: "Your order has been refunded. The amount will reach you through your original payment method.",
  },
};

/** Tell the customer their order moved to a new status. Never throws. */
export async function sendOrderStatusEmail(
  order: Order,
  storeName: string,
  note?: string | null,
): Promise<void> {
  const t = getTransporter();
  if (!t) {
    console.warn("[order-email] SMTP_USER / SMTP_PASS not set — skipping status email");
    return;
  }
  const copy = STATUS_COPY[order.status];
  if (!copy || !order.shippingAddress.email) return;
  const storeInbox = process.env["ORDER_NOTIFY_EMAIL"] || process.env["SMTP_USER"]!;

  try {
    await withTimeout(
      t.sendMail({
        from: `"${storeName.replace(/"/g, "")}" <${process.env["SMTP_USER"]}>`,
        to: order.shippingAddress.email,
        replyTo: storeInbox,
        subject: `Order ${order.id}: ${copy.label} — ${storeName}`,
        html: layout(
          storeName,
          `<p style="margin:0 0 8px;font-size:14px">Hi ${esc(order.shippingAddress.fullName)},</p>
           <div style="display:inline-block;background:${copy.color};color:#fff;padding:6px 14px;border-radius:999px;font-weight:bold;font-size:14px">${esc(copy.label)}</div>
           <p style="font-size:15px;margin:14px 0">${esc(copy.message)}</p>
           ${note ? `<p style="font-size:14px;background:#f6f6f6;padding:10px;border-radius:6px"><b>Note from the store:</b> ${esc(note)}</p>` : ""}
           ${details(order)}
           <h3 style="margin:16px 0 6px">Items</h3>
           ${orderTable(order)}
           <p style="font-size:13px;color:#777;margin-top:20px">Questions? Just reply to this email.</p>`,
        ),
      }),
    );
  } catch (err) {
    console.error(`[order-email] status email (${order.status}) failed`, err);
  }
}
