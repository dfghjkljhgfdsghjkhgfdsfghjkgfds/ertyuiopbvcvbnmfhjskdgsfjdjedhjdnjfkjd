/**
 * WELCOME EMAIL — sent once to a new subscriber ("Get the Best Wholesale Deals").
 * Thanks them and tells them about ADS Wholesaler. Skipped silently when SMTP isn't set.
 */

import { getRequestHost, getRequestProtocol } from "@tanstack/react-start/server";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function siteOrigin(): string {
  try {
    const host = getRequestHost({ xForwardedHost: true });
    const proto = getRequestProtocol({ xForwardedProto: true }) || "https";
    if (host) return `${proto}://${host}`;
  } catch {
    /* not in a request */
  }
  return "";
}

export async function sendSubscriberWelcome(email: string): Promise<void> {
  try {
    const { getMailTransporter, mailFrom } = await import("@/lib/mailer.server");
    const t = getMailTransporter();
    if (!t) {
      console.warn("[subscribers] SMTP not set — skipping welcome email");
      return;
    }
    const { getServerStoreConfig } = await import("@/lib/orders");
    const config = await getServerStoreConfig();
    const name = config.name || "ADS Wholesaler";
    const phone = config.contact?.phone ?? null;
    const support = config.contact?.email ?? process.env["ORDER_NOTIFY_EMAIL"] ?? null;
    const site = siteOrigin();
    const link = (path: string, label: string) =>
      site
        ? `<a href="${esc(site + path)}" style="color:#f56808;font-weight:bold;text-decoration:none">${esc(label)}</a>`
        : esc(label);

    const perks = [
      ["Wholesale prices", "Bulk pricing on groceries, drinks, snacks and household supplies."],
      ["Single or by the case", "Buy one unit or a full case — save more when you buy in bulk."],
      ["Texas delivery", "Reliable delivery across Texas, or pick up at our store."],
      ["Weekly deals", "Be the first to hear about offers, new stock and seasonal specials."],
      ["Tax-exempt buyers", "Have a resale certificate? We can set your account to tax-exempt."],
    ];

    const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#222">
  <div style="background:#f56808;color:#fff;padding:18px 22px;font-size:22px;font-weight:bold">${esc(name)}</div>
  <div style="padding:22px;border:1px solid #eee;border-top:0;line-height:1.55;font-size:15px">
    <h2 style="margin:0 0 10px;color:#0f1f38">Thank you for subscribing! 🎉</h2>
    <p style="margin:0 0 14px">You're now on the list for the best wholesale deals from <b>${esc(name)}</b> —
    the B2B wholesale grocery supplier for restaurants, stores, cafés and businesses across Texas.</p>
    <h3 style="margin:18px 0 8px;color:#0f1f38">Why businesses buy from us</h3>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      ${perks
        .map(
          ([t1, t2]) =>
            `<tr><td style="padding:6px 8px 6px 0;vertical-align:top;color:#f56808;font-weight:bold">✓</td>
             <td style="padding:6px 0"><b>${esc(t1!)}</b><br><span style="color:#555">${esc(t2!)}</span></td></tr>`,
        )
        .join("")}
    </table>
    <h3 style="margin:18px 0 8px;color:#0f1f38">Get started</h3>
    <p style="margin:0 0 6px">• ${link("/auth?tab=register", "Create your free business account")} to see wholesale prices and order online.</p>
    <p style="margin:0 0 6px">• ${link("/specials", "Browse this week's offers")}</p>
    <p style="margin:0 0 14px">• ${link("/shop", "Shop all products")}</p>
    ${
      phone || support
        ? `<p style="margin:0 0 14px">Questions? We're happy to help${phone ? ` — call <b>${esc(phone)}</b>` : ""}${
            support ? `${phone ? " or" : " —"} email <a href="mailto:${esc(support)}" style="color:#f56808">${esc(support)}</a>` : ""
          }.</p>`
        : ""
    }
    <p style="margin:18px 0 0">Thanks again,<br><b>The ${esc(name)} team</b></p>
    <p style="margin:22px 0 0;font-size:12px;color:#888">You're getting this email because ${esc(email)} subscribed on our website.
    Don't want deals emails? Just reply "unsubscribe" and we'll remove you.</p>
  </div>
</div>`;

    const text = [
      `Thank you for subscribing to ${name}!`,
      "",
      `You're now on the list for the best wholesale deals from ${name} — the B2B wholesale grocery supplier for businesses across Texas.`,
      "",
      ...perks.map(([a, b]) => `- ${a}: ${b}`),
      "",
      site ? `Create your free business account: ${site}/auth?tab=register` : "",
      site ? `This week's offers: ${site}/specials` : "",
      phone ? `Call us: ${phone}` : "",
      "",
      `Thanks again, The ${name} team`,
      `Don't want deals emails? Reply "unsubscribe".`,
    ]
      .filter((l) => l !== "")
      .join("\n");

    await t.sendMail({
      from: mailFrom(name),
      to: email,
      ...(support ? { replyTo: support } : {}),
      subject: `Thanks for subscribing to ${name} — wholesale deals are on the way`,
      html,
      text,
    });
  } catch (error) {
    console.error("[subscribers] welcome email failed:", error);
  }
}
