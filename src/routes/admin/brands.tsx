/**
 * BRANDS — ADS Wholesaler Admin (/admin/brands)
 * Full CRUD: list, create, edit, archive/delete.
 */

import { imgUrl } from "@/lib/image-url";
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
  Search,
  Loader2,
  Award,
  Star,
  ArrowUp,
  ArrowDown,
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

// ─── Server functions ─────────────────────────────────────────────────────────

export const getBrands = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, "brands.view");
  const { db } = await import("@/lib/db/client");
  const { brands } = await import("@/lib/db/schema/catalog");
  const { isNull, asc } = await import("drizzle-orm");
  return db
    .select()
    .from(brands)
    .where(isNull(brands.deletedAt))
    .orderBy(asc(brands.sortOrder), asc(brands.name));
});

const brandSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and hyphens only"),
  name: z.string().min(1, "Name is required").max(100),
  slug: z.string().max(80).nullable().optional(),
  logoUrl: z.string().nullable().optional(),
  tagline: z.string().max(120).nullable().optional(),
  description: z.string().max(1000).nullable().optional(),
  websiteUrl: z.string().url("Enter a valid URL").nullable().optional().or(z.literal("")),
  // Blank (or the old broken "/shop?brand=") → derived from the slug on save.
  shopUrl: z.string().max(300).optional(),
  featured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  seoTitle: z.string().max(80).nullable().optional(),
  seoDescription: z.string().max(200).nullable().optional(),
});
type BrandValues = z.infer<typeof brandSchema>;

export const saveBrand = createServerFn({ method: "POST" })
  .validator(z.object({ isNew: z.boolean(), data: brandSchema }))
  .handler(async ({ data: { isNew, data } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, isNew ? "brands.create" : "brands.update");
    const shop = data.shopUrl?.trim();
    data = {
      ...data,
      shopUrl: !shop || /[?&]brand=$/.test(shop) ? `/shop?brand=${data.id}` : shop,
      websiteUrl: data.websiteUrl || null,
    };
    const { dbCreateBrand, dbUpdateBrand } =
      await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    if (isNew) {
      const created = await dbCreateBrand({
        id: data.id,
        name: data.name,
        slug: data.slug ?? null,
        logoUrl: data.logoUrl ?? null,
        tagline: data.tagline ?? null,
        description: data.description ?? null,
        websiteUrl: data.websiteUrl ?? null,
        shopUrl: data.shopUrl!,
        featured: data.featured ?? false,
        isActive: data.isActive ?? true,
        sortOrder: data.sortOrder ?? 0,
        seoTitle: data.seoTitle ?? null,
        seoDescription: data.seoDescription ?? null,
      });
      await writeAuditLog({
        userId: admin.id,
        action: "create",
        resource: "brands",
        resourceId: created.id,
      });
      return { success: true };
    }
    await dbUpdateBrand(data.id, {
      name: data.name,
      slug: data.slug ?? null,
      logoUrl: data.logoUrl ?? null,
      tagline: data.tagline ?? null,
      description: data.description ?? null,
      websiteUrl: data.websiteUrl ?? null,
      shopUrl: data.shopUrl!,
      featured: data.featured ?? false,
      isActive: data.isActive ?? true,
      sortOrder: data.sortOrder ?? 0,
      seoTitle: data.seoTitle ?? null,
      seoDescription: data.seoDescription ?? null,
    });
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "brands",
      resourceId: data.id,
    });
    return { success: true };
  });

export const archiveBrand = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "brands.delete");
    const { dbArchiveBrand } = await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await dbArchiveBrand(id);
    await writeAuditLog({ userId: admin.id, action: "delete", resource: "brands", resourceId: id });
    return { success: true };
  });

/** Star on the list: show / hide a brand in the homepage "Popular Brands" strip. */
export const setBrandFeatured = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), featured: z.boolean() }))
  .handler(async ({ data: { id, featured } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "brands.update");
    const { dbUpdateBrand } = await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await dbUpdateBrand(id, { featured });
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "brands",
      resourceId: id,
      newValue: { featured },
    });
    return { success: true };
  });

/** Save the display order: position in `ids` becomes the brand's sortOrder. */
export const reorderBrands = createServerFn({ method: "POST" })
  .validator(z.object({ ids: z.array(z.string()).min(1).max(500) }))
  .handler(async ({ data: { ids } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "brands.update");
    const { dbUpdateBrand } = await import("@/lib/db/repositories/catalog-write.repo");
    for (const [i, id] of ids.entries()) {
      await dbUpdateBrand(id, { sortOrder: i + 1 });
    }
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "brands",
      resourceId: "order",
      newValue: { order: ids },
    });
    return { success: true };
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/brands")({
  head: () => ({ meta: [{ title: "Brands — ADS Wholesaler Admin" }] }),
  component: BrandsPage,
});

type BrandRow = Awaited<ReturnType<typeof getBrands>>[number];

function BrandsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [editBrand, setEditBrand] = React.useState<BrandRow | "new" | null>(null);
  const [archiveId, setArchiveId] = React.useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "brands"],
    queryFn: () => getBrands(),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveBrand({ data: { id } }),
    onSuccess: () => {
      toast.success("Brand archived.");
      setArchiveId(null);
      qc.invalidateQueries({ queryKey: ["admin", "brands"] });
    },
  });

  const featuredMutation = useMutation({
    mutationFn: (v: { id: string; featured: boolean }) => setBrandFeatured({ data: v }),
    onSuccess: (_r, v) => {
      toast.success(v.featured ? "Shown on the homepage." : "Removed from the homepage.");
      qc.invalidateQueries({ queryKey: ["admin", "brands"] });
    },
    onError: (e: Error) => toast.error(e.message || "Could not update brand."),
  });

  const reorderMutation = useMutation({
    mutationFn: (ids: string[]) => reorderBrands({ data: { ids } }),
    onMutate: async (ids) => {
      // Move rows instantly; the server confirms in the background.
      await qc.cancelQueries({ queryKey: ["admin", "brands"] });
      const prev = qc.getQueryData<BrandRow[]>(["admin", "brands"]);
      if (prev) {
        const byId = new Map(prev.map((b) => [b.id, b]));
        qc.setQueryData(
          ["admin", "brands"],
          ids.map((id, i) => ({ ...byId.get(id)!, sortOrder: i + 1 })),
        );
      }
      return { prev };
    },
    onError: (e: Error, _ids, ctx) => {
      if (ctx?.prev) qc.setQueryData(["admin", "brands"], ctx.prev);
      toast.error(e.message || "Could not save the order.");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["admin", "brands"] }),
  });

  const move = (id: string, dir: -1 | 1) => {
    const ids = (data ?? []).map((b) => b.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    reorderMutation.mutate(ids);
  };

  const filtered = (data ?? []).filter(
    (b) => !search || b.name.toLowerCase().includes(search.toLowerCase()) || b.id.includes(search),
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Brands"
        description={`${data?.length ?? 0} brands · ${
          (data ?? []).filter((b) => b.featured).length
        } on the homepage. Use "Show on homepage" to add a brand to Popular Brands, and the arrows to set the order.`}
        action={
          <button
            onClick={() => setEditBrand("new")}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
          >
            <Plus className="size-4" /> Add Brand
          </button>
        }
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
        <input
          type="search"
          placeholder="Search brands…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {isLoading ? (
          <div className="p-4">
            <AdminTableSkeleton rows={8} cols={5} />
          </div>
        ) : filtered.length === 0 ? (
          <AdminEmptyState title="No brands" description="Add your first brand." icon={Award} />
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((brand) => {
              const pos = (data ?? []).findIndex((b) => b.id === brand.id);
              const last = (data?.length ?? 0) - 1;
              return (
                <li
                  key={brand.id}
                  className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/20 sm:flex-nowrap"
                >
                  {/* Position + up / down (disabled while searching) */}
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="w-5 text-center text-xs font-bold tabular-nums text-muted-foreground">
                      {pos + 1}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() => move(brand.id, -1)}
                        disabled={pos <= 0 || !!search || reorderMutation.isPending}
                        aria-label={`Move ${brand.name} up`}
                        className="rounded border border-border p-0.5 hover:bg-accent disabled:opacity-30"
                      >
                        <ArrowUp className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(brand.id, 1)}
                        disabled={pos >= last || !!search || reorderMutation.isPending}
                        aria-label={`Move ${brand.name} down`}
                        className="rounded border border-border p-0.5 hover:bg-accent disabled:opacity-30"
                      >
                        <ArrowDown className="size-3" />
                      </button>
                    </div>
                  </div>

                  {/* Logo */}
                  <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white">
                    {brand.logoUrl ? (
                      <img
                        src={imgUrl(brand.logoUrl, 96)}
                        alt={brand.name}
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      <span className="text-lg font-extrabold text-primary">
                        {brand.name.charAt(0)}
                      </span>
                    )}
                  </div>

                  {/* Name */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{brand.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      <span className="font-mono">{brand.id}</span>
                      {brand.tagline ? ` · ${brand.tagline}` : ""}
                    </p>
                  </div>

                  {/* Homepage toggle */}
                  <button
                    type="button"
                    onClick={() =>
                      featuredMutation.mutate({ id: brand.id, featured: !brand.featured })
                    }
                    disabled={featuredMutation.isPending}
                    aria-pressed={brand.featured}
                    className={cn(
                      "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50",
                      brand.featured
                        ? "border-warning/40 bg-warning/10 text-warning"
                        : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    <Star className={cn("size-3.5", brand.featured && "fill-warning")} />
                    {brand.featured ? "On homepage" : "Show on homepage"}
                  </button>

                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0 text-[10px]",
                      brand.isActive
                        ? "border-success/30 bg-success/8 text-success"
                        : "text-muted-foreground",
                    )}
                  >
                    {brand.isActive ? "Active" : "Inactive"}
                  </Badge>

                  <div className="flex shrink-0 gap-1.5">
                    <button
                      onClick={() => setEditBrand(brand)}
                      aria-label={`Edit ${brand.name}`}
                      className="rounded-lg border border-border p-2 transition-colors hover:bg-accent"
                    >
                      <Pencil className="size-3.5 text-muted-foreground" />
                    </button>
                    <button
                      onClick={() => setArchiveId(brand.id)}
                      aria-label={`Archive ${brand.name}`}
                      className="rounded-lg border border-border p-2 transition-colors hover:bg-destructive/10"
                    >
                      <Archive className="size-3.5 text-muted-foreground" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={!!archiveId}
        onOpenChange={(v) => !v && setArchiveId(null)}
        title="Archive brand"
        description="This brand will be hidden from the storefront."
        confirmLabel="Archive"
        onConfirm={() => archiveId && archiveMutation.mutate(archiveId)}
        isPending={archiveMutation.isPending}
      />

      <BrandSheet
        brand={editBrand}
        onClose={() => setEditBrand(null)}
        onSaved={() => {
          setEditBrand(null);
          qc.invalidateQueries({ queryKey: ["admin", "brands"] });
        }}
      />
    </div>
  );
}

// ─── Brand form sheet ─────────────────────────────────────────────────────────

function BrandSheet({
  brand,
  onClose,
  onSaved,
}: {
  brand: BrandRow | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = brand === "new";
  const existing = brand !== "new" ? brand : null;

  const form = useForm<BrandValues>({
    resolver: zodResolver(brandSchema),
    defaultValues: {
      id: existing?.id ?? "",
      name: existing?.name ?? "",
      logoUrl: existing?.logoUrl ?? null,
      tagline: existing?.tagline ?? null,
      description: existing?.description ?? null,
      websiteUrl: existing?.websiteUrl ?? null,
      shopUrl: existing?.shopUrl ?? "",
      featured: existing?.featured ?? true,
      isActive: existing?.isActive ?? true,
      sortOrder: existing?.sortOrder ?? 0,
    },
  });

  React.useEffect(() => {
    if (brand === "new")
      form.reset({
        id: "",
        name: "",
        logoUrl: null,
        tagline: null,
        shopUrl: "",
        featured: true,
        isActive: true,
        sortOrder: 0,
      });
    else if (brand)
      form.reset({
        id: brand.id,
        name: brand.name,
        logoUrl: brand.logoUrl ?? null,
        tagline: brand.tagline ?? null,
        description: brand.description ?? null,
        websiteUrl: brand.websiteUrl ?? null,
        shopUrl: brand.shopUrl,
        featured: brand.featured,
        isActive: brand.isActive,
        sortOrder: brand.sortOrder ?? 0,
        seoTitle: brand.seoTitle ?? null,
        seoDescription: brand.seoDescription ?? null,
      });
  }, [brand]);

  const mutation = useMutation({
    mutationFn: (values: BrandValues) => saveBrand({ data: { isNew, data: values } }),
    onSuccess: () => {
      toast.success(isNew ? "Brand created." : "Brand updated.");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to save brand."),
  });

  const logoUrl = form.watch("logoUrl");
  const watchName = form.watch("name");
  const watchId = form.watch("id");

  // New brand: derive the slug from the name until the admin edits it.
  React.useEffect(() => {
    if (!isNew || form.formState.dirtyFields.id) return;
    const slug = (watchName ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    form.setValue("id", slug, { shouldValidate: !!slug });
  }, [watchName, isNew]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet open={brand !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-5">
          <SheetTitle>{isNew ? "New Brand" : "Edit Brand"}</SheetTitle>
        </SheetHeader>

        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <Field label="Brand ID / slug *" error={form.formState.errors.id?.message}>
            <input
              {...form.register("id")}
              placeholder="havells"
              className={inputCls(!!form.formState.errors.id)}
              readOnly={!isNew}
            />
          </Field>
          <Field label="Brand name *" error={form.formState.errors.name?.message}>
            <input
              {...form.register("name")}
              placeholder="Havells"
              className={inputCls(!!form.formState.errors.name)}
            />
          </Field>
          <MediaPicker
            label="Logo"
            value={logoUrl ?? null}
            onChange={(url) => form.setValue("logoUrl", url)}
          />
          <Field label="Tagline">
            <input
              {...form.register("tagline")}
              placeholder="Wires & Electrical"
              className={inputCls(false)}
            />
          </Field>
          <Field label="Description">
            <textarea
              {...form.register("description")}
              rows={3}
              className={inputCls(false) + " resize-none"}
            />
          </Field>
          <Field label="Website URL" error={form.formState.errors.websiteUrl?.message}>
            <input
              {...form.register("websiteUrl")}
              placeholder="https://havells.com"
              className={inputCls(!!form.formState.errors.websiteUrl)}
            />
          </Field>
          <Field label="Shop link" error={form.formState.errors.shopUrl?.message}>
            <input
              {...form.register("shopUrl")}
              placeholder={`/shop?brand=${watchId || "brand-slug"}`}
              className={inputCls(!!form.formState.errors.shopUrl)}
            />
            <p className="text-xs text-muted-foreground">
              Leave blank to link to this brand's products automatically.
            </p>
          </Field>
          <div className="space-y-2 rounded-lg border border-border p-3">
            <label className="flex items-start gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                {...form.register("isActive")}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                <span className="font-medium">Active</span>
                <span className="block text-xs text-muted-foreground">
                  Shown in the shop's brand filter and on product pages.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                {...form.register("featured")}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                <span className="font-medium">Show in “Popular Brands” on the homepage</span>
                <span className="block text-xs text-muted-foreground">
                  Only featured brands appear in the homepage brand strip.
                </span>
              </span>
            </label>
          </div>

          <details className="border border-border rounded-lg">
            <summary className="px-3 py-2.5 text-sm font-semibold cursor-pointer select-none">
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
              className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              {isNew ? "Create" : "Save"}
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
