/**
 * HOMEPAGE SECTIONS — ADS Wholesaler Admin (/admin/homepage-sections)
 * Product rows on the homepage (Deals of the Day, Best Sellers, New Arrivals,
 * Top Rated, …). Each section shows its pinned products first, then fills the
 * remaining slots using its strategy.
 */

import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Layout,
  Loader2,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { ConfirmDialog } from "@/components/admin/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

// ─── Server functions ─────────────────────────────────────────────────────────

const STRATEGIES = [
  "on-sale",
  "best-selling",
  "newest",
  "top-rated",
  "category",
  "manual",
] as const;

async function requireHome(permission: "homepage.view" | "homepage.update") {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, permission);
  return admin;
}

export const getSections = createServerFn({ method: "GET" }).handler(async () => {
  const admin = await requireHome("homepage.view");
  const { db } = await import("@/lib/db/client");
  const { featuredSections } = await import("@/lib/db/schema/homepage");
  const { products, productImages, categories } = await import("@/lib/db/schema/catalog");
  const { isNull, asc, inArray, and, eq } = await import("drizzle-orm");

  const [rows, cats] = await Promise.all([
    db
      .select()
      .from(featuredSections)
      .where(isNull(featuredSections.deletedAt))
      .orderBy(asc(featuredSections.sortOrder), asc(featuredSections.heading)),
    db
      .select({ id: categories.id, label: categories.label })
      .from(categories)
      .where(isNull(categories.deletedAt))
      .orderBy(asc(categories.navOrder)),
  ]);

  const parse = (v: string | null) => {
    try {
      return v ? (JSON.parse(v) as string[]) : [];
    } catch {
      return [];
    }
  };
  const allIds = [...new Set(rows.flatMap((r) => parse(r.productIds)))];
  const [prods, imgs] = allIds.length
    ? await Promise.all([
        db
          .select({
            id: products.id,
            name: products.name,
            isPublished: products.isPublished,
            deletedAt: products.deletedAt,
          })
          .from(products)
          .where(inArray(products.id, allIds)),
        db
          .select({ productId: productImages.productId, url: productImages.url })
          .from(productImages)
          .where(and(inArray(productImages.productId, allIds), eq(productImages.isPrimary, true))),
      ])
    : [[], []];

  return {
    canUpdate: admin.permissions.includes("homepage.update"),
    categories: cats,
    sections: rows.map((r) => ({
      ...r,
      pinned: parse(r.productIds).map((id) => {
        const p = prods.find((x) => x.id === id);
        return {
          id,
          name: p?.name ?? id,
          image: imgs.find((i) => i.productId === id)?.url ?? null,
          available: !!p && p.isPublished && !p.deletedAt,
        };
      }),
    })),
  };
});

const sectionSchema = z.object({
  heading: z.string().trim().min(1, "Heading required").max(100),
  subtitle: z.string().trim().max(200).nullable(),
  strategy: z.enum(STRATEGIES),
  categoryId: z.string().nullable(),
  limitCount: z.number().int().min(1, "At least 1").max(24, "At most 24"),
  viewAllHref: z.string().trim().min(1, "Link required").max(300),
  badgeLabel: z.string().trim().max(30).nullable(),
  badgeColor: z.enum(["sale", "new", "hot", "off"]).nullable(),
  sortOrder: z.number().int().min(0).max(999),
  isActive: z.boolean(),
});
type SectionValues = z.infer<typeof sectionSchema>;

export const saveSection = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().nullable(), data: sectionSchema }))
  .handler(async ({ data: { id, data } }) => {
    const admin = await requireHome("homepage.update");
    if (data.strategy === "category" && !data.categoryId) throw new Error("Pick a category.");
    const { db } = await import("@/lib/db/client");
    const { featuredSections } = await import("@/lib/db/schema/homepage");
    const { eq } = await import("drizzle-orm");
    const now = new Date().toISOString();
    const fields = {
      ...data,
      categoryId: data.strategy === "category" ? data.categoryId : null,
      updatedAt: now,
    };
    const sectionId = id ?? `fs_${Date.now().toString(36)}`;
    if (id) await db.update(featuredSections).set(fields).where(eq(featuredSections.id, id));
    else
      await db
        .insert(featuredSections)
        .values({ ...fields, id: sectionId, productIds: "[]", createdAt: now });
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: id ? "update" : "create",
      resource: "featured_sections",
      resourceId: sectionId,
      newValue: data,
    });
    const { invalidateCache } = await import("@/lib/server-cache");
    invalidateCache("sf:");
    return { success: true };
  });

/** Partial updates that must not touch other fields (visibility toggle, pins). */
export const patchSection = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string(),
      isActive: z.boolean().optional(),
      productIds: z.array(z.string()).max(48).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await requireHome("homepage.update");
    const { dbUpdateFeaturedSection } = await import("@/lib/db/repositories/catalog-write.repo");
    await dbUpdateFeaturedSection(data.id, {
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.productIds ? { productIds: JSON.stringify([...new Set(data.productIds)]) } : {}),
    });
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "featured_sections",
      resourceId: data.id,
      newValue: data,
    });
    const { invalidateCache } = await import("@/lib/server-cache");
    invalidateCache("sf:");
    return { success: true };
  });

/** Save a new top-to-bottom order: the list position becomes the sort order (1, 2, 3…). */
export const reorderSections = createServerFn({ method: "POST" })
  .validator(z.object({ ids: z.array(z.string()).min(1).max(100) }))
  .handler(async ({ data }) => {
    const admin = await requireHome("homepage.update");
    const { db } = await import("@/lib/db/client");
    const { featuredSections } = await import("@/lib/db/schema/homepage");
    const { eq } = await import("drizzle-orm");
    const now = new Date().toISOString();
    await db.transaction(async (tx) => {
      for (const [i, id] of data.ids.entries()) {
        await tx
          .update(featuredSections)
          .set({ sortOrder: i + 1, updatedAt: now })
          .where(eq(featuredSections.id, id));
      }
    });
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "featured_sections",
      resourceId: "order",
      newValue: { order: data.ids },
    });
    const { invalidateCache } = await import("@/lib/server-cache");
    invalidateCache("sf:");
    return { success: true };
  });

export const deleteSection = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const admin = await requireHome("homepage.update");
    const { db } = await import("@/lib/db/client");
    const { featuredSections } = await import("@/lib/db/schema/homepage");
    const { eq } = await import("drizzle-orm");
    const now = new Date().toISOString();
    await db
      .update(featuredSections)
      .set({ deletedAt: now, isActive: false, updatedAt: now })
      .where(eq(featuredSections.id, data.id));
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "delete",
      resource: "featured_sections",
      resourceId: data.id,
    });
    const { invalidateCache } = await import("@/lib/server-cache");
    invalidateCache("sf:");
    return { success: true };
  });

export const searchProductsForSection = createServerFn({ method: "GET" })
  .validator(z.object({ q: z.string().max(80) }))
  .handler(async ({ data }) => {
    await requireHome("homepage.view");
    const { db } = await import("@/lib/db/client");
    const { products } = await import("@/lib/db/schema/catalog");
    const { and, isNull, or, ilike, eq, desc } = await import("drizzle-orm");
    const q = `%${data.q}%`;
    return db
      .select({ id: products.id, name: products.name, sku: products.sku, price: products.price })
      .from(products)
      .where(
        and(
          isNull(products.deletedAt),
          eq(products.isPublished, true),
          or(ilike(products.name, q), ilike(products.sku, q)),
        ),
      )
      .orderBy(desc(products.updatedAt))
      .limit(15);
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/homepage-sections")({
  head: () => ({ meta: [{ title: "Homepage Sections — ADS Wholesaler Admin" }] }),
  component: HomepageSectionsPage,
});

type Data = Awaited<ReturnType<typeof getSections>>;
type Section = Data["sections"][number];

const STRATEGY_LABELS: Record<(typeof STRATEGIES)[number], string> = {
  "on-sale": "Deals / on sale (biggest discount first)",
  "best-selling": "Best sellers",
  newest: "New arrivals",
  "top-rated": "Top rated",
  category: "From a category",
  manual: "Only pinned products",
};

function HomepageSectionsPage() {
  const qc = useQueryClient();
  const [edit, setEdit] = React.useState<Section | "new" | null>(null);
  const [pins, setPins] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<Section | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "homepage-sections"],
    queryFn: () => getSections(),
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin", "homepage-sections"] });

  const toggle = useMutation({
    mutationFn: (v: { id: string; isActive: boolean }) => patchSection({ data: v }),
    onSuccess: (_, v) => {
      toast.success(v.isActive ? "Section is now visible." : "Section hidden.");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteSection({ data: { id } }),
    onSuccess: () => {
      toast.success("Section deleted.");
      setDeleting(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => reorderSections({ data: { ids } }),
    onMutate: async (ids) => {
      // Move the rows instantly; the server catches up in the background
      await qc.cancelQueries({ queryKey: ["admin", "homepage-sections"] });
      const prev = qc.getQueryData<typeof data>(["admin", "homepage-sections"]);
      if (prev) {
        const byId = new Map(prev.sections.map((s) => [s.id, s]));
        qc.setQueryData(["admin", "homepage-sections"], {
          ...prev,
          sections: ids.map((id, i) => ({ ...byId.get(id)!, sortOrder: i + 1 })),
        });
      }
      return { prev };
    },
    onSuccess: () => toast.success("Order saved — the homepage shows sections in this order."),
    onError: (e: Error, _ids, ctx) => {
      if (ctx?.prev) qc.setQueryData(["admin", "homepage-sections"], ctx.prev);
      toast.error(e.message || "Couldn't save the order.");
    },
    onSettled: () => invalidate(),
  });
  function move(from: number, to: number) {
    const ids = (data?.sections ?? []).map((s) => s.id);
    if (to < 0 || to >= ids.length || from === to) return;
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id!);
    reorder.mutate(ids);
  }

  const pinSection = data?.sections.find((s) => s.id === pins) ?? null;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Homepage Sections"
        description="Product rows on the homepage, shown top to bottom in this order. Use the arrows or “Move to top” to rearrange."
        action={
          data?.canUpdate && (
            <button
              onClick={() => setEdit("new")}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              <Plus className="size-4" /> Add section
            </button>
          )
        }
      />

      <p className="rounded-lg bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
        Tip: you can also pin a product from its edit page (Basic → “Where to show this product”) or
        select several on the Products list and use “Add to homepage section”.
      </p>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="space-y-3">
        {isLoading ? (
          <AdminTableSkeleton rows={4} cols={3} />
        ) : !data || data.sections.length === 0 ? (
          <AdminEmptyState
            title="No sections yet"
            description="Add your first homepage section."
            icon={Layout}
          />
        ) : (
          data.sections.map((s, index) => (
            <div
              key={s.id}
              className={cn(
                "flex flex-col gap-3 rounded-xl border border-border bg-card p-4 md:flex-row md:items-center",
                !s.isActive && "opacity-60",
              )}
            >
              <div className="flex shrink-0 items-center gap-1.5 md:flex-col md:gap-0.5">
                {data.canUpdate && (
                  <button
                    type="button"
                    title="Move up"
                    aria-label={`Move ${s.heading} up`}
                    onClick={() => move(index, index - 1)}
                    disabled={index === 0 || reorder.isPending}
                    className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
                  >
                    <ArrowUp className="size-4" />
                  </button>
                )}
                <span className="grid size-8 place-items-center rounded-lg bg-muted text-xs font-bold text-muted-foreground">
                  {index + 1}
                </span>
                {data.canUpdate && (
                  <button
                    type="button"
                    title="Move down"
                    aria-label={`Move ${s.heading} down`}
                    onClick={() => move(index, index + 1)}
                    disabled={index === data.sections.length - 1 || reorder.isPending}
                    className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
                  >
                    <ArrowDown className="size-4" />
                  </button>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">{s.heading}</p>
                  {s.badgeLabel && (
                    <Badge variant="outline" className="text-[10px]">
                      {s.badgeLabel}
                    </Badge>
                  )}
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px]",
                      s.isActive ? "border-success/30 text-success" : "text-muted-foreground",
                    )}
                  >
                    {s.isActive ? "Visible" : "Hidden"}
                  </Badge>
                </div>
                {s.subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{s.subtitle}</p>}
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {STRATEGY_LABELS[s.strategy]}
                  {s.strategy === "category" &&
                    ` · ${data.categories.find((c) => c.id === s.categoryId)?.label ?? "no category"}`}
                  {" · "}shows {s.limitCount}
                </p>
                {s.pinned.length > 0 && (
                  <div className="mt-2 flex items-center gap-1.5">
                    <Pin className="size-3 text-primary" />
                    <div className="flex -space-x-2">
                      {s.pinned.slice(0, 6).map((p) => (
                        <span
                          key={p.id}
                          title={p.name}
                          className="size-7 overflow-hidden rounded-full border-2 border-card bg-muted"
                        >
                          {p.image && (
                            <img src={imgUrl(p.image, 80)} alt="" className="size-full object-cover" />
                          )}
                        </span>
                      ))}
                    </div>
                    <span className="text-xs text-muted-foreground">{s.pinned.length} pinned</span>
                  </div>
                )}
              </div>
              {data.canUpdate && (
                <div className="flex shrink-0 gap-1.5">
                  {index > 0 && (
                    <button
                      onClick={() => move(index, 0)}
                      disabled={reorder.isPending}
                      title="Show this section first on the homepage"
                      className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
                    >
                      <ArrowUp className="size-3.5" /> Move to top
                    </button>
                  )}
                  <button
                    onClick={() => setPins(s.id)}
                    className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
                  >
                    <Pin className="size-3.5" /> Products
                  </button>
                  <button
                    title={s.isActive ? "Hide" : "Show"}
                    onClick={() => toggle.mutate({ id: s.id, isActive: !s.isActive })}
                    disabled={toggle.isPending}
                    className="rounded-lg border border-border p-1.5 hover:bg-accent"
                  >
                    {s.isActive ? (
                      <EyeOff className="size-3.5 text-muted-foreground" />
                    ) : (
                      <Eye className="size-3.5 text-muted-foreground" />
                    )}
                  </button>
                  <button
                    title="Edit"
                    onClick={() => setEdit(s)}
                    className="rounded-lg border border-border p-1.5 hover:bg-accent"
                  >
                    <Pencil className="size-3.5 text-muted-foreground" />
                  </button>
                  <button
                    title="Delete"
                    onClick={() => setDeleting(s)}
                    className="rounded-lg border border-border p-1.5 hover:bg-destructive/10"
                  >
                    <Trash2 className="size-3.5 text-muted-foreground" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <SectionSheet
        section={edit}
        categories={data?.categories ?? []}
        nextSort={(data?.sections.reduce((m, s) => Math.max(m, s.sortOrder), 0) ?? 0) + 1}
        onClose={() => setEdit(null)}
        onSaved={() => {
          setEdit(null);
          invalidate();
        }}
      />
      <PinsSheet section={pinSection} onClose={() => setPins(null)} onSaved={invalidate} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={`Delete “${deleting?.heading}”?`}
        description="The section disappears from the homepage. Products are not affected."
        confirmLabel="Delete"
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        isPending={remove.isPending}
      />
    </div>
  );
}

// ─── Edit / create sheet ──────────────────────────────────────────────────────

function SectionSheet({
  section,
  categories,
  nextSort,
  onClose,
  onSaved,
}: {
  section: Section | "new" | null;
  categories: { id: string; label: string }[];
  nextSort: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = section === "new";
  const blank: SectionValues = {
    heading: "",
    subtitle: null,
    strategy: "newest",
    categoryId: null,
    limitCount: 8,
    viewAllHref: "/shop",
    badgeLabel: null,
    badgeColor: null,
    sortOrder: nextSort,
    isActive: true,
  };
  const [v, setV] = React.useState<SectionValues>(blank);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    setErrors({});
    if (section === "new") setV({ ...blank, sortOrder: nextSort });
    else if (section)
      setV({
        heading: section.heading,
        subtitle: section.subtitle,
        strategy: section.strategy,
        categoryId: section.categoryId,
        limitCount: section.limitCount,
        viewAllHref: section.viewAllHref,
        badgeLabel: section.badgeLabel,
        badgeColor: section.badgeColor,
        sortOrder: section.sortOrder,
        isActive: section.isActive,
      });
  }, [section]); // eslint-disable-line react-hooks/exhaustive-deps

  const mutation = useMutation({
    mutationFn: (data: SectionValues) =>
      saveSection({ data: { id: section && section !== "new" ? section.id : null, data } }),
    onSuccess: () => {
      toast.success(isNew ? "Section created." : "Section saved.");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to save section."),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = sectionSchema.safeParse({
      ...v,
      subtitle: v.subtitle || null,
      badgeLabel: v.badgeLabel || null,
    });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    if (parsed.data.strategy === "category" && !parsed.data.categoryId) {
      setErrors({ categoryId: "Pick a category" });
      return;
    }
    mutation.mutate(parsed.data);
  }

  const set = <K extends keyof SectionValues>(k: K, val: SectionValues[K]) =>
    setV((x) => ({ ...x, [k]: val }));

  return (
    <Sheet open={section !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="mb-5">
          <SheetTitle>{isNew ? "New section" : "Edit section"}</SheetTitle>
        </SheetHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Heading *" error={errors["heading"]}>
            <input
              value={v.heading}
              onChange={(e) => set("heading", e.target.value)}
              className={inputCls(!!errors["heading"])}
              placeholder="Deals of the Day"
            />
          </Field>
          <Field label="Subtitle">
            <input
              value={v.subtitle ?? ""}
              onChange={(e) => set("subtitle", e.target.value)}
              className={inputCls(false)}
            />
          </Field>
          <Field label="Fill remaining slots with">
            <select
              value={v.strategy}
              onChange={(e) => set("strategy", e.target.value as SectionValues["strategy"])}
              className={inputCls(false)}
            >
              {STRATEGIES.map((k) => (
                <option key={k} value={k}>
                  {STRATEGY_LABELS[k]}
                </option>
              ))}
            </select>
          </Field>
          {v.strategy === "category" && (
            <Field label="Category *" error={errors["categoryId"]}>
              <select
                value={v.categoryId ?? ""}
                onChange={(e) => set("categoryId", e.target.value || null)}
                className={inputCls(!!errors["categoryId"])}
              >
                <option value="">Select…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Products to show" error={errors["limitCount"]}>
              <input
                type="number"
                min={1}
                max={24}
                value={v.limitCount}
                onChange={(e) => set("limitCount", Number(e.target.value))}
                className={inputCls(!!errors["limitCount"])}
              />
            </Field>
            <Field label="Sort order (lower = higher up)" error={errors["sortOrder"]}>
              <input
                type="number"
                min={0}
                value={v.sortOrder}
                onChange={(e) => set("sortOrder", Number(e.target.value))}
                className={inputCls(!!errors["sortOrder"])}
              />
            </Field>
          </div>
          <Field label="“View all” link *" error={errors["viewAllHref"]}>
            <input
              value={v.viewAllHref}
              onChange={(e) => set("viewAllHref", e.target.value)}
              placeholder="/shop?sort=newest"
              className={inputCls(!!errors["viewAllHref"])}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Badge text">
              <input
                value={v.badgeLabel ?? ""}
                onChange={(e) => set("badgeLabel", e.target.value)}
                placeholder="Hot Deals"
                className={inputCls(false)}
              />
            </Field>
            <Field label="Badge colour">
              <select
                value={v.badgeColor ?? ""}
                onChange={(e) =>
                  set("badgeColor", (e.target.value || null) as SectionValues["badgeColor"])
                }
                className={inputCls(false)}
              >
                <option value="">None</option>
                <option value="sale">Sale (red)</option>
                <option value="new">New (blue)</option>
                <option value="hot">Hot (orange)</option>
                <option value="off">Off (green)</option>
              </select>
            </Field>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={v.isActive}
              onChange={(e) => set("isActive", e.target.checked)}
              className="size-4 accent-primary"
            />
            Visible on homepage
          </label>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-border py-2.5 text-sm hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
            >
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              {isNew ? "Create section" : "Save changes"}
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

// ─── Pinned products sheet ────────────────────────────────────────────────────

function PinsSheet({
  section,
  onClose,
  onSaved,
}: {
  section: Section | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [list, setList] = React.useState<Section["pinned"]>([]);
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => setList(section?.pinned ?? []), [section]);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  const { data: results = [] } = useQuery({
    queryKey: ["admin", "section-product-search", debounced],
    queryFn: () => searchProductsForSection({ data: { q: debounced } }),
    enabled: !!section,
  });

  const save = useMutation({
    mutationFn: () =>
      patchSection({ data: { id: section!.id, productIds: list.map((p) => p.id) } }),
    onSuccess: () => {
      toast.success("Pinned products saved.");
      onSaved();
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const move = (i: number, d: -1 | 1) =>
    setList((l) => {
      const next = [...l];
      const j = i + d;
      if (j < 0 || j >= next.length) return l;
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });

  return (
    <Sheet open={section !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="mb-4">
          <SheetTitle>Pinned products — {section?.heading}</SheetTitle>
          <p className="text-sm text-muted-foreground">
            Shown first, in this order.{" "}
            {section?.strategy === "manual"
              ? "This section shows only these."
              : `Up to ${section?.limitCount} products in total.`}
          </p>
        </SheetHeader>

        <div className="space-y-4">
          <div className="divide-y divide-border rounded-xl border border-border">
            {list.length === 0 ? (
              <p className="px-4 py-3 text-sm text-muted-foreground">
                Nothing pinned — the section uses its automatic picks.
              </p>
            ) : (
              list.map((p, i) => (
                <div key={p.id} className="flex items-center gap-3 px-3 py-2">
                  <span className="size-9 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                    {p.image && <img src={imgUrl(p.image, 80)} alt="" className="size-full object-contain" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/admin/products/$id"
                      params={{ id: p.id }}
                      className="block truncate text-sm font-medium hover:underline"
                    >
                      {p.name}
                    </Link>
                    {!p.available && (
                      <p className="text-xs text-warning">Draft or archived — hidden on the site</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    className="rounded p-1 hover:bg-accent disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ArrowUp className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    disabled={i === list.length - 1}
                    className="rounded p-1 hover:bg-accent disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ArrowDown className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setList((l) => l.filter((x) => x.id !== p.id))}
                    className="rounded p-1 hover:bg-destructive/10"
                    aria-label="Unpin"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search published products to pin…"
                className={cn(inputCls(false), "pl-9")}
              />
            </div>
            <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border">
              {results.map((r) => {
                const pinned = list.some((p) => p.id === r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    disabled={pinned}
                    onClick={() =>
                      setList((l) => [
                        { id: r.id, name: r.name, image: null, available: true },
                        ...l,
                      ])
                    }
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent disabled:opacity-40"
                  >
                    <Pin className="size-3.5 text-muted-foreground" />
                    <span className="truncate">{r.name}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {pinned ? "Pinned" : r.sku}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => save.mutate()}
            disabled={save.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
          >
            {save.isPending && <Loader2 className="size-4 animate-spin" />}
            Save pinned products
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-semibold text-foreground">{label}</label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function inputCls(hasError: boolean) {
  return cn(
    "w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none transition-colors focus:ring-2 focus:ring-ring focus:border-ring placeholder:text-muted-foreground",
    hasError ? "border-destructive" : "border-border",
  );
}
