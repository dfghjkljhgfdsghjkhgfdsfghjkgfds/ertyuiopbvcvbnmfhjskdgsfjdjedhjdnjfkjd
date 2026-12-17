/**
 * PRINTABLE INVOICE / PACKING SLIP — /admin/print/:id?type=invoice|slip
 * Standalone page (no admin sidebar) so it prints cleanly on Letter / A4.
 * Packing slip: items and quantities only, no prices — for the warehouse and driver.
 */

import * as React from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Printer } from "lucide-react";
import { formatPrice, storeConfig } from "@/config/store";
import { getAdminSessionFn } from "@/lib/admin/session";
import { getPrintableOrder } from "@/lib/admin/order-print-fn";
import { toPublicAdminPath } from "@/lib/admin-path";
import { splitOrderDiscounts } from "@/lib/order-totals";

export const Route = createFileRoute("/admin_/print/$id")({
  validateSearch: z.object({ type: z.enum(["invoice", "slip"]).default("invoice") }),
  beforeLoad: async ({ location }) => {
    const { admin } = await getAdminSessionFn();
    if (!admin) {
      throw redirect({ href: toPublicAdminPath(`/admin/login?redirect=${encodeURIComponent(location.href)}`) });
    }
  },
  head: ({ params }) => ({
    meta: [{ title: `Order ${params.id} — print` }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: PrintPage,
});

const PAYMENT: Record<string, string> = {
  cash_on_delivery: "Pay on delivery",
  bank_transfer: "Bank transfer",
  online_payment: "Online payment",
};

function PrintPage() {
  const { id } = Route.useParams();
  const { type } = Route.useSearch();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin", "print-order", id],
    queryFn: () => getPrintableOrder({ data: { id } }),
  });

  if (isLoading) return <p className="p-8 text-sm text-slate-500">Loading…</p>;
  if (isError || !data) return <p className="p-8 text-sm text-red-600">Could not load order {id}.</p>;

  const { order, packs, buyer, store } = data;
  const money = (n: number) => formatPrice(n, storeConfig);
  const a = order.shippingAddress;
  const slip = type === "slip";
  const placed = new Date(order.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const pickup = /pick ?up/i.test(`${order.delivery.label ?? ""} ${a.address}`);
  const totalUnits = order.items.reduce((s, i) => s + i.quantity, 0);

  // WhatsApp: open a chat with the customer, summary pre-typed (a link can't attach the PDF).
  const lines = order.items.map((i) => {
    const pack = i.variantLabel || packs[i.productId];
    return slip
      ? `• ${i.quantity} × ${i.productName}${pack ? ` (${pack})` : ""}`
      : `• ${i.quantity} × ${i.productName}${pack ? ` (${pack})` : ""} — ${money(i.lineTotal)}`;
  });
  const shareText = [
    `*${store.name} — ${slip ? "Packing slip" : "Invoice"}*`,
    `Order #${order.id} · ${placed}`,
    `Hi ${a.fullName.split(" ")[0]},`,
    "",
    ...lines,
    "",
    ...(slip
      ? [`${order.items.length} lines · ${totalUnits} units`, pickup ? "Ready for pickup at the store — we'll call you." : "On its way to you soon."]
      : [
          `Subtotal: ${money(order.subtotal)}`,
          `Delivery: ${order.shippingCost > 0 ? money(order.shippingCost) : "Free"}`,
          ...(order.taxAmount > 0 ? [`${store.taxLabel}: ${money(order.taxAmount)}`] : []),
          `*Total: ${money(order.orderTotal)}*`,
          `Payment: ${PAYMENT[order.paymentMethodId] ?? order.paymentMethodId}`,
        ]),
    "",
    `Thank you — ${store.name}`,
  ].join("\n");
  const digits = (a.phone || "").replace(/\D/g, "");
  // US numbers: 10 digits → add country code 1. Numbers typed with a country code are kept.
  const waNumber = digits.length === 10 ? `1${digits}` : digits;
  const whatsappHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(shareText)}`;

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
      <style>{`@page { size: auto; margin: 14mm; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`}</style>

      {/* Toolbar (not printed) */}
      <div className="mx-auto mb-4 flex max-w-[800px] flex-wrap items-center gap-2 px-4 print:hidden">
        <a
          href={`?type=invoice`}
          className={`rounded-lg px-3 py-2 text-sm font-semibold ${!slip ? "bg-slate-900 text-white" : "bg-white text-slate-700"}`}
        >
          Invoice
        </a>
        <a
          href={`?type=slip`}
          className={`rounded-lg px-3 py-2 text-sm font-semibold ${slip ? "bg-slate-900 text-white" : "bg-white text-slate-700"}`}
        >
          Packing slip
        </a>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1ebe5a]"
        >
          <WhatsAppIcon className="size-4" /> Share on WhatsApp
        </a>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#e8641f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#d4561a]"
        >
          <Printer className="size-4" /> Print / Save as PDF
        </button>
      </div>

      <article className="mx-auto max-w-[800px] bg-white p-8 text-[13px] leading-relaxed text-slate-800 shadow-sm print:max-w-none print:p-0 print:shadow-none">
        {/* Header */}
        <header className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-4">
          <div>
            <img src="/images/logoo.png" alt={store.name} className="mb-2 h-12 w-auto" />
            <p className="font-bold text-slate-900">{store.name}</p>
            {store.address && <p className="whitespace-pre-line">{store.address}</p>}
            {store.phone && <p>{store.phone}</p>}
            {store.email && <p>{store.email}</p>}
            {!slip && store.taxRegistration && <p>Sales tax permit: {store.taxRegistration}</p>}
          </div>
          <div className="text-right">
            <h1 className="text-2xl font-extrabold uppercase tracking-wide text-slate-900">
              {slip ? "Packing slip" : "Invoice"}
            </h1>
            <p className="mt-1">
              <span className="text-slate-500">{slip ? "Order" : "Invoice"} #</span>{" "}
              <b>{order.id}</b>
            </p>
            <p>
              <span className="text-slate-500">Date</span> {placed}
            </p>
            {!slip && (
              <p>
                <span className="text-slate-500">Payment</span> {PAYMENT[order.paymentMethodId] ?? order.paymentMethodId}
              </p>
            )}
            <p className="mt-1 inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold uppercase text-slate-700">
              {order.status.replace(/_/g, " ")}
            </p>
          </div>
        </header>

        {/* Parties */}
        <section className="mt-5 grid grid-cols-2 gap-6">
          <div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Bill to</p>
            {buyer?.businessName && <p className="font-semibold text-slate-900">{buyer.businessName}</p>}
            <p className={buyer?.businessName ? "" : "font-semibold text-slate-900"}>{a.fullName}</p>
            <p>{a.email}</p>
            <p>{a.phone}</p>
            {!slip && buyer?.taxId && <p>Resale / tax ID: {buyer.taxId}</p>}
            {!slip && buyer?.taxExempt && <p className="font-semibold text-green-700">Tax exempt</p>}
          </div>
          <div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {pickup ? "Pickup" : "Ship to"}
            </p>
            {pickup ? (
              <p>Customer picks up at the store</p>
            ) : (
              <>
                <p className="font-semibold text-slate-900">{a.fullName}</p>
                <p>
                  {a.address}
                  {a.apartment ? `, ${a.apartment}` : ""}
                </p>
                <p>{[a.city, a.state, a.postalCode].filter(Boolean).join(", ")}</p>
                {a.landmark && <p>Note: {a.landmark}</p>}
              </>
            )}
            {order.delivery.label && <p className="mt-1 text-slate-500">{order.delivery.label}</p>}
          </div>
        </section>

        {/* Items */}
        <table className="mt-6 w-full border-collapse">
          <thead>
            <tr className="border-b border-slate-300 text-left text-[11px] uppercase tracking-wider text-slate-500">
              {slip && <th className="w-10 py-2">✓</th>}
              <th className="py-2">Item</th>
              <th className="py-2">SKU</th>
              <th className="py-2 text-right">Qty</th>
              {!slip && <th className="py-2 text-right">Unit price</th>}
              {!slip && <th className="py-2 text-right">Amount</th>}
            </tr>
          </thead>
          <tbody>
            {order.items.map((i, n) => (
              <tr key={`${i.productId}-${i.variantId ?? n}`} className="border-b border-slate-200 align-top">
                {slip && (
                  <td className="py-2.5">
                    <span className="inline-block size-4 rounded-sm border border-slate-400" />
                  </td>
                )}
                <td className="py-2.5 pr-3">
                  <p className="font-semibold text-slate-900">{i.productName}</p>
                  {(i.variantLabel || packs[i.productId]) && (
                    <p className="text-slate-500">{i.variantLabel || packs[i.productId]}</p>
                  )}
                </td>
                <td className="py-2.5 pr-3 text-slate-600">{i.sku ?? "—"}</td>
                <td className="py-2.5 text-right text-base font-bold text-slate-900">{i.quantity}</td>
                {!slip && <td className="py-2.5 text-right">{money(i.unitPrice)}</td>}
                {!slip && <td className="py-2.5 text-right font-semibold">{money(i.lineTotal)}</td>}
              </tr>
            ))}
          </tbody>
        </table>

        {slip ? (
          <section className="mt-6 flex items-end justify-between gap-6">
            <p>
              <b>{order.items.length}</b> lines · <b>{totalUnits}</b> units in total
            </p>
            <div className="grid w-72 gap-6 text-slate-500">
              <p className="border-t border-slate-400 pt-1 text-xs">Packed by</p>
              <p className="border-t border-slate-400 pt-1 text-xs">Received by (name & signature)</p>
            </div>
          </section>
        ) : (
          <section className="mt-4 flex justify-end">
            <dl className="w-72 space-y-1">
              <Row label="Subtotal" value={money(order.subtotal)} />
              {splitOrderDiscounts(order).promoDiscount > 0 && (
                <Row label="Promo code" value={`-${money(splitOrderDiscounts(order).promoDiscount)}`} />
              )}
              {order.shippingCost > 0 ? (
                <Row label="Delivery" value={money(order.shippingCost)} />
              ) : (
                <Row label="Delivery" value="Free" />
              )}
              <Row
                label={buyer?.taxExempt ? `${store.taxLabel} (exempt)` : store.taxLabel}
                value={money(order.taxAmount)}
              />
              <div className="mt-2 flex justify-between border-t-2 border-slate-900 pt-2 text-base font-extrabold text-slate-900">
                <dt>Total</dt>
                <dd>{money(order.orderTotal)}</dd>
              </div>
              {order.discountTotal > 0 && (
                <p className="pt-1 text-right text-xs text-green-700">You saved {money(order.discountTotal)} on this order</p>
              )}
            </dl>
          </section>
        )}

        {order.notes && (
          <section className="mt-6 rounded border border-slate-200 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Order notes</p>
            <p className="whitespace-pre-line">{order.notes}</p>
          </section>
        )}

        <footer className="mt-10 border-t border-slate-200 pt-3 text-center text-xs text-slate-500">
          {slip
            ? "Please check every item on delivery and report missing or damaged goods within 24 hours."
            : `Thank you for your business — ${store.name}`}
        </footer>
      </article>
    </div>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.5h-.01a9.45 9.45 0 0 1-4.82-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.22 4.25-9.47 9.48-9.47 2.53 0 4.9.99 6.7 2.78a9.41 9.41 0 0 1 2.77 6.7c0 5.22-4.25 9.47-9.47 9.47m8.06-17.53A11.33 11.33 0 0 0 12.05.63C5.77.63.66 5.74.66 12.02c0 2.01.52 3.97 1.52 5.7L.56 23.63l6.04-1.58a11.37 11.37 0 0 0 5.44 1.39h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.19-5.9-3.33-8.05" />
    </svg>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-slate-500">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
