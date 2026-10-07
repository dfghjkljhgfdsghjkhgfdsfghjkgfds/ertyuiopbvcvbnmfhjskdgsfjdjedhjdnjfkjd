/**
 * CATEGORIES — LightMart Admin (/admin/categories)
 * Full CRUD: list, create, edit, archive. Subcategory management inline.
 */

import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Plus,
  Pencil,
  Archive,
  ChevronDown,
  ChevronRight,
  Search,
  Loader2,
  Tag,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { ConfirmDialog } from "@/components/admin/shared/ConfirmDialog";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "sonner";
<<<<<<< HEAD
import { getFulfilmentOptions } from "@/lib/admin/shipping-fn";
=======
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
import {
  CATEGORY_ICONS,
  CategoryIcon,
  resolveCategoryIcon,
  type CategoryIconKey,
} from "@/components/category/CategoryIcon";

// ─── Server functions ─────────────────────────────────────────────────────────

export const getCategories = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, "categories.view");
  const { dbGetCategories } = await import("@/lib/db/repositories/categories.repo");
  return dbGetCategories();
});

const catSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and hyphens only"),
  label: z.string().min(1, "Name is required").max(100),
  icon: z.string().min(1, "Icon key is required"),
  imageUrl: z.string().nullable().optional(),
  highlight: z.boolean().optional(),
  navOrder: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
  description: z.string().max(500).nullable().optional(),
  seoTitle: z.string().max(80).nullable().optional(),
  seoDescription: z.string().max(200).nullable().optional(),
  returnPolicyId: z.string().nullable().optional(),
});
type CatValues = z.infer<typeof catSchema>;

export const saveCategory = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().optional(), data: catSchema }))
  .handler(async ({ data: { id, data } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, id ? "categories.update" : "categories.create");
    const { dbCreateCategory, dbUpdateCategory } =
      await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    if (id) {
      const updated = await dbUpdateCategory(id, {
        slug: data.slug,
        label: data.label,
        icon: data.icon,
        imageUrl: data.imageUrl ?? null,
        highlight: data.highlight ?? false,
        navOrder: data.navOrder ?? 50,
        isActive: data.isActive ?? true,
        description: data.description ?? null,
        seoTitle: data.seoTitle ?? null,
        seoDescription: data.seoDescription ?? null,
        returnPolicyId: data.returnPolicyId || null,
      });
      await writeAuditLog({
        userId: admin.id,
        action: "update",
        resource: "categories",
        resourceId: id,
        newValue: data,
      });
      return { success: true, category: updated };
    }
    const created = await dbCreateCategory({
      slug: data.slug,
      label: data.label,
      icon: data.icon,
      imageUrl: data.imageUrl ?? null,
      highlight: data.highlight ?? false,
      navOrder: data.navOrder ?? 50,
      isActive: data.isActive ?? true,
      description: data.description ?? null,
      seoTitle: data.seoTitle ?? null,
      seoDescription: data.seoDescription ?? null,
      returnPolicyId: data.returnPolicyId || null,
    });
    await writeAuditLog({
      userId: admin.id,
      action: "create",
      resource: "categories",
      resourceId: created.id,
      newValue: data,
    });
    return { success: true, category: created };
  });

export const archiveCategory = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "categories.delete");
    const { dbArchiveCategory } = await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await dbArchiveCategory(id);
    await writeAuditLog({
      userId: admin.id,
      action: "delete",
      resource: "categories",
      resourceId: id,
    });
    return { success: true };
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/categories")({
  head: () => ({ meta: [{ title: "Categories — LightMart Admin" }] }),
  component: CategoriesPage,
});

type Cat = Awaited<ReturnType<typeof getCategories>>[number];

function CategoriesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [editCat, setEditCat] = React.useState<Cat | null | "new">(null);
  const [archiveId, setArchiveId] = React.useState<string | null>(null);
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: () => getCategories(),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveCategory({ data: { id } }),
    onSuccess: () => {
      toast.success("Category archived.");
      setArchiveId(null);
      qc.invalidateQueries({ queryKey: ["admin", "categories"] });
    },
  });

  const filtered = (data ?? []).filter(
    (c) =>
      !search || c.label.toLowerCase().includes(search.toLowerCase()) || c.slug.includes(search),
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Categories"
        description={`${data?.length ?? 0} categories`}
        action={
          <button
            onClick={() => setEditCat("new")}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
          >
            <Plus className="size-4" /> Add Category
          </button>
        }
      />

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
        <input
          type="search"
          placeholder="Search categories…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-[1fr_120px_80px_80px_100px] gap-3 px-4 py-2.5 border-b border-border bg-muted/40">
          {["Name / Slug", "Icon", "Order", "Status", "Actions"].map((h) => (
            <span
              key={h}
              className="text-xs font-semibold text-muted-foreground uppercase tracking-wide"
            >
              {h}
            </span>
          ))}
        </div>

        {isLoading ? (
          <div className="p-4">
            <AdminTableSkeleton rows={8} cols={5} />
          </div>
        ) : filtered.length === 0 ? (
          <AdminEmptyState
            title="No categories"
            description="Create your first category."
            icon={Tag}
          />
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((cat) => {
              const isExpanded = expanded.has(cat.id);
              return (
                <React.Fragment key={cat.id}>
                  <div className="grid grid-cols-[1fr_120px_80px_80px_100px] gap-3 px-4 py-3 hover:bg-accent/20 items-center">
                    {/* Name */}
                    <div className="flex items-center gap-2 min-w-0">
                      {cat.subcategories.length > 0 && (
                        <button
                          onClick={() =>
                            setExpanded((s) => {
                              const n = new Set(s);
                              if (isExpanded) {
                                n.delete(cat.id);
                              } else {
                                n.add(cat.id);
                              }
                              return n;
                            })
                          }
                          className="text-muted-foreground hover:text-foreground"
                        >
                          {isExpanded ? (
                            <ChevronDown className="size-3.5" />
                          ) : (
                            <ChevronRight className="size-3.5" />
                          )}
                        </button>
                      )}
                      {cat.imageUrl && (
                        <img
                          src={cat.imageUrl}
                          alt=""
                          className="size-7 rounded object-cover shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{cat.label}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {cat.slug}
                          {cat.subcategories.length > 0 && (
                            <span className="ml-1.5 text-primary">
                              {cat.subcategories.length} subs
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <span className="flex items-center" title={cat.icon}>
                      {cat.icon === "image" && cat.imageUrl ? (
                        <img src={cat.imageUrl} alt="" className="size-7 object-contain" />
                      ) : (
                        <CategoryIcon icon={resolveCategoryIcon(cat)} className="size-7" />
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {cat.navOrder}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] w-fit",
                        cat.isActive
                          ? "text-success border-success/30 bg-success/8"
                          : "text-muted-foreground",
                      )}
                    >
                      {cat.isActive ? "Active" : "Inactive"}
                    </Badge>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setEditCat(cat)}
                        className="rounded-lg border border-border p-1.5 hover:bg-accent transition-colors"
                        title="Edit"
                      >
                        <Pencil className="size-3.5 text-muted-foreground" />
                      </button>
                      <button
                        onClick={() => setArchiveId(cat.id)}
                        className="rounded-lg border border-border p-1.5 hover:bg-destructive/10 transition-colors"
                        title="Archive"
                      >
                        <Archive className="size-3.5 text-muted-foreground" />
                      </button>
                    </div>
                  </div>

                  {/* Subcategories */}
                  {isExpanded &&
                    cat.subcategories.map((sub) => (
                      <div
                        key={sub.id}
                        className="grid grid-cols-[1fr_120px_80px_80px_100px] gap-3 px-4 py-2.5 bg-muted/20 items-center"
                      >
                        <div className="flex items-center gap-2 pl-6 min-w-0">
                          <ChevronRight className="size-3 text-muted-foreground/40 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm text-foreground truncate">{sub.label}</p>
                            <p className="text-xs text-muted-foreground truncate">{sub.slug}</p>
                          </div>
                        </div>
                        <span />
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {sub.navOrder}
                        </span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] w-fit",
                            sub.isActive
                              ? "text-success border-success/30 bg-success/8"
                              : "text-muted-foreground",
                          )}
                        >
                          {sub.isActive ? "Active" : "Inactive"}
                        </Badge>
                        <span />
                      </div>
                    ))}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {/* Archive confirm */}
      <ConfirmDialog
        open={!!archiveId}
        onOpenChange={(v) => !v && setArchiveId(null)}
        title="Archive category"
        description="This category will be hidden from the storefront. Products in it will not be deleted."
        confirmLabel="Archive"
        onConfirm={() => archiveId && archiveMutation.mutate(archiveId)}
        isPending={archiveMutation.isPending}
      />

      {/* Create / Edit sheet */}
      <CategorySheet
        cat={editCat}
        onClose={() => setEditCat(null)}
        onSaved={() => {
          setEditCat(null);
          qc.invalidateQueries({ queryKey: ["admin", "categories"] });
        }}
      />
    </div>
  );
}

// ─── Category form sheet ──────────────────────────────────────────────────────

function CategorySheet({
  cat,
  onClose,
  onSaved,
}: {
  cat: Cat | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = cat === "new";
  const existing = cat !== "new" ? cat : null;

  const { data: policyOpts } = useQuery({
    queryKey: ["admin", "fulfilment-options"],
    queryFn: () => getFulfilmentOptions(),
    staleTime: 60_000,
  });

  const form = useForm<CatValues>({
    resolver: zodResolver(catSchema),
    defaultValues: {
      slug: existing?.slug ?? "",
      label: existing?.label ?? "",
      icon: existing?.icon ?? "auto",
      imageUrl: existing?.imageUrl ?? null,
      highlight: existing?.highlight ?? false,
      navOrder: existing?.navOrder ?? 50,
      isActive: existing?.isActive ?? true,
      description: existing?.description ?? null,
      seoTitle: existing?.seoTitle ?? null,
      seoDescription: existing?.seoDescription ?? null,
      returnPolicyId: existing?.returnPolicyId ?? null,
    },
  });

  React.useEffect(() => {
    if (cat)
      form.reset(
        cat === "new"
          ? {
              slug: "",
              label: "",
              icon: "auto", // picks an icon from the category name until one is chosen
              imageUrl: null,
              highlight: false,
              navOrder: 50,
              isActive: true,
            }
          : {
              slug: cat.slug,
              label: cat.label,
              icon: cat.icon,
              imageUrl: cat.imageUrl ?? null,
              highlight: cat.highlight,
              navOrder: cat.navOrder,
              isActive: cat.isActive,
              description: cat.description ?? null,
              seoTitle: cat.seoTitle ?? null,
              seoDescription: cat.seoDescription ?? null,
              returnPolicyId: cat.returnPolicyId ?? null,
            },
      );
  }, [cat]);

  const mutation = useMutation({
    mutationFn: (values: CatValues) => saveCategory({ data: { id: existing?.id, data: values } }),
    onSuccess: () => {
      toast.success(isNew ? "Category created." : "Category updated.");
      onSaved();
    },
    onError: () => toast.error("Failed to save category."),
  });

  const imageUrl = form.watch("imageUrl");

  return (
    <Sheet open={cat !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-5">
          <SheetTitle>{isNew ? "New Category" : "Edit Category"}</SheetTitle>
        </SheetHeader>

        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          {/* Basic fields */}
          <Field label="Category name *" error={form.formState.errors.label?.message}>
            <input
              {...form.register("label")}
              placeholder="e.g. Ceiling Lights"
              className={inputCls(!!form.formState.errors.label)}
            />
          </Field>
          <Field label="Slug *" error={form.formState.errors.slug?.message}>
            <input
              {...form.register("slug")}
              placeholder="ceiling-lights"
              className={inputCls(!!form.formState.errors.slug)}
              readOnly={!isNew}
            />
          </Field>
          <Field label="Menu icon *" error={form.formState.errors.icon?.message}>
            <IconPicker
              value={form.watch("icon")}
              slug={form.watch("slug")}
              label={form.watch("label")}
              hasImage={!!imageUrl}
<<<<<<< HEAD
              onChange={(v) =>
                form.setValue("icon", v, { shouldDirty: true, shouldValidate: true })
              }
=======
              onChange={(v) => form.setValue("icon", v, { shouldDirty: true, shouldValidate: true })}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
            />
          </Field>

          {/* Image */}
          <MediaPicker
            label="Category image"
            value={imageUrl ?? null}
            onChange={(url) => form.setValue("imageUrl", url)}
          />

          {/* Meta */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nav order">
              <input type="number" {...form.register("navOrder")} className={inputCls(false)} />
            </Field>
            <div className="flex flex-col gap-1.5 justify-end">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" {...form.register("isActive")} className="rounded" />
                Active
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" {...form.register("highlight")} className="rounded" />
                Highlight (sale/clearance)
              </label>
            </div>
          </div>

          <Field label="Description">
            <textarea
              {...form.register("description")}
              rows={3}
              placeholder="Optional description for this category"
              className={inputCls(false) + " resize-none"}
            />
          </Field>

          <Field label="Return policy for products in this category">
            <select {...form.register("returnPolicyId")} className={inputCls(false)}>
              <option value="">Store default policy</option>
              {(policyOpts?.policies ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>

          {/* SEO */}
          <details className="border border-border rounded-lg">
            <summary className="px-3 py-2.5 text-sm font-semibold text-foreground cursor-pointer select-none">
              SEO Settings
            </summary>
            <div className="px-3 pb-3 space-y-3 pt-2">
              <Field label="SEO title">
                <input {...form.register("seoTitle")} className={inputCls(false)} />
              </Field>
              <Field label="SEO description">
                <textarea
                  {...form.register("seoDescription")}
                  rows={2}
                  className={inputCls(false) + " resize-none"}
                />
              </Field>
            </div>
          </details>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-border py-2.5 text-sm font-medium hover:bg-accent transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
            >
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              {isNew ? "Create" : "Save changes"}
            </button>
          </div>
        </form>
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
    "w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors",
    "focus:ring-2 focus:ring-ring focus:border-ring placeholder:text-muted-foreground",
    hasError ? "border-destructive" : "border-border",
  );
}

// ─── Icon picker ──────────────────────────────────────────────────────────────

function IconPicker({
  value,
  slug,
  label,
  hasImage,
  onChange,
}: {
  value: string;
  slug: string;
  label: string;
  hasImage: boolean;
  onChange: (v: string) => void;
}) {
  const current = value === "image" ? null : resolveCategoryIcon({ icon: value, slug, label });
  const options = (Object.keys(CATEGORY_ICONS) as CategoryIconKey[]).filter((k) => k !== "for-you");
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-7">
        {options.map((key) => (
          <button
            key={key}
            type="button"
            title={CATEGORY_ICONS[key].label}
            onClick={() => onChange(key)}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-lg border p-1.5 transition-colors",
              current === key && value !== "image"
                ? "border-primary bg-primary/5"
                : "border-border hover:bg-accent",
            )}
          >
            <CategoryIcon icon={key} className="size-8" />
            <span className="w-full truncate text-center text-[9px] text-muted-foreground">
              {CATEGORY_ICONS[key].label}
            </span>
          </button>
        ))}
      </div>
      <label
        className={cn(
          "flex items-center gap-2 text-xs",
          hasImage ? "cursor-pointer" : "cursor-not-allowed opacity-50",
        )}
      >
        <input
          type="checkbox"
          disabled={!hasImage}
          checked={value === "image"}
          onChange={(e) => onChange(e.target.checked ? "image" : (current ?? "box"))}
          className="accent-primary"
        />
        Use the uploaded category image instead of an icon
      </label>
    </div>
  );
}
