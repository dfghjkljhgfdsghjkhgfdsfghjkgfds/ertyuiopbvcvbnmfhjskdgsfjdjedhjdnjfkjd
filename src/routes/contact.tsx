import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import * as React from "react";
import { ArrowRight, Briefcase, Check, ChevronDown, Clock, Mail, MapPin, Phone, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { loadBootstrap } from "@/lib/bootstrap-query";
import { absoluteUrl, breadcrumbJsonLd, jsonLdScript } from "@/lib/seo";
import { useStoreConfig } from "@/providers/StoreProvider";
import { useAuth } from "@/providers/AuthProvider";
import { submitContactInquiry } from "@/lib/contact-fn";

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
function ContactForm() {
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
  const [state, setState] = React.useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = React.useState<string | null>(null);
  const honeypot = React.useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    try {
      // Saved for staff in Admin → Contact Forms (guests and customers).
      const res = await submitContactInquiry({
        data: {
          name: form.name,
          email: form.email,
          phone: form.phone || undefined,
          business: form.business || undefined,
          subject: form.subject,
          message: form.message,
          website: honeypot.current?.value || undefined,
        },
      });
      if (!res.ok) {
        setError(res.error);
        setState("error");
        return;
      }
      setState("sent");
      setForm((f) => ({ ...f, message: "" }));
    } catch {
      setState("error");
    }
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
          Thanks! Our team will reply to your email soon.
        </p>
        <button type="button" onClick={() => setState("idle")} className="text-sm font-semibold text-primary hover:underline">
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-white p-6 md:p-8">
      {/* Hidden from people; bots fill it and their message is dropped */}
      <input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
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

      {state === "error" && (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error ?? "Your message couldn\u2019t be sent. Please try again or call us."}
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
      <h1 className="sr-only">Contact us</h1>

      <div className="mx-auto max-w-7xl px-4 md:px-6">
        {/* ── Form + details ────────────────────────────────────────────── */}
        <section id="message" className="mt-6 grid md:mt-8 scroll-mt-40 items-start gap-8 lg:grid-cols-[5fr_6fr] lg:gap-12">
          <div>
            <h2 className="mb-1 text-2xl font-bold tracking-tight" style={{ color: NAVY }}>
              Send us a message
            </h2>
            <p className="mb-5 text-sm text-muted-foreground">Fill in the form and our team will get back to you.</p>
            <ContactForm />
          </div>

          <aside>
            <h2 className="mb-1 text-2xl font-bold tracking-tight" style={{ color: NAVY }}>
              Visit &amp; hours
            </h2>
            <p className="mb-5 text-sm text-muted-foreground">Serving businesses across Texas.</p>
            <div className="grid gap-4 sm:grid-cols-2">
            <div className="h-full overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
              <ul className="divide-y divide-border text-sm">
                {hours && (
                  <li className="flex gap-3 p-5">
                    <Clock className="mt-0.5 size-5 shrink-0 text-primary" />
                    <div>
                      <p className="font-semibold" style={{ color: NAVY }}>Business hours</p>
                      <p className="mt-0.5 text-foreground">{hours}</p>
                    </div>
                  </li>
                )}
                {address && (
                  <li className="flex gap-3 p-5">
                    <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
                    <div>
                      <p className="font-semibold" style={{ color: NAVY }}>Address</p>
                      <p className="mt-0.5 whitespace-pre-line text-foreground">{address}</p>
                    </div>
                  </li>
                )}
                {phone && (
                  <li className="flex gap-3 p-5">
                    <Phone className="mt-0.5 size-5 shrink-0 text-primary" />
                    <div>
                      <p className="font-semibold" style={{ color: NAVY }}>Phone</p>
                      <a href={tel!} className="mt-0.5 block text-foreground hover:text-primary">{phone}</a>
                    </div>
                  </li>
                )}
                {email && (
                  <li className="flex gap-3 p-5">
                    <Mail className="mt-0.5 size-5 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="font-semibold" style={{ color: NAVY }}>Email</p>
                      <a href={`mailto:${email}`} className="mt-0.5 block break-all text-foreground hover:text-primary">{email}</a>
                    </div>
                  </li>
                )}
                {!hours && !address && !phone && !email && (
                  <li className="flex gap-3 p-5">
                    <Briefcase className="mt-0.5 size-5 shrink-0 text-primary" />
                    <p className="text-foreground">
                      Start a chat or send us a message and we&apos;ll get back to you.
                    </p>
                  </li>
                )}
              </ul>
              {address && mapEmbedUrl && (
                <iframe
                  title={`${config.name} location`}
                  src={mapEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-56 w-full border-t border-border"
                />
              )}
            </div>
            <div className="flex h-full gap-3 rounded-2xl border border-primary/15 bg-[#fff3e8] p-5 text-sm shadow-sm">
              <UserPlus className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="font-semibold" style={{ color: NAVY }}>New business?</p>
                <p className="mt-1 text-muted-foreground">Open a free account to see wholesale prices.</p>
                <Link to="/auth" search={{ tab: "register" }} className="mt-3 inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                  Create account <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
            </div>
            <img
              src="/images/contact.png"
              alt="ADS Wholesaler team helping a business customer order wholesale products in bulk"
              loading="lazy"
              className="mt-6 w-full object-contain lg:mt-8"
            />
          </aside>
        </section>

        {/* ── FAQ ───────────────────────────────────────────────────────── */}
        <section id="faq" aria-labelledby="faq-title" className="mt-16 scroll-mt-40">
          <h2 id="faq-title" className="text-2xl font-bold tracking-tight" style={{ color: NAVY }}>
            Frequently asked questions
          </h2>
          <div className="mt-5 grid items-start gap-x-6 gap-y-3 md:grid-cols-2">
            {faqs.map((f) => (
              <details key={f.q} className="group rounded-xl border border-border bg-white px-5">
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
