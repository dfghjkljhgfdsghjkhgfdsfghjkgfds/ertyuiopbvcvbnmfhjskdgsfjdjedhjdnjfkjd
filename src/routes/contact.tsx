import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import * as React from "react";
import { Briefcase, Check, ChevronDown, Clock, Headset, Mail, MapPin, MessageCircle, Phone, Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { loadBootstrap } from "@/lib/bootstrap-query";
import { absoluteUrl, breadcrumbJsonLd, jsonLdScript } from "@/lib/seo";
import { useStoreConfig } from "@/providers/StoreProvider";
import { openSellerChat } from "@/components/chat/chat-events";
import { useAuth } from "@/providers/AuthProvider";
import { sendMyChatMessage } from "@/lib/my-orders-fn";

/** CONTACT US — details from Admin → Settings (General + Pages) */
export const Route = createFileRoute("/contact")({
  loader: ({ context }) => loadBootstrap(context.queryClient),
  head: ({ loaderData }) => {
    const config = loaderData?.config ?? storeConfig;
    const title = `Contact Us — ${config.name}`;
    const description = config.contact.intro;
    const url = absoluteUrl(config.siteUrl, "/contact");
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        jsonLdScript({
          "@context": "https://schema.org",
          "@type": "ContactPage",
          name: title,
          url,
          about: { "@id": `${absoluteUrl(config.siteUrl)}#store` },
        }),
        jsonLdScript(
          breadcrumbJsonLd(config.siteUrl, [
            { name: "Home", path: "/" },
            { name: "Contact Us", path: "/contact" },
          ]),
        ),
      ],
    };
  },
  component: ContactPage,
});

const NAVY = "#153153";

const inputCls =
  "h-11 w-full rounded-lg border border-border bg-white px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15";

function Field({ label, optional, children }: { label: string; optional?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-foreground">
        {label}
        {optional && <span className="ml-1 font-normal text-muted-foreground">(optional)</span>}
      </span>
      {children}
    </label>
  );
}

const SUBJECTS = ["Product question", "Order or delivery", "Business account", "Bulk or regular supply", "Other"];

/**
 * Message form. Signed-in buyers: sent to the store's chat inbox
 * (Admin → Messages) through the existing customer chat. Guests: opens their
 * email app addressed to the store email, or asks them to sign in when the
 * store has no email set.
 */
function ContactForm({ storeEmail }: { storeEmail: string | null }) {
  const { user } = useAuth();
  const [form, setForm] = React.useState({
    name: user?.name ?? "",
    business: "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    subject: SUBJECTS[0]!,
    message: "",
  });
  // The signed-in user can arrive after the first render — fill empty fields then.
  React.useEffect(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      name: f.name || user.name || "",
      email: f.email || user.email || "",
      phone: f.phone || user.phone || "",
    }));
  }, [user]);
  const [state, setState] = React.useState<"idle" | "sending" | "sent" | "error" | "needs-sign-in">("idle");
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const details = [
    `Subject: ${form.subject}`,
    `Name: ${form.name}`,
    form.business ? `Business: ${form.business}` : null,
    `Email: ${form.email}`,
    form.phone ? `Phone: ${form.phone}` : null,
  ].filter(Boolean);
  const body = `${details.join("\n")}\n\n${form.message}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (user) {
      setState("sending");
      try {
        const res = await sendMyChatMessage({
          data: { threadId: null, orderId: null, productId: null, body: body.slice(0, 2000) },
        });
        if (!res.ok) {
          setState("error");
          return;
        }
        setState("sent");
        setForm((f) => ({ ...f, message: "" }));
      } catch {
        setState("error");
      }
      return;
    }
    if (storeEmail) {
      window.location.href = `mailto:${storeEmail}?subject=${encodeURIComponent(form.subject)}&body=${encodeURIComponent(body)}`;
      return;
    }
    setState("needs-sign-in");
  }

  if (state === "sent") {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-white p-8">
        <span className="grid size-10 place-items-center rounded-full bg-green-50 text-green-600">
          <Check className="size-5" />
        </span>
        <h3 className="text-lg font-semibold" style={{ color: NAVY }}>
          Message sent
        </h3>
        <p className="text-sm text-muted-foreground">
          Our team will reply in your messages. You&apos;ll also get a notification.
        </p>
        <button type="button" onClick={() => setState("idle")} className="text-sm font-semibold text-primary hover:underline">
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-border border-t-4 border-t-primary bg-white p-6 md:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name">
          <input required value={form.name} onChange={set("name")} autoComplete="name" className={inputCls} />
        </Field>
        <Field label="Business name" optional>
          <input value={form.business} onChange={set("business")} autoComplete="organization" className={inputCls} />
        </Field>
        <Field label="Email">
          <input required type="email" value={form.email} onChange={set("email")} autoComplete="email" className={inputCls} />
        </Field>
        <Field label="Phone" optional>
          <input type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" className={inputCls} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Subject">
            <select value={form.subject} onChange={set("subject")} className={inputCls}>
              {SUBJECTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Message">
            <textarea
              required
              rows={5}
              maxLength={1500}
              value={form.message}
              onChange={set("message")}
              className={cn(inputCls, "h-auto resize-y py-3")}
            />
          </Field>
        </div>
      </div>

      {state === "needs-sign-in" && (
        <p className="mt-4 rounded-lg bg-[#fff3e8] px-4 py-3 text-sm text-foreground">
          Please{" "}
          <Link to="/auth" search={{ tab: "login" }} className="font-semibold text-primary hover:underline">
            sign in
          </Link>{" "}
          to send a message, or{" "}
          <button type="button" onClick={() => openSellerChat({ title: "Contact" })} className="font-semibold text-primary hover:underline">
            start a chat
          </button>
          .
        </p>
      )}
      {state === "error" && (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Your message couldn&apos;t be sent. Please try again or start a chat.
        </p>
      )}

      <button
        type="submit"
        disabled={state === "sending"}
        className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-primary px-7 text-sm font-semibold text-primary-foreground transition-colors hover:bg-[var(--primary-hover)] disabled:opacity-60"
      >
        {state === "sending" ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}

function ContactPage() {
  const config = useStoreConfig();
  const { email, phone, address, hours, mapEmbedUrl } = config.contact;
  const tel = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;
  const free = config.shipping.freeShippingThreshold;
  const cod = config.payments.cod;
  const chat = () => openSellerChat({ title: "Contact" });

  const options = [
    {
      icon: Headset,
      title: "Customer support",
      text: "Questions about products, prices or your account.",
      action: (
        <button type="button" onClick={chat} className="text-sm font-semibold text-primary hover:underline">
          Start a chat
        </button>
      ),
    },
    {
      icon: Truck,
      title: "Order & delivery",
      text: "Track an order, delivery times or a return.",
      action: (
        <Link to="/orders" className="text-sm font-semibold text-primary hover:underline">
          View my orders
        </Link>
      ),
    },
    {
      icon: Briefcase,
      title: "Business enquiries",
      text: "New accounts, bulk orders and regular supply.",
      action: (
        <a href="#message" className="text-sm font-semibold text-primary hover:underline">
          Send a message
        </a>
      ),
    },
  ];

  // Short answers, only about things the store really does (from settings).
  const pickup = config.shipping.pickupEnabled ?? true;
  const bank = config.payments.bankTransfer;
  const payWays = [cod.enabled && cod.label, bank.enabled && bank.label].filter(Boolean).join(" or ");
  const faqs: { q: string; a: ReactNode }[] = [
    {
      q: "How do I see wholesale prices?",
      a: (
        <>
          Prices are shown only to registered businesses. <Link to="/auth" search={{ tab: "register" }} className="font-medium text-primary hover:underline">Open a free business account</Link>, sign
          in, and every price on the site will appear.
        </>
      ),
    },
    {
      q: "Where do you deliver?",
      a: (
        <>
          We deliver to businesses across Texas.
          {free ? <> Delivery is free on orders over {formatPrice(free, config)}.</> : null}
          {pickup ? <> You can also choose &quot;Pick up&quot; at checkout.</> : null}
        </>
      ),
    },
    ...(payWays
      ? [
          {
            q: "How do I pay?",
            a:
              cod.enabled && !bank.enabled ? (
                <>You pay when your order arrives (Pay on Delivery). No card is needed online.</>
              ) : (
                <>You can pay by {payWays}. Choose your payment method at checkout.</>
              ),
          },
        ]
      : []),
    {
      q: "Can I buy tax-exempt?",
      a: (
        <>
          Yes. Enter your Texas sales tax permit or resale certificate number when you register, and we apply tax-exempt
          pricing to your orders.
        </>
      ),
    },
    {
      q: "How do I track my order?",
      a: <>Sign in and open <Link to="/orders" className="font-medium text-primary hover:underline">My orders</Link>. Tap the order to see its current status.</>,
    },
    {
      q: "Can I cancel or return an order?",
      a: (
        <>
          Yes. Open <Link to="/orders" className="font-medium text-primary hover:underline">My orders</Link> and choose the order. Tap &quot;Cancel&quot; before it ships, or
          &quot;Return&quot; after delivery. See our <Link to="/return-policy" className="font-medium text-primary hover:underline">return policy</Link>.
        </>
      ),
    },
    {
      q: "How can I reorder quickly?",
      a: (
        <>
          Use <Link to="/quick-order" className="font-medium text-primary hover:underline">Quick order</Link>: &quot;Buy again&quot; lists everything you ordered before, and
          &quot;Order by SKU&quot; lets you type product codes and quantities.
        </>
      ),
    },
  ];

  return (
    <div className="pb-16">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-6 md:px-6 md:pt-8">
        <div className="grid items-stretch overflow-hidden rounded-xl border border-border bg-white md:h-[400px] md:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col justify-center px-6 py-10 md:px-12">
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl" style={{ color: NAVY }}>
              How can we help?
            </h1>
            <p className="mt-3 text-base text-muted-foreground md:text-lg">
              Here to help with your orders, products and delivery.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={chat}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-[var(--primary-hover)]"
              >
                <MessageCircle className="size-4" /> Start a chat
              </button>
              <a
                href="#faq"
                className="inline-flex h-11 items-center rounded-lg border border-border px-6 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
                style={{ color: NAVY }}
              >
                FAQs
              </a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-6 text-sm">
              {hours && (
                <li className="flex items-center gap-2.5">
                  <Clock className="size-[18px] text-primary" />
                  <span className="text-foreground">{hours}</span>
                </li>
              )}
              <li className="flex items-center gap-2.5">
                <MapPin className="size-[18px] text-primary" />
                <span className="text-foreground">Serving businesses across Texas</span>
              </li>
            </ul>
          </div>
          <div className="relative h-64 overflow-hidden bg-[#fff6ee] sm:h-80 md:h-auto">
            {/* Soft backdrop behind the photo */}
            <span aria-hidden className="absolute -bottom-24 left-1/2 size-[30rem] -translate-x-1/2 rounded-full bg-[#fde3cd]" />
            <span aria-hidden className="absolute -bottom-10 left-1/2 size-[22rem] -translate-x-1/2 rounded-full bg-[#fbcfa8]/70" />
            <img
              src={`/images/${encodeURIComponent("contact page.png")}`}
              alt="ADS Wholesaler customer support team member at work"
              className="absolute inset-x-0 bottom-0 mx-auto h-full w-full object-contain object-bottom"
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 md:px-6">
        {/* ── Contact options ───────────────────────────────────────────── */}
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {options.map((o) => (
            <li
              key={o.title}
              className="group flex gap-4 rounded-xl border border-border bg-white p-5 transition-colors hover:border-primary/40 md:flex-col md:gap-0 md:p-6"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#fff1e6] text-primary transition-colors group-hover:bg-primary group-hover:text-white md:mb-4">
                <o.icon className="size-5" />
              </span>
              <div className="flex flex-1 flex-col">
                <h2 className="font-semibold" style={{ color: NAVY }}>
                  {o.title}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{o.text}</p>
                <div className="mt-auto pt-3 md:pt-4">{o.action}</div>
              </div>
            </li>
          ))}
        </ul>

        {/* ── Form + details ────────────────────────────────────────────── */}
        <section id="message" className="mt-12 grid scroll-mt-40 items-start gap-6 lg:grid-cols-[1fr_340px]">
          <div>
            <h2 className="mb-4 text-2xl font-bold tracking-tight" style={{ color: NAVY }}>
              Send us a message
            </h2>
            <ContactForm storeEmail={email} />
          </div>

          <aside className="space-y-4 lg:pt-12">
            {hours && (
              <div className="rounded-xl border border-border bg-white p-6">
                <h3 className="text-sm font-semibold" style={{ color: NAVY }}>
                  Business hours
                </h3>
                <p className="mt-2 text-sm text-foreground">{hours}</p>
              </div>
            )}
            {(phone || email) && (
              <div className="space-y-1.5 rounded-xl border border-border bg-white p-6 text-sm">
                <h3 className="font-semibold" style={{ color: NAVY }}>
                  Call or email
                </h3>
                {phone && (
                  <a href={tel!} className="flex items-center gap-2 text-foreground hover:text-primary">
                    <Phone className="size-4 text-muted-foreground" /> {phone}
                  </a>
                )}
                {email && (
                  <a href={`mailto:${email}`} className="flex items-center gap-2 break-all text-foreground hover:text-primary">
                    <Mail className="size-4 text-muted-foreground" /> {email}
                  </a>
                )}
              </div>
            )}
            {address && (
              <div className="overflow-hidden rounded-xl border border-border bg-white">
                <div className="p-6">
                  <h3 className="text-sm font-semibold" style={{ color: NAVY }}>
                    Address
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-sm text-foreground">{address}</p>
                </div>
                {mapEmbedUrl && (
                  <iframe
                    title={`${config.name} location`}
                    src={mapEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-56 w-full border-t border-border"
                  />
                )}
              </div>
            )}
          </aside>
        </section>

        {/* ── FAQ ───────────────────────────────────────────────────────── */}
        <section id="faq" aria-labelledby="faq-title" className="mx-auto mt-16 max-w-3xl scroll-mt-40">
          <h2 id="faq-title" className="text-center text-2xl font-bold tracking-tight" style={{ color: NAVY }}>
            Frequently asked questions
          </h2>
          <div className="mt-6 divide-y divide-border rounded-xl border border-border bg-white">
            {faqs.map((f) => (
              <details key={f.q} className="group px-5 sm:px-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-medium text-foreground hover:text-primary [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="-mt-1 pb-4 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
