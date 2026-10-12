/**
 * ORDERS → EXCEL workbook builder (server only). See orders-export.ts.
 */

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  payment_pending: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

const PAYMENT_LABELS: Record<string, string> = {
  cash_on_delivery: "Cash on Delivery",
  bank_transfer: "Bank Transfer",
  online_payment: "Online Payment",
};

const MONEY = '"Rs." #,##0.00';
const DATE = "dd-mmm-yyyy hh:mm";
const HEADER_FILL = "FF1E3A8A";
const ZEBRA_FILL = "FFF3F6FB";

/** Build the workbook (no auth check — callers must authorise). */
export async function buildOrdersXlsx(data: {
  search?: string | undefined;
  status?: string | undefined;
}) {
  const { db } = await import("@/lib/db/client");
  const { orders, orderItems } = await import("@/lib/db/schema/commerce");
  const { and, asc, desc, eq, ilike, inArray, isNull, or } = await import("drizzle-orm");

  const conds = [isNull(orders.deletedAt)];
  if (data.search) {
    const q = `%${data.search}%`;
    conds.push(
      or(
        ilike(orders.id, q),
        ilike(orders.fullName, q),
        ilike(orders.email, q),
        ilike(orders.phone, q),
      )!,
    );
  }
  if (data.status && data.status !== "all") {
    conds.push(eq(orders.status, data.status as (typeof orders.status.enumValues)[number]));
  }

  const rows = await db
    .select()
    .from(orders)
    .where(and(...conds))
    .orderBy(desc(orders.createdAt))
    .limit(10_000);
  const items = rows.length
    ? await db
        .select()
        .from(orderItems)
        .where(
          inArray(
            orderItems.orderId,
            rows.map((r) => r.id),
          ),
        )
        .orderBy(asc(orderItems.orderId))
    : [];
  const itemsByOrder = new Map<string, typeof items>();
  for (const it of items) {
    const list = itemsByOrder.get(it.orderId) ?? [];
    list.push(it);
    itemsByOrder.set(it.orderId, list);
  }

  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Battery Mandu Admin";
  wb.created = new Date();

  const toDate = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d;
  };

  // ── Sheet 1: Orders ──────────────────────────────────────────────────────
  const ws = wb.addWorksheet("Orders", {
    views: [{ state: "frozen", ySplit: 1, xSplit: 1 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.columns = [
    { header: "Order ID", key: "id", width: 22 },
    { header: "Date", key: "date", width: 18, style: { numFmt: DATE } },
    { header: "Status", key: "status", width: 17 },
    { header: "Customer", key: "name", width: 24 },
    { header: "Phone", key: "phone", width: 15 },
    { header: "Email", key: "email", width: 30 },
    { header: "Address", key: "address", width: 36 },
    { header: "City / Area", key: "city", width: 22 },
    { header: "Ward", key: "ward", width: 7 },
    { header: "Landmark", key: "landmark", width: 20 },
    { header: "Payment", key: "payment", width: 17 },
    { header: "Items", key: "count", width: 7 },
    { header: "Products", key: "products", width: 44 },
    { header: "Subtotal", key: "subtotal", width: 13, style: { numFmt: MONEY } },
    { header: "Discount", key: "discount", width: 12, style: { numFmt: MONEY } },
    { header: "Delivery", key: "shipping", width: 12, style: { numFmt: MONEY } },
    { header: "Tax", key: "tax", width: 11, style: { numFmt: MONEY } },
    { header: "Total", key: "total", width: 14, style: { numFmt: MONEY } },
    { header: "Notes", key: "notes", width: 30 },
  ];

  for (const o of rows) {
    const its = itemsByOrder.get(o.id) ?? [];
    ws.addRow({
      id: o.id,
      date: toDate(o.createdAt),
      status: STATUS_LABELS[o.status] ?? o.status,
      name: o.fullName,
      phone: o.phone,
      email: o.email,
      address: o.address,
      city: o.city,
      ward: o.ward ?? "",
      landmark: o.landmark ?? "",
      payment: PAYMENT_LABELS[o.paymentMethod] ?? o.paymentMethod,
      count: its.reduce((n, i) => n + i.quantity, 0),
      products: its
        .map(
          (i) => `${i.productName}${i.variantLabel ? ` (${i.variantLabel})` : ""} × ${i.quantity}`,
        )
        .join("\n"),
      subtotal: o.subtotal,
      discount: o.discountTotal,
      shipping: o.shippingCost,
      tax: o.taxAmount,
      total: o.orderTotal,
      notes: o.notes ?? "",
    });
  }

  const first = 2;
  const last = ws.rowCount;
  if (rows.length > 0) {
    const totals = ws.addRow({
      id: `TOTAL (${rows.length} orders)`,
      count: { formula: `SUM(L${first}:L${last})` },
      subtotal: { formula: `SUM(N${first}:N${last})` },
      discount: { formula: `SUM(O${first}:O${last})` },
      shipping: { formula: `SUM(P${first}:P${last})` },
      tax: { formula: `SUM(Q${first}:Q${last})` },
      total: { formula: `SUM(R${first}:R${last})` },
    });
    totals.font = { bold: true };
    totals.eachCell((c) => {
      c.border = { top: { style: "double", color: { argb: "FF1E3A8A" } } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EEF9" } };
    });
  }
  styleSheet(ws, last, {
    center: ["status", "ward", "count", "date"],
    wrap: ["address", "products", "notes", "landmark"],
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };

  // ── Sheet 2: Items ───────────────────────────────────────────────────────
  const wi = wb.addWorksheet("Items", { views: [{ state: "frozen", ySplit: 1 }] });
  wi.columns = [
    { header: "Order ID", key: "orderId", width: 22 },
    { header: "Date", key: "date", width: 18, style: { numFmt: DATE } },
    { header: "Status", key: "status", width: 17 },
    { header: "Customer", key: "name", width: 24 },
    { header: "Product", key: "product", width: 36 },
    { header: "Variant", key: "variant", width: 20 },
    { header: "SKU", key: "sku", width: 22 },
    { header: "Qty", key: "qty", width: 7 },
    { header: "Unit price", key: "unit", width: 13, style: { numFmt: MONEY } },
    { header: "Line total", key: "line", width: 14, style: { numFmt: MONEY } },
  ];
  for (const o of rows) {
    for (const i of itemsByOrder.get(o.id) ?? []) {
      wi.addRow({
        orderId: o.id,
        date: toDate(o.createdAt),
        status: STATUS_LABELS[o.status] ?? o.status,
        name: o.fullName,
        product: i.productName,
        variant: i.variantLabel ?? "",
        sku: i.sku ?? "",
        qty: i.quantity,
        unit: i.unitPrice,
        line: i.lineTotal,
      });
    }
  }
  const lastItem = wi.rowCount;
  if (lastItem > 1) {
    const t = wi.addRow({
      orderId: "TOTAL",
      qty: { formula: `SUM(H2:H${lastItem})` },
      line: { formula: `SUM(J2:J${lastItem})` },
    });
    t.font = { bold: true };
    t.eachCell((c) => {
      c.border = { top: { style: "double", color: { argb: "FF1E3A8A" } } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EEF9" } };
    });
  }
  styleSheet(wi, lastItem, { center: ["status", "qty", "date"], wrap: ["product"] });
  wi.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: wi.columnCount } };

  const buf = await wb.xlsx.writeBuffer();
  const stamp = new Date().toISOString().slice(0, 10);
  const statusPart = data.status && data.status !== "all" ? `-${data.status}` : "";
  return {
    filename: `battery-mandu-orders${statusPart}-${stamp}.xlsx`,
    base64: Buffer.from(buf as ArrayBuffer).toString("base64"),
    count: rows.length,
  };
}

/** Header styling, zebra rows, borders and alignment for data rows 2..lastData. */
function styleSheet(
  ws: import("exceljs").Worksheet,
  lastData: number,
  opts: { center: string[]; wrap: string[] },
) {
  const header = ws.getRow(1);
  header.height = 24;
  header.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    c.border = { bottom: { style: "thin", color: { argb: "FF0F1F4D" } } };
  });

  const thin = { style: "thin" as const, color: { argb: "FFD9DEE7" } };
  for (let r = 2; r <= lastData; r++) {
    const row = ws.getRow(r);
    row.eachCell({ includeEmpty: true }, (c, col) => {
      const key = ws.getColumn(col).key ?? "";
      const isMoney = ws.getColumn(col).numFmt === MONEY;
      c.alignment = {
        vertical: "top",
        horizontal: opts.center.includes(key) ? "center" : isMoney ? "right" : "left",
        wrapText: opts.wrap.includes(key),
      };
      c.border = { top: thin, bottom: thin, left: thin, right: thin };
      if (r % 2 === 0)
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA_FILL } };
    });
  }
}
