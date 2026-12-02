/**
 * PRODUCT JSON IMPORT / EXPORT DIALOG — Battery Mandu Admin (Products page)
 * ─────────────────────────────────────────────────────────────────────────────
 * Import tab
 *   • Paste JSON or choose a .json file — or a .zip with products.json and
 *     images/<product-id>/1.jpg, 2.jpg … (images upload automatically)
 *   • Mode: create or update / only create / only update
 *   • Publish: use each product's isPublished / all draft / all published
 *   • "Check only" runs every validation without saving anything
 *   • Sends products in small batches with a progress bar; shows a per-row
 *     result (created / updated / failed + the exact reason)
 * Export tab
 *   • Downloads selected or all products in the same format (edit → re-import)
 */

import * as React from "react";
import JSZip from "jszip";
import { useMutation } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileJson,
  Info,
  Loader2,
  SearchCheck,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { uploadMedia } from "@/lib/admin/media-fn";
import { exportProductsJson, importProductsJson } from "@/lib/admin/product-json-fn";

type Row = Awaited<ReturnType<typeof importProductsJson>>[number];
type Mode = "upsert" | "create" | "update";
type Publish = "json" | "draft" | "publish";

const BATCH_ITEMS = 15;
const BATCH_BYTES = 2_500_000; // keep each request well under Vercel's 4.5 MB

export const PRODUCT_JSON_TEMPLATE = JSON.stringify(
  {
    mode: "upsert",
    products: [
      {
        id: "smarten-1100va-inverter",
        name: "Smarten 1100VA Pure Sine Wave Inverter",
        category: "Inverter and UPS",
        brand: "Smarten",
        sku: "SMT-1100",
        price: 14500,
        mrp: 16000,
        stock: 12,
        shortDescription: "Pure sine wave home inverter for fans, lights, TV and Wi-Fi.",
        description: "<p>Silent, efficient pure sine wave inverter for Nepali homes.</p>",
        images: ["https://res.cloudinary.com/your-cloud/image/upload/inverter-front.jpg"],
        tags: ["inverter", "home ups", "pure sine wave"],
        specifications: {
          General: { Capacity: "1100VA", Output: "Pure sine wave" },
          Battery: { "Battery voltage": "12V", "Supported battery": "Tubular / Flat plate" },
        },
        warranty: {
          type: "brand",
          duration: 2,
          unit: "years",
          terms: "Replacement for manufacturing defects.",
        },
        seo: {
          title: "Smarten 1100VA Inverter Price in Nepal",
          description:
            "Buy Smarten 1100VA pure sine wave inverter online in Nepal with 2-year warranty and delivery.",
        },
        isPublished: true,
      },
      {
        name: "Volmax Tubular Battery",
        category: "Battery",
        brand: "Volmax",
        price: 19500,
        options: { Capacity: ["150Ah", "200Ah"] },
        splitVariantsBy: "Capacity",
        variants: [
          { options: { Capacity: "150Ah" }, price: 19500, stock: 8, sku: "VMX-150" },
          { options: { Capacity: "200Ah" }, price: 24500, stock: 5, sku: "VMX-200" },
        ],
        isPublished: false,
      },
    ],
  },
  null,
  2,
);

const FIELD_GUIDE: Array<[string, string]> = [
  [
    "id",
    "URL of the product (/product/<id>). Matches an existing product → it is updated. Leave out for new products (made from the name).",
  ],
  ["name *", "Product name. * = required for new products."],
  [
    "category *",
    'Category name, slug or id — e.g. "Battery". subcategory, additionalCategories also accepted.',
  ],
  [
    "price *",
    'Selling price. Text like "Rs. 1,250" is fine. mrp / compareAtPrice = crossed-out price.',
  ],
  ["brand", 'Brand name (e.g. "Smarten"), slug or id.'],
  ["sku, stock, trackInventory", "Stock fields. stock = stockQty."],
  [
    "shortDescription, description",
    "description can contain HTML (headings, lists, tables, images).",
  ],
  ["images", "List of image links; first = main photo. Or use a ZIP with images/<id>/ folders."],
  ["videos", "YouTube links."],
  [
    "specifications",
    '{ "Capacity": "150Ah" } or { "General": { "Capacity": "150Ah" } } or a list of {groupName,label,value}.',
  ],
  [
    "options + variants",
    'options: { "Capacity": ["150Ah","200Ah"] }; variants: [{ options:{Capacity:"150Ah"}, price, stock, sku }]. No variants → one per combination.',
  ],
  [
    "splitVariantsBy",
    'Option name, e.g. "Colour" — the shop shows one card per colour (Product – Black, Product – White). Clicking a card opens it with that colour selected.',
  ],
  ["tags, sections", "Tags list; sections = homepage section headings to show the product in."],
  ["isPublished, isFeatured", "true / false."],
  ["badge", '"Hot deal" or { tone: sale|new|off|hot|custom, label, color }.'],
  ["seo", "{ title, description, keywords } — or seoTitle / seoDescription / seoKeywords."],
  [
    "warranty, guarantee",
    "{ type, duration, unit: days|months|years, terms }. type: none|seller|brand|custom (guarantee: none|available|custom).",
  ],
  [
    "delivery & returns",
    "shippingChargeType, deliveryMode, returnMode, returnPolicyId, returnCustomDays, returnResolution, weightKg, packageWeightKg, allowBackorder, lowStockThreshold, expiryMode, expiryDate…",
  ],
];

function parseInput(text: string): { products: unknown[]; mode?: Mode | undefined } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    const m = e instanceof Error ? /position (\d+)/.exec(e.message) : null;
    if (m) {
      const pos = Number(m[1]);
      const line = text.slice(0, pos).split("\n").length;
      throw new Error(
        `The JSON has a syntax error near line ${line} — check commas, quotes and brackets.`,
      );
    }
    throw new Error("The JSON has a syntax error — check commas, quotes and brackets.");
  }
  if (Array.isArray(parsed)) return { products: parsed };
  if (parsed && typeof parsed === "object") {
    const o = parsed as Record<string, unknown>;
    if (Array.isArray(o["products"])) {
      const mode = o["mode"];
      return {
        products: o["products"] as unknown[],
        mode: mode === "create" || mode === "update" || mode === "upsert" ? mode : undefined,
      };
    }
    if (o["name"] || o["id"]) return { products: [o] }; // a single product object
  }
  throw new Error('Use a list [ {…}, {…} ] or { "products": [ … ] }.');
}

function batches(items: unknown[]): Array<{ start: number; items: unknown[] }> {
  const out: Array<{ start: number; items: unknown[] }> = [];
  let cur: unknown[] = [];
  let bytes = 0;
  let start = 0;
  items.forEach((item, i) => {
    const size = JSON.stringify(item ?? null).length;
    if (cur.length && (cur.length >= BATCH_ITEMS || bytes + size > BATCH_BYTES)) {
      out.push({ start, items: cur });
      cur = [];
      bytes = 0;
      start = i;
    }
    cur.push(item);
    bytes += size;
  });
  if (cur.length) out.push({ start, items: cur });
  return out;
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ProductJsonDialog({
  selectedIds,
  onClose,
  onImported,
}: {
  selectedIds: string[];
  onClose: () => void;
  onImported: () => void;
}) {
  const [tab, setTab] = React.useState<"import" | "export">("import");
  const [json, setJson] = React.useState("");
  const [zipFile, setZipFile] = React.useState<File | null>(null);
  const [mode, setMode] = React.useState<Mode>("upsert");
  const [publish, setPublish] = React.useState<Publish>("json");
  const [createMissing, setCreateMissing] = React.useState(false);
  const [progress, setProgress] = React.useState<{
    done: number;
    total: number;
    label: string;
  } | null>(null);
  const [results, setResults] = React.useState<{ rows: Row[]; dryRun: boolean } | null>(null);
  const [showGuide, setShowGuide] = React.useState(false);
  const [onlyProblems, setOnlyProblems] = React.useState(false);

  const count = React.useMemo(() => {
    if (!json.trim()) return null;
    try {
      return parseInput(json).products.length;
    } catch {
      return null;
    }
  }, [json]);

  async function attachZipImages(products: unknown[]): Promise<unknown[]> {
    if (!zipFile) return products;
    const zip = await JSZip.loadAsync(zipFile);
    const entries = Object.values(zip.files).filter(
      (e) =>
        !e.dir && /(^|\/)images\//i.test(e.name) && /\.(?:jpe?g|png|webp|avif|gif)$/i.test(e.name),
    );
    const out: unknown[] = [];
    for (let pi = 0; pi < products.length; pi++) {
      const product = products[pi] as Record<string, unknown>;
      const pid =
        typeof product?.["id"] === "string" ? (product["id"] as string).trim().toLowerCase() : "";
      const mine = pid
        ? entries
            .filter((e) =>
              e.name
                .toLowerCase()
                .replace(/^.*?images\//, "")
                .startsWith(`${pid}/`),
            )
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
        : [];
      if (!mine.length) {
        out.push(product);
        continue;
      }
      const urls: string[] = [];
      for (let k = 0; k < mine.length; k++) {
        const entry = mine[k]!;
        setProgress({
          done: pi,
          total: products.length,
          label: `Uploading photo ${k + 1}/${mine.length} for ${pid}`,
        });
        const ext = entry.name.split(".").pop()?.toLowerCase();
        const mimeType =
          ext === "png"
            ? "image/png"
            : ext === "webp"
              ? "image/webp"
              : ext === "avif"
                ? "image/avif"
                : ext === "gif"
                  ? "image/gif"
                  : "image/jpeg";
        const up = await uploadMedia({
          data: {
            filename: entry.name.split("/").pop() || `${pid}-${k + 1}.${ext || "jpg"}`,
            mimeType,
            base64: await entry.async("base64"),
            altText: typeof product["name"] === "string" ? (product["name"] as string) : pid,
          },
        });
        if (!up.success) throw new Error(`Photo upload failed for ${pid}: ${up.error}`);
        urls.push(up.file.url);
      }
      out.push({ ...product, images: urls, imageUrl: undefined, galleryImageUrls: undefined });
    }
    return out;
  }

  const run = useMutation({
    mutationFn: async (dryRun: boolean) => {
      const { products } = parseInput(json);
      if (!products.length) throw new Error("No products in the JSON.");
      const prepared = dryRun ? products : await attachZipImages(products);
      const parts = batches(prepared);
      const rows: Row[] = [];
      for (let b = 0; b < parts.length; b++) {
        const part = parts[b]!;
        setProgress({
          done: part.start,
          total: prepared.length,
          label: `${dryRun ? "Checking" : "Saving"} products ${part.start + 1}–${part.start + part.items.length} of ${prepared.length}`,
        });
        const res = await importProductsJson({
          data: {
            products: part.items,
            baseIndex: part.start,
            options: { mode, publish, createMissing, dryRun },
          },
        });
        rows.push(...res);
      }
      return { rows, dryRun };
    },
    onSuccess: (r) => {
      setProgress(null);
      setResults(r);
      const failed = r.rows.filter((x) => x.action === "failed").length;
      const ok = r.rows.length - failed;
      if (r.dryRun) {
        if (failed) toast.error(`${failed} product(s) have problems — see the list.`);
        else toast.success(`All ${ok} product(s) look good. Click Import to save.`);
      } else {
        if (ok) {
          toast.success(`${ok} product(s) saved.`);
          onImported();
        }
        if (failed) toast.error(`${failed} product(s) failed — see the list.`);
      }
    },
    onError: (e: Error) => {
      setProgress(null);
      toast.error(e.message || "Import failed.");
    },
  });

  const exportMut = useMutation({
    mutationFn: (ids: string[] | null) => exportProductsJson({ data: { ids } }),
    onSuccess: (data) => {
      const stamp = new Date().toISOString().slice(0, 10);
      download(`batterymandu-products-${stamp}.json`, JSON.stringify(data, null, 2));
      toast.success(`Exported ${data.products.length} product(s).`);
    },
    onError: (e: Error) => toast.error(e.message || "Export failed."),
  });

  async function loadFile(file?: File) {
    if (!file) return;
    setResults(null);
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".zip")) {
      try {
        const zip = await JSZip.loadAsync(file);
        const entry = Object.values(zip.files).find(
          (e) => !e.dir && /(^|\/)products\.json$/i.test(e.name),
        );
        if (!entry) throw new Error("The ZIP must contain products.json.");
        const text = await entry.async("string");
        setJson(text);
        setZipFile(file);
        const m = parseInput(text).mode;
        if (m) setMode(m);
        toast.success("ZIP loaded — photos in images/<product-id>/ will upload on import.");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not read the ZIP.");
      }
      return;
    }
    if (!lower.endsWith(".json") && !lower.endsWith(".txt")) {
      toast.error("Choose a .json or .zip file.");
      return;
    }
    setZipFile(null);
    const text = await file.text();
    setJson(text);
    try {
      const m = parseInput(text).mode;
      if (m) setMode(m);
    } catch {
      /* shown on check */
    }
  }

  const busy = run.isPending;
  const shown = results
    ? onlyProblems
      ? results.rows.filter((r) => r.action === "failed" || r.warnings.length)
      : results.rows
    : [];
  const tally = results
    ? results.rows.reduce<Record<string, number>>(
        (m, r) => ((m[r.action] = (m[r.action] ?? 0) + 1), m),
        {},
      )
    : {};

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Products JSON"
    >
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 pt-5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <FileJson className="size-5 text-primary" /> Products JSON
            </h2>
            <div className="mt-3 flex gap-1">
              {(["import", "export"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={cn(
                    "rounded-t-lg border-b-2 px-4 py-2 text-sm font-semibold capitalize",
                    tab === t
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="grid size-9 place-items-center rounded-lg hover:bg-accent"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>

        {tab === "export" ? (
          <div className="space-y-4 p-5">
            <p className="text-sm text-muted-foreground">
              Download products as JSON — with photos, specifications, variants, SEO, warranty and
              delivery settings. Edit the file (or give it to ChatGPT), then import it back:
              products with the same <code className="rounded bg-muted px-1">id</code> are updated.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={exportMut.isPending}
                onClick={() => exportMut.mutate(null)}
                className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {exportMut.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Download className="size-4" />
                )}
                Export all products
              </button>
              <button
                type="button"
                disabled={exportMut.isPending || selectedIds.length === 0}
                onClick={() => exportMut.mutate(selectedIds)}
                className="flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold hover:bg-accent disabled:opacity-50"
              >
                <Download className="size-4" />
                Export selected ({selectedIds.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => download("product-import-template.json", PRODUCT_JSON_TEMPLATE)}
              className="text-sm font-medium text-primary hover:underline"
            >
              Download an empty template with examples
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-4 overflow-y-auto p-5">
              {/* Source */}
              <div className="flex flex-wrap gap-2">
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-3 text-sm font-semibold hover:bg-accent">
                  <Upload className="size-4" /> Choose .json or .zip
                  <input
                    type="file"
                    accept="application/json,.json,.txt,application/zip,.zip"
                    className="sr-only"
                    onChange={(e) => {
                      void loadFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setJson(PRODUCT_JSON_TEMPLATE);
                    setZipFile(null);
                    setResults(null);
                  }}
                  className="rounded-xl border border-border px-4 py-3 text-sm font-semibold hover:bg-accent"
                >
                  Load example
                </button>
              </div>
              {zipFile && (
                <p className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                  <span>
                    ZIP: <strong className="text-foreground">{zipFile.name}</strong> — photos are
                    matched by product <code>id</code>.
                  </span>
                  <button
                    type="button"
                    className="font-semibold text-primary"
                    onClick={() => setZipFile(null)}
                  >
                    Remove
                  </button>
                </p>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="product-json" className="text-sm font-semibold">
                    JSON
                  </label>
                  <span className="text-xs text-muted-foreground">
                    {count !== null
                      ? `${count} product${count === 1 ? "" : "s"} found`
                      : json.trim()
                        ? "Not valid JSON yet"
                        : "Paste a list of products"}
                  </span>
                </div>
                <textarea
                  id="product-json"
                  value={json}
                  onChange={(e) => {
                    setJson(e.target.value);
                    setResults(null);
                  }}
                  spellCheck={false}
                  placeholder={
                    '[\n  { "name": "12W LED Bulb", "category": "Wall Light", "price": 299, "brand": "Smarten" },\n  { "name": "…" }\n]'
                  }
                  className="min-h-[240px] w-full resize-y rounded-xl border border-border bg-background p-3 font-mono text-xs leading-5 outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              {/* Settings */}
              <div className="grid gap-3 sm:grid-cols-2">
                <Choice
                  label="What to do"
                  value={mode}
                  onChange={(v) => {
                    setMode(v as Mode);
                    setResults(null);
                  }}
                  options={[
                    [
                      "upsert",
                      "Create new + update existing",
                      "Matches by id (or SKU when there's no id)",
                    ],
                    ["create", "Only create new products", "Existing ids are reported as errors"],
                    [
                      "update",
                      "Only update existing products",
                      "Only the fields in the JSON change",
                    ],
                  ]}
                />
                <Choice
                  label="Publish status"
                  value={publish}
                  onChange={(v) => {
                    setPublish(v as Publish);
                    setResults(null);
                  }}
                  options={[
                    ["json", "Use isPublished from the JSON", "New products without it are drafts"],
                    ["draft", "Save all as draft", "Hidden from customers"],
                    ["publish", "Publish all", "Visible on the store right away"],
                  ]}
                />
              </div>
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={createMissing}
                  onChange={(e) => {
                    setCreateMissing(e.target.checked);
                    setResults(null);
                  }}
                  className="mt-0.5 size-4 accent-[var(--color-primary)]"
                />
                <span>
                  <span className="font-medium">
                    Create missing brands, categories and subcategories
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Off = a name that doesn't exist is reported as an error (safer — catches typos).
                  </span>
                </span>
              </label>

              {/* Guide */}
              <div className="rounded-xl border border-border">
                <button
                  type="button"
                  onClick={() => setShowGuide((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-sm font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <Info className="size-4 text-primary" /> All fields you can use
                  </span>
                  <ChevronDown
                    className={cn("size-4 transition-transform", showGuide && "rotate-180")}
                  />
                </button>
                {showGuide && (
                  <dl className="grid gap-x-4 gap-y-2 border-t border-border px-4 py-3 text-xs sm:grid-cols-[180px_1fr]">
                    {FIELD_GUIDE.map(([k, v]) => (
                      <React.Fragment key={k}>
                        <dt className="font-mono font-semibold text-foreground">{k}</dt>
                        <dd className="text-muted-foreground">{v}</dd>
                      </React.Fragment>
                    ))}
                  </dl>
                )}
              </div>

              {/* Progress */}
              {progress && (
                <div>
                  <div className="mb-1 flex justify-between text-xs font-medium text-primary">
                    <span>{progress.label}</span>
                    <span>{Math.round((progress.done / Math.max(progress.total, 1)) * 100)}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Results */}
              {results && (
                <div className="rounded-xl border border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                    <p className="text-sm font-semibold">
                      {results.dryRun ? "Check result: " : "Import result: "}
                      {Object.entries(tally).map(([k, n]) => (
                        <span
                          key={k}
                          className={cn(
                            "ml-2 rounded-full px-2 py-0.5 text-xs",
                            k === "failed"
                              ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                              : k === "skipped"
                                ? "bg-muted text-muted-foreground"
                                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
                          )}
                        >
                          {n} {k.replace("would-", "will be ")}
                        </span>
                      ))}
                    </p>
                    <label className="flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={onlyProblems}
                        onChange={(e) => setOnlyProblems(e.target.checked)}
                      />{" "}
                      Only problems
                    </label>
                  </div>
                  <ul className="max-h-64 divide-y divide-border overflow-y-auto text-sm">
                    {shown.map((r) => (
                      <li key={r.index} className="flex gap-2 px-4 py-2">
                        {r.action === "failed" ? (
                          <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
                        ) : (
                          <CheckCircle2
                            className={cn(
                              "mt-0.5 size-4 shrink-0",
                              r.action === "skipped" ? "text-muted-foreground" : "text-emerald-600",
                            )}
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            <span className="text-muted-foreground">#{r.index + 1}</span> {r.name}
                            {r.id && (
                              <span className="ml-1 font-mono text-xs text-muted-foreground">
                                ({r.id})
                              </span>
                            )}
                            <span className="ml-2 text-xs text-muted-foreground">
                              {r.action.replace("would-", "will ")}
                            </span>
                          </p>
                          {r.errors.map((e, i) => (
                            <p key={i} className="text-xs text-red-600">
                              {e}
                            </p>
                          ))}
                          {r.warnings.map((w, i) => (
                            <p key={`w${i}`} className="text-xs text-amber-600">
                              {w}
                            </p>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border p-4">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => run.mutate(true)}
                disabled={busy || !json.trim()}
                className="flex items-center gap-2 rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5 disabled:opacity-50"
              >
                {busy && run.variables === true ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <SearchCheck className="size-4" />
                )}
                Check only
              </button>
              <button
                type="button"
                onClick={() => run.mutate(false)}
                disabled={busy || !json.trim()}
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {busy && run.variables === false ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Upload className="size-4" />
                )}
                Import{count ? ` ${count}` : ""}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Choice({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<[string, string, string]>;
}) {
  return (
    <fieldset className="rounded-xl border border-border p-3">
      <legend className="px-1 text-xs font-semibold text-muted-foreground">{label}</legend>
      <div className="space-y-1.5">
        {options.map(([v, l, hint]) => (
          <label
            key={v}
            className={cn(
              "flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm",
              value === v && "bg-primary/5",
            )}
          >
            <input
              type="radio"
              checked={value === v}
              onChange={() => onChange(v)}
              className="mt-1 accent-[var(--color-primary)]"
            />
            <span>
              <span className="font-medium">{l}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
