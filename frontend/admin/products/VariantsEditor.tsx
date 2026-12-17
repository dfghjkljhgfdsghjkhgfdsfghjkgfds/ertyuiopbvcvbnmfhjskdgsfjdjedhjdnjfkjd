/**
 * VARIANTS EDITOR — ADS Wholesaler Admin product form
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. Options: any number of option types (Colour, Storage, RAM, Size, …), each
 *    with any number of values. A value can have a colour swatch and its own
 *    photos (shown on the product page when the value is chosen).
 * 2. Variants: actual purchasable combinations. Generate all combinations, or
 *    add only the ones you sell. Each has its own SKU, price, MRP, stock,
 *    low-stock alert, photos and an on/off switch. Duplicate, delete and
 *    bulk-edit selected rows.
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import type { UseFormReturn } from "react-hook-form";
import { Boxes, Copy, ImagePlus, Plus, Trash2, Wand2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
import type { AttributeValues, ProductValues, VariantRow } from "@/lib/admin/product-schema";
import {
  comboKey,
  combinations,
  fillCombinations,
  usableOptions,
} from "@/lib/admin/variant-combos";

type Form = UseFormReturn<ProductValues>;

const inputCls =
  "w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring";

export function VariantsEditor({ form }: { form: Form }) {
  const attributes = form.watch("attributes") ?? [];
  const variants = form.watch("variants") ?? [];
  const basePrice = Number(form.watch("price")) || 0;
  const baseCompare = form.watch("compareAtPrice") ?? null;
  const errors = form.formState.errors;

  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [newValue, setNewValue] = React.useState<Record<number, string>>({});
  const [imagesFor, setImagesFor] = React.useState<
    null | { kind: "value"; a: number; v: number } | { kind: "variant"; i: number }
  >(null);

  const setAttributes = (next: AttributeValues[]) =>
    form.setValue("attributes", next, { shouldDirty: true });
  const setVariants = (next: VariantRow[]) => {
    form.setValue("variants", next, { shouldDirty: true });
    setSelected(new Set());
  };

  // Renaming an option / value keeps existing variant rows in sync.
  function renameOption(ai: number, name: string) {
    const old = attributes[ai]!.name;
    setAttributes(attributes.map((a, i) => (i === ai ? { ...a, name } : a)));
    form.setValue(
      "variants",
      variants.map((v) => {
        const { [old]: val, ...rest } = v.attributes;
        return { ...v, attributes: val === undefined ? v.attributes : { ...rest, [name]: val } };
      }),
      { shouldDirty: true },
    );
  }

  function renameValue(ai: number, vi: number, label: string) {
    const attr = attributes[ai]!;
    const old = attr.values[vi]!.label;
    setAttributes(
      attributes.map((a, i) =>
        i === ai ? { ...a, values: a.values.map((x, j) => (j === vi ? { ...x, label } : x)) } : a,
      ),
    );
    form.setValue(
      "variants",
      variants.map((v) =>
        v.attributes[attr.name] === old
          ? { ...v, attributes: { ...v.attributes, [attr.name]: label } }
          : v,
      ),
      { shouldDirty: true },
    );
  }

  function addValue(ai: number) {
    const labels = (newValue[ai] ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (labels.length === 0) return;
    const attr = attributes[ai]!;
    const existing = new Set(attr.values.map((x) => x.label.toLowerCase()));
    const fresh = [...new Set(labels)].filter((l) => !existing.has(l.toLowerCase()));
    setAttributes(
      attributes.map((a, i) =>
        i === ai
          ? {
              ...a,
              values: [
                ...a.values,
                ...fresh.map((label) => ({ label, swatch: null, imageUrls: [] })),
              ],
            }
          : a,
      ),
    );
    setNewValue((s) => ({ ...s, [ai]: "" }));
    if (fresh.length === 0) return;

    // Create the new value for every existing combination of the other
    // options (adding 14w adds Pink 14w, White 14w, Black 14w).
    const nextAttrs = attributes.map((a, i) =>
      i === ai
        ? {
            ...a,
            values: [
              ...a.values,
              ...fresh.map((label) => ({ label, swatch: null, imageUrls: [] })),
            ],
          }
        : a,
    );
    const usable = usableOptions(nextAttrs);
    if (!usable) return;
    const freshSet = new Set(fresh);
    const name = nextAttrs[ai]!.name;
    const others = new Set(
      variants.map((v) =>
        comboKey(
          usable.filter((_, i) => i !== ai),
          v.attributes,
        ),
      ),
    );
    setVariants(
      fillCombinations(
        usable,
        variants,
        (combo) =>
          freshSet.has(combo[name]!) &&
          // Only for combinations of the other options that are actually sold
          // (or everything when there are no variants yet).
          (variants.length === 0 ||
            others.has(
              comboKey(
                usable.filter((_, i) => i !== ai),
                combo,
              ),
            ) ||
            usable.length === 1),
        basePrice,
        baseCompare,
      ),
    );
  }

  function removeValue(ai: number, vi: number) {
    const attr = attributes[ai]!;
    const label = attr.values[vi]!.label;
    setAttributes(
      attributes.map((a, i) =>
        i === ai ? { ...a, values: a.values.filter((_, j) => j !== vi) } : a,
      ),
    );
    setVariants(variants.filter((v) => v.attributes[attr.name] !== label));
  }

  function removeOption(ai: number) {
    const name = attributes[ai]!.name;
    const next = attributes.filter((_, i) => i !== ai);
    setAttributes(next);
    if (next.length === 0) return setVariants([]);
    // Dropping an option merges rows that become identical — keep the first.
    const seen = new Set<string>();
    setVariants(
      variants
        .map((v) => {
          const { [name]: _drop, ...rest } = v.attributes;
          return { ...v, attributes: rest };
        })
        .filter((v) => {
          const k = comboKey(next, v.attributes);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        }),
    );
  }

  const usable = usableOptions(attributes);
  const missingCount = usable
    ? (() => {
        const have = new Set(variants.map((v) => comboKey(usable, v.attributes)));
        return combinations(usable).filter((c) => !have.has(comboKey(usable, c))).length;
      })()
    : 0;

  function generateMissing() {
    if (!usable) return;
    setVariants(fillCombinations(usable, variants, () => true, basePrice, baseCompare));
  }

  // Manual "add one combination" row
  const [manual, setManual] = React.useState<Record<string, string>>({});
  function addManual() {
    if (attributes.some((a) => !manual[a.name])) return;
    if (variants.some((v) => comboKey(attributes, v.attributes) === comboKey(attributes, manual)))
      return;
    setVariants([
      ...variants,
      {
        attributes: { ...manual },
        sku: null,
        barcode: null,
        price: basePrice,
        compareAtPrice: baseCompare,
        stockQty: null,
        lowStockThreshold: null,
        weightKg: null,
        isActive: true,
        imageUrls: [],
      },
    ]);
    setManual({});
  }

  const update = (i: number, patch: Partial<VariantRow>) =>
    form.setValue(
      "variants",
      variants.map((v, idx) => (idx === i ? { ...v, ...patch } : v)),
      { shouldDirty: true },
    );

  // Bulk edit
  const [bulk, setBulk] = React.useState({ price: "", compareAtPrice: "", stockQty: "" });
  function applyBulk() {
    const targets = selected.size > 0 ? selected : new Set(variants.map((_, i) => i));
    const num = (s: string) => (s.trim() === "" ? undefined : Number(s));
    const price = num(bulk.price);
    const mrp = num(bulk.compareAtPrice);
    const stock = num(bulk.stockQty);
    form.setValue(
      "variants",
      variants.map((v, i) =>
        targets.has(i)
          ? {
              ...v,
              ...(price !== undefined && price > 0 ? { price } : {}),
              ...(mrp !== undefined ? { compareAtPrice: mrp || null } : {}),
              ...(stock !== undefined ? { stockQty: Math.max(0, Math.floor(stock)) } : {}),
            }
          : v,
      ),
      { shouldDirty: true },
    );
    setBulk({ price: "", compareAtPrice: "", stockQty: "" });
  }

  const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));
  const allSelected = variants.length > 0 && selected.size === variants.length;

  return (
    <div className="space-y-6">
      {attributes.length === 0 && (
        <SingleCaseSetup
          basePrice={basePrice}
          onCreate={(units, casePrice) => {
            const caseLabel = `Case of ${units}`;
            setAttributes([
              {
                name: "Pack",
                values: [
                  { label: "Single", swatch: null, imageUrls: [] },
                  { label: caseLabel, swatch: null, imageUrls: [] },
                ],
              },
            ]);
            const row = (label: string, price: number, compare: number | null): VariantRow => ({
              attributes: { Pack: label },
              sku: null,
              barcode: null,
              price,
              compareAtPrice: compare,
              stockQty: null,
              lowStockThreshold: null,
              weightKg: null,
              isActive: true,
              imageUrls: [],
            });
            setVariants([
              row("Single", basePrice, baseCompare),
              // Crossed-out price on the case = the single price × units, so buyers see the saving.
              row(caseLabel, casePrice, casePrice < basePrice * units ? Math.round(basePrice * units * 100) / 100 : null),
            ]);
          }}
        />
      )}

      <div>
        <h3 className="text-sm font-semibold text-foreground">Options</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Add as many option types as the product needs — Colour, Storage, RAM, Size, Wattage, Pack
          size… Give colour values a swatch and photos so the gallery switches when a customer picks
          them.
        </p>
      </div>

      <div className="space-y-3">
        {attributes.map((attr, ai) => (
          <div key={ai} className="rounded-xl border border-border bg-card p-3">
            <div className="flex items-center gap-2">
              <input
                value={attr.name}
                placeholder="Option name, e.g. Colour"
                onChange={(e) => renameOption(ai, e.target.value)}
                className={cn(inputCls, "max-w-56 font-semibold")}
              />
              <span className="text-xs text-muted-foreground">{attr.values.length} values</span>
              <button
                type="button"
                title="Remove option"
                onClick={async () => {
                  if (
                    await confirmAction({
                      title: `Remove the "${attr.name || "option"}" option?`,
                      description:
                        "All its values and the variants that use them will be removed when you save.",
                      confirmLabel: "Remove option",
                    })
                  )
                    removeOption(ai);
                }}
                className="ml-auto rounded-md p-1.5 hover:bg-destructive/10"
              >
                <Trash2 className="size-4 text-muted-foreground" />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {attr.values.map((val, vi) => (
                <div
                  key={vi}
                  className="flex items-center gap-1 rounded-lg border border-border bg-background py-1 pl-1 pr-1.5"
                >
                  <input
                    type="color"
                    title="Swatch colour (optional)"
                    value={val.swatch ?? "#ffffff"}
                    onChange={(e) =>
                      setAttributes(
                        attributes.map((a, i) =>
                          i === ai
                            ? {
                                ...a,
                                values: a.values.map((x, j) =>
                                  j === vi ? { ...x, swatch: e.target.value } : x,
                                ),
                              }
                            : a,
                        ),
                      )
                    }
                    className={cn(
                      "size-6 cursor-pointer rounded border-0 bg-transparent p-0",
                      !val.swatch && "opacity-40",
                    )}
                  />
                  <input
                    value={val.label}
                    onChange={(e) => renameValue(ai, vi, e.target.value)}
                    className="w-24 bg-transparent text-sm outline-none"
                  />
                  {val.swatch && (
                    <button
                      type="button"
                      title="Remove swatch"
                      onClick={() =>
                        setAttributes(
                          attributes.map((a, i) =>
                            i === ai
                              ? {
                                  ...a,
                                  values: a.values.map((x, j) =>
                                    j === vi ? { ...x, swatch: null } : x,
                                  ),
                                }
                              : a,
                          ),
                        )
                      }
                      className="text-[10px] text-muted-foreground hover:text-foreground"
                    >
                      ⊘
                    </button>
                  )}
                  <button
                    type="button"
                    title="Photos for this value"
                    onClick={() => setImagesFor({ kind: "value", a: ai, v: vi })}
                    className={cn(
                      "flex items-center gap-0.5 rounded px-1 text-[11px]",
                      val.imageUrls.length > 0
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <ImagePlus className="size-3.5" />
                    {val.imageUrls.length > 0 && val.imageUrls.length}
                  </button>
                  <button
                    type="button"
                    title="Remove value"
                    onClick={async () => {
                      if (
                        await confirmAction({
                          title: "Remove this value?",
                          itemName: val.label,
                          description: "Variants with this value will be removed when you save.",
                          confirmLabel: "Remove",
                        })
                      )
                        removeValue(ai, vi);
                    }}
                  >
                    <X className="size-3.5 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-1">
                <input
                  value={newValue[ai] ?? ""}
                  onChange={(e) => setNewValue((s) => ({ ...s, [ai]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addValue(ai);
                    }
                  }}
                  placeholder="Add values: Black, White"
                  className={cn(inputCls, "w-48")}
                />
                <button
                  type="button"
                  onClick={() => addValue(ai)}
                  className="rounded-md border border-border p-1.5 hover:bg-accent"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setAttributes([...attributes, { name: "", values: [] }])}
          className="flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Plus className="size-3.5" /> Add option type
        </button>
      </div>

      {attributes.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-auto text-sm font-semibold text-foreground">
              Variants{" "}
              <span className="font-normal text-muted-foreground">({variants.length})</span>
            </h3>
            <button
              type="button"
              onClick={generateMissing}
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent"
            >
              <Wand2 className="size-4" /> Generate all combinations
              {missingCount > 0 && (
                <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                  +{missingCount}
                </span>
              )}
            </button>
          </div>

          {/* Manual add */}
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/40 p-2">
            <span className="text-xs font-semibold text-muted-foreground">
              Add one combination:
            </span>
            {attributes.map((a) => (
              <select
                key={a.name}
                value={manual[a.name] ?? ""}
                onChange={(e) => setManual((m) => ({ ...m, [a.name]: e.target.value }))}
                className="rounded-md border border-border bg-background px-2 py-1 text-sm"
              >
                <option value="">{a.name || "Option"}…</option>
                {a.values.map((v) => (
                  <option key={v.label} value={v.label}>
                    {v.label}
                  </option>
                ))}
              </select>
            ))}
            <button
              type="button"
              onClick={addManual}
              disabled={attributes.some((a) => !manual[a.name])}
              className="rounded-md bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              Add
            </button>
          </div>

          {/* Bulk edit */}
          {variants.length > 0 && (
            <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border p-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Bulk edit {selected.size > 0 ? `${selected.size} selected` : "all"}:
              </span>
              {(["price", "compareAtPrice", "stockQty"] as const).map((k) => (
                <input
                  key={k}
                  type="number"
                  min={0}
                  value={bulk[k]}
                  onChange={(e) => setBulk((b) => ({ ...b, [k]: e.target.value }))}
                  placeholder={k === "price" ? "Price" : k === "compareAtPrice" ? "MRP" : "Stock"}
                  className={cn(inputCls, "w-24")}
                />
              ))}
              <button
                type="button"
                onClick={applyBulk}
                className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent"
              >
                Apply
              </button>
              {selected.size > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      form.setValue(
                        "variants",
                        variants.map((v, i) =>
                          selected.has(i) ? { ...v, isActive: !v.isActive } : v,
                        ),
                        { shouldDirty: true },
                      )
                    }
                    className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent"
                  >
                    Enable / disable
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (
                        await confirmAction({
                          title: `Delete ${selected.size} variant${selected.size === 1 ? "" : "s"}?`,
                          description: "They will be removed from the product when you save.",
                          confirmLabel: "Delete",
                        })
                      )
                        setVariants(variants.filter((_, i) => !selected.has(i)));
                    }}
                    className="rounded-md border border-destructive/40 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10"
                  >
                    Delete selected
                  </button>
                </>
              )}
            </div>
          )}

          {variants.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-2 py-2">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={() =>
                          setSelected(allSelected ? new Set() : new Set(variants.map((_, i) => i)))
                        }
                        className="size-4 accent-primary"
                      />
                    </th>
                    <th className="px-2 py-2 text-left font-semibold">Variant</th>
                    <th className="px-2 py-2 text-left font-semibold">SKU</th>
                    <th className="px-2 py-2 text-left font-semibold">Price *</th>
                    <th className="px-2 py-2 text-left font-semibold">MRP</th>
                    <th className="px-2 py-2 text-left font-semibold">Stock</th>
                    <th className="px-2 py-2 text-left font-semibold">Low at</th>
                    <th className="px-2 py-2 text-left font-semibold">Photos</th>
                    <th className="px-2 py-2 text-left font-semibold">On</th>
                    <th className="px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {variants.map((v, i) => {
                    const pct =
                      v.compareAtPrice && v.compareAtPrice > v.price
                        ? Math.round(((v.compareAtPrice - v.price) / v.compareAtPrice) * 100)
                        : 0;
                    return (
                      <tr
                        key={comboKey(attributes, v.attributes) + i}
                        className={cn(!v.isActive && "bg-muted/40 opacity-60")}
                      >
                        <td className="px-2 py-1.5 text-center">
                          <input
                            type="checkbox"
                            checked={selected.has(i)}
                            onChange={() =>
                              setSelected((s) => {
                                const n = new Set(s);
                                if (n.has(i)) n.delete(i);
                                else n.add(i);
                                return n;
                              })
                            }
                            className="size-4 accent-primary"
                          />
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 font-medium">
                          <div className="flex items-center gap-1">
                            {attributes.map((a) => (
                              <select
                                key={a.name}
                                title={a.name}
                                value={v.attributes[a.name] ?? ""}
                                onChange={(e) =>
                                  update(i, {
                                    attributes: { ...v.attributes, [a.name]: e.target.value },
                                  })
                                }
                                className="rounded border border-transparent bg-transparent px-0.5 py-0.5 text-sm font-medium hover:border-border"
                              >
                                {!v.attributes[a.name] && <option value="">{a.name}…</option>}
                                {a.values.map((x) => (
                                  <option key={x.label} value={x.label}>
                                    {x.label}
                                  </option>
                                ))}
                              </select>
                            ))}
                            {pct > 0 && <span className="text-xs text-success">−{pct}%</span>}
                          </div>
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={v.sku ?? ""}
                            onChange={(e) => update(i, { sku: e.target.value || null })}
                            className={cn(inputCls, "min-w-28")}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={Number.isFinite(v.price) ? v.price : ""}
                            onChange={(e) => update(i, { price: Number(e.target.value) })}
                            className={cn(
                              inputCls,
                              "min-w-24",
                              !(v.price > 0) && "border-destructive",
                            )}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={v.compareAtPrice ?? ""}
                            onChange={(e) =>
                              update(i, { compareAtPrice: numOrNull(e.target.value) })
                            }
                            className={cn(inputCls, "min-w-24")}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            placeholder="∞"
                            value={v.stockQty ?? ""}
                            onChange={(e) => update(i, { stockQty: numOrNull(e.target.value) })}
                            className={cn(
                              inputCls,
                              "min-w-20",
                              v.stockQty === 0 && "border-destructive",
                            )}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            placeholder="—"
                            value={v.lowStockThreshold ?? ""}
                            onChange={(e) =>
                              update(i, { lowStockThreshold: numOrNull(e.target.value) })
                            }
                            className={cn(inputCls, "min-w-16")}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <button
                            type="button"
                            onClick={() => setImagesFor({ kind: "variant", i })}
                            className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-accent"
                          >
                            {v.imageUrls[0] ? (
                              <img
                                src={imgUrl(v.imageUrls[0], 80)}
                                alt=""
                                className="size-6 rounded object-contain"
                              />
                            ) : (
                              <ImagePlus className="size-3.5" />
                            )}
                            {v.imageUrls.length || ""}
                          </button>
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="checkbox"
                            title={v.isActive ? "Sellable" : "Disabled — hidden from customers"}
                            checked={v.isActive}
                            onChange={(e) => update(i, { isActive: e.target.checked })}
                            className="size-4 accent-primary"
                          />
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5">
                          <button
                            type="button"
                            title="Duplicate (then change its options)"
                            onClick={() => {
                              const copy = { ...v, sku: null, imageUrls: [...v.imageUrls] };
                              form.setValue(
                                "variants",
                                [...variants.slice(0, i + 1), copy, ...variants.slice(i + 1)],
                                {
                                  shouldDirty: true,
                                },
                              );
                            }}
                            className="rounded-md p-1 hover:bg-accent"
                          >
                            <Copy className="size-3.5 text-muted-foreground" />
                          </button>
                          <button
                            type="button"
                            title="Delete"
                            onClick={async () => {
                              if (
                                await confirmAction({
                                  title: "Delete this variant?",
                                  itemName: Object.values(v.attributes).join(" / ") || null,
                                  description: "It will be removed from the product when you save.",
                                  confirmLabel: "Delete",
                                })
                              )
                                setVariants(variants.filter((_, idx) => idx !== i));
                            }}
                            className="rounded-md p-1 hover:bg-destructive/10"
                          >
                            <Trash2 className="size-3.5 text-muted-foreground" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {missingCount > 0 && variants.length > 0 && (
            <p className="rounded-lg bg-warning/10 px-3 py-2 text-xs text-foreground">
              {missingCount} combination{missingCount === 1 ? " is" : "s are"} not created yet, so
              customers will see {missingCount === 1 ? "it" : "them"} as unavailable. Click{" "}
              <button
                type="button"
                onClick={generateMissing}
                className="font-semibold text-primary underline"
              >
                Generate all combinations
              </button>{" "}
              to add {missingCount === 1 ? "it" : "them"}, or add one at a time above.
            </p>
          )}
          {variants.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Customers must pick every option before adding to cart. Blank stock = unlimited.
              Disabled variants stay in order history but can't be bought. Only the combinations
              listed here are sold — missing combinations show as unavailable.
            </p>
          )}
          {errors.variants && (
            <p className="text-sm text-destructive">
              {(errors.variants as { message?: string }).message}
            </p>
          )}
          {errors.attributes && (
            <p className="text-sm text-destructive">
              {(errors.attributes as { message?: string }).message}
            </p>
          )}
        </div>
      )}

      {imagesFor && (
        <ImagesDialog
          title={
            imagesFor.kind === "value"
              ? `Photos for ${attributes[imagesFor.a]?.name}: ${attributes[imagesFor.a]?.values[imagesFor.v]?.label}`
              : `Photos for ${attributes.map((a) => variants[imagesFor.i]?.attributes[a.name]).join(" / ")}`
          }
          urls={
            imagesFor.kind === "value"
              ? (attributes[imagesFor.a]?.values[imagesFor.v]?.imageUrls ?? [])
              : (variants[imagesFor.i]?.imageUrls ?? [])
          }
          onChange={(urls) => {
            if (imagesFor.kind === "value") {
              const { a, v } = imagesFor;
              setAttributes(
                attributes.map((x, i) =>
                  i === a
                    ? {
                        ...x,
                        values: x.values.map((y, j) => (j === v ? { ...y, imageUrls: urls } : y)),
                      }
                    : x,
                ),
              );
            } else {
              update(imagesFor.i, { imageUrls: urls });
            }
          }}
          onClose={() => setImagesFor(null)}
        />
      )}
    </div>
  );
}

function ImagesDialog({
  title,
  urls,
  onChange,
  onClose,
}: {
  title: string;
  urls: string[];
  onChange: (urls: string[]) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl rounded-xl bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-md p-1 hover:bg-accent">
            <X className="size-4" />
          </button>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">
          The first photo is shown first. Without photos here, the product's own photos are used.
        </p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {urls.map((url, i) => (
            <div key={url + i} className="group relative">
              <img
                src={imgUrl(url, 120)}
                alt=""
                className="h-28 w-full rounded-lg border border-border bg-muted/30 object-contain"
              />
              <button
                type="button"
                onClick={async () => {
                  if (
                    await confirmAction({
                      title: "Remove this image?",
                      confirmLabel: "Remove image",
                      description: "It will be removed from this variant when you save.",
                    })
                  )
                    onChange(urls.filter((_, j) => j !== i));
                }}
                className="absolute right-1.5 top-1.5 rounded-full bg-destructive p-1 text-destructive-foreground opacity-0 group-hover:opacity-100"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
          <MediaPicker
            value={null}
            label="Add photo"
            onChange={(url) => url && onChange([...urls, url])}
          />
        </div>
        <div className="mt-4 text-right">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

/** One-click "sell as Single and Case" — creates a Pack option with two variants. */
function SingleCaseSetup({
  basePrice,
  onCreate,
}: {
  basePrice: number;
  onCreate: (units: number, casePrice: number) => void;
}) {
  const [units, setUnits] = React.useState("24");
  const [casePrice, setCasePrice] = React.useState("");
  const n = Math.floor(Number(units));
  const suggested = basePrice > 0 && n > 1 ? Math.round(basePrice * n * 0.95 * 100) / 100 : 0;
  const price = casePrice.trim() === "" ? suggested : Number(casePrice);
  const ok = n > 1 && n <= 1000 && price > 0 && basePrice > 0;

  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
      <div className="flex items-center gap-2">
        <Boxes className="size-5 text-primary" />
        <h3 className="text-sm font-bold text-foreground">Sell as Single and Case</h3>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Buyers choose <b>Single</b> or <b>Case</b> on the product page and can switch it in the cart.
        Single uses the selling price on the Pricing tab
        {basePrice > 0 ? ` ($${basePrice.toFixed(2)})` : " (set it first)"}.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-xs font-semibold">
          Units in a case
          <input
            type="number"
            min={2}
            value={units}
            onChange={(e) => setUnits(e.target.value)}
            className={cn(inputCls, "mt-1 w-28")}
          />
        </label>
        <label className="text-xs font-semibold">
          Case price ($)
          <input
            type="number"
            min={0}
            step="0.01"
            value={casePrice}
            placeholder={suggested ? suggested.toFixed(2) : "0.00"}
            onChange={(e) => setCasePrice(e.target.value)}
            className={cn(inputCls, "mt-1 w-32")}
          />
        </label>
        <button
          type="button"
          disabled={!ok}
          onClick={() => onCreate(n, Math.round(price * 100) / 100)}
          className="h-9 rounded-lg bg-primary px-4 text-sm font-bold text-white disabled:opacity-50"
        >
          Create Single + Case
        </button>
      </div>
      {ok && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          ${(price / n).toFixed(2)} per unit in a case
          {price < basePrice * n ? ` — buyers save $${(basePrice * n - price).toFixed(2)} vs. ${n} singles` : ""}.
          Leave case price empty to use 5% off.
        </p>
      )}
    </div>
  );
}
