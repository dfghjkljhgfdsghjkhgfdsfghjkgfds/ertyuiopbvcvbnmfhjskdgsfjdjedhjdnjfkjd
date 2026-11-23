/**
 * PRODUCTS LIST — Battery Mandu Admin (/admin/products)
 * Search, filter by category/brand/status, bulk actions.
 */

import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  Plus,
  Search,
  Filter,
  Package,
  Pencil,
  Archive,
  Eye,
  EyeOff,
  Star,
  StarOff,
  ChevronDown,
  Loader2,
  FileJson,
  Upload,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { ConfirmDialog } from "@/components/admin/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import JSZip from 'jszip';
import { uploadMedia } from '@/lib/admin/media-fn';

// ─── Server functions ─────────────────────────────────────────────────────────

const listProductsSchema = z.object({
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  search: z.string().optional(),
  categoryId: z.string().optional(),
  brandId: z.string().optional(),
  published: z.enum(["true", "false", "all"]).optional(),
  featured: z.enum(["true", "false", "all"]).optional(),
});

export const listProducts = createServerFn({ method: "GET" })
  .validator(listProductsSchema)
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.view");
    const { db } = await import("@/lib/db/client");
    const { products, productCategories, categories, brands } =
      await import("@/lib/db/schema/catalog");
    const { eq, isNull, and, or, ilike, desc, sql } = await import("drizzle-orm");

    const conditions = [isNull(products.deletedAt)];
    if (data.search) {
      conditions.push(
        or(
          ilike(products.name, `%${data.search}%`),
          ilike(products.sku ?? products.id, `%${data.search}%`),
        )!,
      );
    }
    if (data.categoryId) {
      conditions.push(sql`(${products.categoryId} = ${data.categoryId} OR EXISTS (
        SELECT 1 FROM ${productCategories}
        WHERE ${productCategories.productId} = ${products.id}
          AND ${productCategories.categoryId} = ${data.categoryId}
      ))`);
    }
    if (data.brandId) conditions.push(eq(products.brandId, data.brandId));
    if (data.published === "true") conditions.push(eq(products.isPublished, true));
    if (data.published === "false") conditions.push(eq(products.isPublished, false));
    if (data.featured === "true") conditions.push(eq(products.isFeatured, true));

    const where = and(...conditions);
    const offset = (data.page - 1) * data.limit;

    const [rows, countRow] = await Promise.all([
      db
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
          price: products.price,
          compareAtPrice: products.compareAtPrice,
          stockQty: products.stockQty,
          isPublished: products.isPublished,
          isFeatured: products.isFeatured,
          categoryId: products.categoryId,
          brandId: products.brandId,
          badgeTone: products.badgeTone,
          createdAt: products.createdAt,
          categoryLabel: categories.label,
          brandName: brands.name,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .leftJoin(brands, eq(products.brandId, brands.id))
        .where(where)
        .orderBy(desc(products.createdAt))
        .limit(data.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(products)
        .where(where)
        .then((rows) => rows[0]),
    ]);

    return { rows, total: countRow?.count ?? 0, page: data.page, limit: data.limit };
  });

const importDurationUnit = z.enum(["days", "months", "years"]);
const bulkImportProductSchema = z.object({
  id: z.string().trim().min(2).max(500).regex(/^[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?$/).optional(),
  name: z.string().trim().min(1).max(200),
  categoryId: z.string().min(1).optional(),
  categoryName: z.string().trim().min(1).max(80).optional(),
  price: z.coerce.number().positive(),
  sku: z.string().trim().max(80).nullable().optional(),
  brandId: z.string().nullable().optional(),
  subcategoryId: z.string().nullable().optional(),
  shortDescription: z.string().max(300).optional(),
  longDescription: z.string().max(25000000).optional(),
  compareAtPrice: z.coerce.number().min(0).nullable().optional(),
  stockQty: z.coerce.number().int().min(0).nullable().optional(),
  trackInventory: z.boolean().optional(),
  allowBackorder: z.boolean().optional(),
  lowStockThreshold: z.coerce.number().int().min(0).nullable().optional(),
  weightKg: z.coerce.number().min(0).nullable().optional(),
  packageWeightKg: z.coerce.number().min(0).nullable().optional(),
  shippingChargeType: z.enum(["standard", "custom", "free"]).optional(),
  deliveryMode: z.enum(["default", "custom"]).optional(),
  returnMode: z.enum(["inherit", "policy", "custom"]).optional(),
  returnPolicyId: z.string().nullable().optional(),
  returnCustomDays: z.coerce.number().int().min(0).nullable().optional(),
  returnCustomNote: z.string().max(1000).nullable().optional(),
  returnResolution: z.enum(["refund", "exchange", "both"]).optional(),
  warrantyType: z.enum(["none", "seller", "brand", "custom"]).optional(),
  warrantyDuration: z.coerce.number().int().min(0).nullable().optional(),
  warrantyUnit: importDurationUnit.nullable().optional(),
  warrantyTerms: z.string().max(2000).nullable().optional(),
  guaranteeType: z.enum(["none", "available", "custom"]).optional(),
  guaranteeDuration: z.coerce.number().int().min(0).nullable().optional(),
  guaranteeUnit: importDurationUnit.nullable().optional(),
  guaranteeTerms: z.string().max(2000).nullable().optional(),
  expiryMode: z.enum(["none", "fixed", "shelf_life"]).optional(),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  shelfLifeValue: z.coerce.number().int().min(0).nullable().optional(),
  shelfLifeUnit: importDurationUnit.nullable().optional(),
  showExpiry: z.boolean().optional(),
  badgeTone: z.enum(["sale", "new", "off", "hot", "custom"]).nullable().optional(),
  badgeLabel: z.string().max(30).nullable().optional(),
  badgeColor: z.string().regex(/^#[0-9a-f]{6}$/i).nullable().optional(),
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  imageUrl: z.string().url().nullable().optional(),
  galleryImageUrls: z.array(z.string().url()).max(20).optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  seoTitle: z.string().max(80).nullable().optional(),
  seoDescription: z.string().max(200).nullable().optional(),
  seoKeywords: z.string().max(300).nullable().optional(),
  specifications: z.array(z.object({
    groupName: z.string().trim().min(1).max(80).optional(),
    label: z.string().trim().min(1).max(120),
    value: z.string().trim().min(1).max(1000),
  })).max(300).optional(),
});

export const bulkImportProducts = createServerFn({ method: "POST" })
  .validator(z.object({
    products: z.array(bulkImportProductSchema).min(1).max(200),
    publish: z.boolean(),
  }))
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.create");
    const slug = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const { dbCreateProduct, dbAddProductImage, dbUpsertProductSpecifications, dbCreateCategory } =
      await import("@/lib/db/repositories/catalog-write.repo");
    const { db } = await import("@/lib/db/client");
    const { categories } = await import("@/lib/db/schema/catalog");
    const { isNull } = await import("drizzle-orm");
    const categoryRows = await db.select({ id: categories.id, slug: categories.slug, label: categories.label }).from(categories).where(isNull(categories.deletedAt));
    const categoryByKey = new Map<string, string>();
    for (const category of categoryRows) {
      categoryByKey.set(category.id.toLowerCase(), category.id);
      categoryByKey.set(category.slug.toLowerCase(), category.id);
      categoryByKey.set(slug(category.label), category.id);
    }
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    const created: string[] = [];
    const failed: Array<{ index: number; name: string; error: string }> = [];
    const usedIds = new Set<string>();

    for (let index = 0; index < data.products.length; index++) {
      const item = data.products[index]!;
      const id = item.id || slug(item.name);
      try {
        const rawCategory = item.categoryId?.trim() || item.categoryName?.trim() || "";
        const placeholderMatch = rawCategory.match(/^replace-with-(.+)-category-id$/i);
        const categoryKey = slug(placeholderMatch?.[1] || rawCategory);
        let resolvedCategoryId = categoryByKey.get(rawCategory.toLowerCase()) || categoryByKey.get(categoryKey);
        if (!resolvedCategoryId && placeholderMatch && categoryKey) {
          const label = categoryKey.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
          const createdCategory = await dbCreateCategory({ slug: categoryKey, label, icon: "other", navOrder: 50, isActive: true });
          resolvedCategoryId = createdCategory.id;
          categoryByKey.set(categoryKey, createdCategory.id);
        }
        if (!resolvedCategoryId) {
          throw new Error(`Category "${rawCategory || "missing"}" was not found. Use a category ID, slug, label, or placeholder like replace-with-online-ups-category-id.`);
        }
        if (!id) throw new Error("Could not generate a product ID from the name.");
        if (usedIds.has(id)) throw new Error(`Duplicate product ID in JSON: ${id}`);
        usedIds.add(id);
        if (item.compareAtPrice != null && item.compareAtPrice > 0 && item.compareAtPrice < item.price) {
          throw new Error("compareAtPrice must be greater than or equal to price.");
        }
        if (item.warrantyType && item.warrantyType !== "none" && (!item.warrantyDuration || !item.warrantyUnit)) {
          throw new Error("Warranty duration and unit are required when warranty is enabled.");
        }
        if (item.guaranteeType && item.guaranteeType !== "none" && (!item.guaranteeDuration || !item.guaranteeUnit)) {
          throw new Error("Guarantee duration and unit are required when guarantee is enabled.");
        }
        if (item.expiryMode === "fixed" && !item.expiryDate) throw new Error("expiryDate is required for fixed expiry.");
        if (item.expiryMode === "shelf_life" && (!item.shelfLifeValue || !item.shelfLifeUnit)) throw new Error("Shelf life value and unit are required.");
        const discountPercent = item.compareAtPrice && item.compareAtPrice > item.price
          ? Math.round(((item.compareAtPrice - item.price) / item.compareAtPrice) * 100)
          : null;
        const product = await dbCreateProduct({
          id,
          name: item.name,
          categoryId: resolvedCategoryId,
          brandId: item.brandId || null,
          subcategoryId: item.subcategoryId || null,
          sku: item.sku || null,
          shortDescription: item.shortDescription || "",
          longDescription: item.longDescription || "",
          price: item.price,
          compareAtPrice: item.compareAtPrice ?? null,
          discountPercent,
          stockQty: item.stockQty ?? null,
          trackInventory: item.trackInventory ?? true,
          weightKg: item.weightKg ?? null,
          packageWeightKg: item.packageWeightKg ?? null,
          badgeTone: item.badgeTone ?? null,
          badgeLabel: item.badgeLabel ?? null,
          badgeColor: item.badgeColor ?? null,
          // One confirmed status applies to the complete imported batch.
          isPublished: data.publish,
          isFeatured: item.isFeatured ?? false,
          tags: item.tags ?? [],
          seoTitle: item.seoTitle?.trim() || `${item.name} Price in Nepal`,
          seoDescription: item.seoDescription?.trim() ||
            `Buy ${item.name} online in Nepal. Check current price, specifications, availability and delivery options.`,
          seoKeywords: item.seoKeywords?.trim() ||
            `${item.name}, ${item.name} price in Nepal, buy ${item.name} online Nepal`,
          freeShipping: item.shippingChargeType === "free",
          fulfilment: {
            shippingChargeType: item.shippingChargeType ?? "standard",
            deliveryMode: item.deliveryMode ?? "default",
            allowBackorder: item.allowBackorder ?? false,
            lowStockThreshold: item.lowStockThreshold ?? null,
            returnMode: item.returnMode ?? "inherit",
            returnPolicyId: item.returnPolicyId ?? null,
            returnCustomDays: item.returnCustomDays ?? null,
            returnCustomNote: item.returnCustomNote ?? null,
            returnResolution: item.returnResolution ?? "both",
            warrantyType: item.warrantyType ?? "none",
            warrantyDuration: item.warrantyType && item.warrantyType !== "none" && item.warrantyDuration ? item.warrantyDuration : null,
            warrantyUnit: item.warrantyType && item.warrantyType !== "none" ? (item.warrantyUnit ?? null) : null,
            warrantyTerms: item.warrantyType && item.warrantyType !== "none" ? (item.warrantyTerms ?? null) : null,
            guaranteeType: item.guaranteeType ?? "none",
            guaranteeDuration: item.guaranteeType && item.guaranteeType !== "none" && item.guaranteeDuration ? item.guaranteeDuration : null,
            guaranteeUnit: item.guaranteeType && item.guaranteeType !== "none" ? (item.guaranteeUnit ?? null) : null,
            guaranteeTerms: item.guaranteeType && item.guaranteeType !== "none" ? (item.guaranteeTerms ?? null) : null,
            expiryMode: item.expiryMode ?? "none",
            expiryDate: item.expiryMode === "fixed" ? (item.expiryDate ?? null) : null,
            shelfLifeValue: item.expiryMode === "shelf_life" && item.shelfLifeValue ? item.shelfLifeValue : null,
            shelfLifeUnit: item.expiryMode === "shelf_life" ? (item.shelfLifeUnit ?? null) : null,
            showExpiry: item.showExpiry ?? true,
          },
        });
        if (item.specifications?.length) {
          await dbUpsertProductSpecifications(product.id, item.specifications.map((spec) => ({
            groupName: spec.groupName || "General",
            label: spec.label,
            value: spec.value,
          })));
        }
        const images = [item.imageUrl, ...(item.galleryImageUrls ?? [])].filter((url): url is string => Boolean(url));
        for (let imageIndex = 0; imageIndex < images.length; imageIndex++) {
          await dbAddProductImage({ productId: product.id, url: images[imageIndex]!, alt: item.name, isPrimary: imageIndex === 0, sortOrder: imageIndex });
        }
        created.push(product.id);
        await writeAuditLog({ userId: admin.id, action: "create", resource: "products", resourceId: product.id, newValue: { bulkJsonImport: true } });
      } catch (error) {
        failed.push({ index, name: item.name, error: error instanceof Error ? error.message : "Import failed" });
      }
    }
    const { invalidateCache } = await import("@/lib/server-cache");
    if (created.length) invalidateCache("sf:");
    return { created, failed };
  });

export const bulkProductAction = createServerFn({ method: "POST" })
  .validator(
    z.object({
      ids: z.array(z.string()),
      action: z.enum(["publish", "unpublish", "feature", "unfeature", "archive"]),
    }),
  )
  .handler(async ({ data: { ids, action } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, action === "archive" ? "products.delete" : "products.publish");
    const { dbBulkPublishProducts, dbBulkArchiveProducts, dbBulkFeatureProducts } =
      await import("@/lib/db/repositories/catalog-write.repo");
    if (action === "publish") await dbBulkPublishProducts(ids, true);
    else if (action === "unpublish") await dbBulkPublishProducts(ids, false);
    else if (action === "feature") await dbBulkFeatureProducts(ids, true);
    else if (action === "unfeature") await dbBulkFeatureProducts(ids, false);
    else if (action === "archive") await dbBulkArchiveProducts(ids);
    return { success: true, count: ids.length };
  });

export const getSectionOptions = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("@/lib/admin/auth.server");
  await requireAdmin();
  const { db } = await import("@/lib/db/client");
  const { featuredSections } = await import("@/lib/db/schema/homepage");
  const { isNull, asc } = await import("drizzle-orm");
  return db
    .select({ id: featuredSections.id, heading: featuredSections.heading })
    .from(featuredSections)
    .where(isNull(featuredSections.deletedAt))
    .orderBy(asc(featuredSections.sortOrder));
});

export const getProductCategoryOptions = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("@/lib/admin/auth.server");
  await requireAdmin();
  const { db } = await import("@/lib/db/client");
  const { categories } = await import("@/lib/db/schema/catalog");
  const { isNull, asc } = await import("drizzle-orm");

  return db
    .select({ id: categories.id, label: categories.label })
    .from(categories)
    .where(isNull(categories.deletedAt))
    .orderBy(asc(categories.navOrder), asc(categories.label));
});

export const addProductsToSection = createServerFn({ method: "POST" })
  .validator(z.object({ sectionId: z.string(), ids: z.array(z.string()).min(1).max(200) }))
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.update");
    const { dbAddProductsToSection } = await import("@/lib/db/repositories/catalog-write.repo");
    await dbAddProductsToSection(data.sectionId, data.ids);
    const { invalidateCache } = await import("@/lib/server-cache");
    invalidateCache("sf:");
    return { success: true };
  });

// ─── Route ────────────────────────────────────────────────────────────────────

const searchSchema = z.object({
  page: z.coerce.number().default(1),
  q: z.string().optional(),
  cat: z.string().optional(),
  brand: z.string().optional(),
  status: z.enum(["all", "published", "draft"]).optional(),
});

export const Route = createFileRoute("/admin/products/")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Products — Battery Mandu Admin" }] }),
  component: ProductsPage,
});

function ProductsPage() {
  const qc = useQueryClient();
  const routeSearch = Route.useSearch();
  const navigate = Route.useNavigate();

  const [page, setPage] = React.useState(routeSearch.page ?? 1);
  const [search, setSearch] = React.useState(routeSearch.q ?? "");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [archiveId, setArchiveId] = React.useState<string | null>(null);
  const [jsonImportOpen, setJsonImportOpen] = React.useState(false);
  const LIMIT = 20;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "products", page, search, routeSearch.status, routeSearch.cat],
    queryFn: () =>
      listProducts({
        data: {
          page,
          limit: LIMIT,
          search: search || undefined,
          categoryId: routeSearch.cat || undefined,
          published:
            routeSearch.status === "published"
              ? "true"
              : routeSearch.status === "draft"
                ? "false"
                : undefined,
        },
      }),
    staleTime: 30_000,
  });

  const { data: categoryOptions } = useQuery({
    queryKey: ["admin", "product-category-options"],
    queryFn: () => getProductCategoryOptions(),
    staleTime: 60_000,
  });

  const { data: sectionOptions } = useQuery({
    queryKey: ["admin", "section-options"],
    queryFn: () => getSectionOptions(),
    staleTime: 60_000,
  });
  const sectionMutation = useMutation({
    mutationFn: (v: { sectionId: string; ids: string[] }) => addProductsToSection({ data: v }),
    onSuccess: (_, v) => {
      const name = sectionOptions?.find((x) => x.id === v.sectionId)?.heading ?? "section";
      toast.success(`${v.ids.length} product(s) pinned to “${name}”.`);
      qc.invalidateQueries({ queryKey: ["admin", "homepage-sections"] });
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update section."),
  });

  const bulkMutation = useMutation({
    mutationFn: ({
      ids,
      action,
    }: {
      ids: string[];
      action: Parameters<typeof bulkProductAction>[0]["data"]["action"];
    }) => bulkProductAction({ data: { ids, action } }),
    onSuccess: (result) => {
      toast.success(`${result.count} product(s) updated.`);
      setSelected(new Set());
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
    },
    onError: () => toast.error("Bulk action failed."),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => bulkProductAction({ data: { ids: [id], action: "archive" } }),
    onSuccess: () => {
      toast.success("Product archived.");
      setArchiveId(null);
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
    },
  });

  function toggleSelect(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });
  }

  function toggleAll() {
    if (selected.size === data?.rows.length) setSelected(new Set());
    else setSelected(new Set(data?.rows.map((r) => r.id) ?? []));
  }

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Products"
        description={`${data?.total ?? 0} products`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setJsonImportOpen(true)} className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-accent">
              <FileJson className="size-4" /> Import content
            </button>
            <Link to="/admin/products/$id" params={{ id: "new" }} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition-colors">
              <Plus className="size-4" /> Add Product
            </Link>
          </div>
        }
      />

      {jsonImportOpen && (
        <JsonProductImportDialog
          onClose={() => setJsonImportOpen(false)}
          onImported={() => qc.invalidateQueries({ queryKey: ["admin", "products"] })}
        />
      )}

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search products or SKU…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="relative min-w-44">
          <Filter className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <select
            value={routeSearch.cat ?? ""}
            onChange={(e) => {
              setPage(1);
              navigate({ search: { ...routeSearch, cat: e.target.value || undefined, page: 1 } });
            }}
            className="w-full appearance-none rounded-lg border border-border bg-background py-2 pl-9 pr-8 text-sm text-foreground outline-none transition-colors hover:bg-accent focus:ring-2 focus:ring-ring"
            aria-label="Filter products by category"
          >
            <option value="">All categories</option>
            {(categoryOptions ?? []).map((category) => (
              <option key={category.id} value={category.id}>{category.label}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>

        {/* Status filter pills */}
        {(["all", "published", "draft"] as const).map((s) => (
          <button
            key={s}
            onClick={() => navigate({ search: { ...routeSearch, status: s, page: 1 } })}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              (routeSearch.status ?? "all") === s
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:bg-accent",
            )}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5">
          <span className="text-sm font-medium text-foreground">{selected.size} selected</span>
          <div className="flex gap-1.5 ml-2">
            {(
              [
                { label: "Publish", action: "publish" as const, icon: Eye },
                { label: "Unpublish", action: "unpublish" as const, icon: EyeOff },
                { label: "Feature", action: "feature" as const, icon: Star },
                { label: "Unfeature", action: "unfeature" as const, icon: StarOff },
                { label: "Archive", action: "archive" as const, icon: Archive },
              ] as const
            ).map(({ label, action, icon: Icon }) => (
              <button
                key={action}
                onClick={() =>
                  action === "archive"
                    ? setArchiveId(`bulk:${Array.from(selected).join(",")}`)
                    : bulkMutation.mutate({ ids: Array.from(selected), action })
                }
                disabled={bulkMutation.isPending}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-60 transition-colors",
                  action === "archive" &&
                    "hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30",
                )}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
            <select
              value=""
              disabled={sectionMutation.isPending}
              onChange={(e) => {
                if (e.target.value) {
                  sectionMutation.mutate({ sectionId: e.target.value, ids: Array.from(selected) });
                }
              }}
              className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs font-medium"
              aria-label="Add selected products to a homepage section"
            >
              <option value="">+ Add to homepage section…</option>
              {(sectionOptions ?? []).map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.heading}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      {/* Table */}
      {/* Scrolls sideways on phones instead of cutting off columns */}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-[32px_auto_1fr_100px_80px_80px_80px_100px] gap-3 px-4 py-2.5 border-b border-border bg-muted/40 items-center">
            <input
              type="checkbox"
              checked={selected.size > 0 && selected.size === data?.rows.length}
              onChange={toggleAll}
              className="rounded"
            />
            {["Image", "Product", "Price", "Stock", "Published", "Featured", "Actions"].map((h) => (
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
              <AdminTableSkeleton rows={8} cols={7} />
            </div>
          ) : !data || data.rows.length === 0 ? (
            <AdminEmptyState
              title="No products found"
              description="Add your first product or adjust your filters."
              icon={Package}
              action={
                <Link
                  to="/admin/products/$id"
                  params={{ id: "new" }}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                >
                  Add Product
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-border">
              {data.rows.map((p) => {
                const discount =
                  p.compareAtPrice && p.compareAtPrice > p.price
                    ? Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100)
                    : null;

                return (
                  <div
                    key={p.id}
                    className={cn(
                      "grid grid-cols-[32px_auto_1fr_100px_80px_80px_80px_100px] gap-3 px-4 py-3 items-center hover:bg-accent/20 transition-colors",
                      selected.has(p.id) && "bg-primary/5",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(p.id)}
                      onChange={() => toggleSelect(p.id)}
                      className="rounded"
                    />

                    {/* Image placeholder */}
                    <div className="size-10 rounded-lg bg-muted/30 flex items-center justify-center shrink-0 border border-border overflow-hidden">
                      <Package className="size-4 text-muted-foreground" />
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {p.sku && <span className="font-mono mr-2">{p.sku}</span>}
                        {p.categoryLabel} {p.brandName && `· ${p.brandName}`}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-price tabular-nums">
                        {formatPrice(p.price, storeConfig)}
                      </p>
                      {p.compareAtPrice && (
                        <p className="text-xs text-compare line-through tabular-nums">
                          {formatPrice(p.compareAtPrice, storeConfig)}
                        </p>
                      )}
                      {discount && (
                        <span className="text-[10px] font-bold text-sale">-{discount}%</span>
                      )}
                    </div>

                    <p
                      className={cn(
                        "text-sm tabular-nums px-2 py-1 rounded",
                        p.stockQty === 0
                          ? "text-destructive font-semibold bg-destructive/10 border border-destructive/30"
                          : (p.stockQty ?? 0) <= 5
                            ? "text-warning font-semibold bg-warning/10 border border-warning/30"
                            : "text-foreground",
                      )}
                    >
                      {p.stockQty ?? "∞"}
                    </p>

                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] w-fit",
                        p.isPublished
                          ? "text-success border-success/30 bg-success/8"
                          : "text-muted-foreground",
                      )}
                    >
                      {p.isPublished ? "Live" : "Draft"}
                    </Badge>

                    {p.isFeatured ? (
                      <Star className="size-4 text-warning fill-warning" />
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}

                    <div className="flex gap-1.5">
                      <Link
                        to={`/admin/products/$id`}
                        params={{ id: p.id }}
                        className="rounded-lg border border-border p-1.5 hover:bg-accent transition-colors"
                      >
                        <Pencil className="size-3.5 text-muted-foreground" />
                      </Link>
                      <button
                        onClick={() => setArchiveId(p.id)}
                        className="rounded-lg border border-border p-1.5 hover:bg-destructive/10 transition-colors"
                      >
                        <Archive className="size-3.5 text-muted-foreground" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, data?.total ?? 0)} of{" "}
            {data?.total ?? 0}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= totalPages}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Archive confirm */}
      <ConfirmDialog
        open={!!archiveId}
        onOpenChange={(v) => !v && setArchiveId(null)}
        title="Archive product(s)"
        description="Selected products will be unpublished and hidden from the storefront."
        confirmLabel="Archive"
        onConfirm={() => {
          if (!archiveId) return;
          const ids = archiveId.startsWith("bulk:") ? archiveId.slice(5).split(",") : [archiveId];
          bulkMutation.mutate({ ids, action: "archive" });
          setArchiveId(null);
        }}
        isPending={archiveMutation.isPending || bulkMutation.isPending}
      />
    </div>
  );
}


const PRODUCT_JSON_EXAMPLE = JSON.stringify([
  {
    name: "12W LED Bulb",
    id: "12w-led-bulb",
    categoryName: "LED Lights",
    brandId: null,
    sku: "LED-12W-001",
    price: 299,
    compareAtPrice: 350,
    stockQty: 50,
    shortDescription: "Energy efficient LED bulb",
    longDescription: "Bright, efficient and suitable for everyday use.",
    tags: ["led", "bulb", "lighting"],
    warrantyType: "brand",
    warrantyDuration: 1,
    warrantyUnit: "years",
    warrantyTerms: "Replacement against manufacturing defects.",
    guaranteeType: "available",
    guaranteeDuration: 6,
    guaranteeUnit: "months",
    guaranteeTerms: "Performance guarantee under normal use.",
    shippingChargeType: "standard",
    deliveryMode: "default",
    returnMode: "inherit",
    returnResolution: "both",
    seoTitle: "12W LED Bulb Price in Nepal",
    seoDescription: "Buy energy-efficient 12W LED bulb online in Nepal.",
    seoKeywords: "12w led bulb, led light nepal, energy saving bulb",
    specifications: [
      { groupName: "General", label: "Power", value: "12W" },
      { groupName: "General", label: "Base", value: "B22" },
      { groupName: "Performance", label: "Colour Temperature", value: "6500K" }
    ],
    isPublished: false
  }
], null, 2);

function JsonProductImportDialog({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [json, setJson] = React.useState(PRODUCT_JSON_EXAMPLE);
  const [zipFile, setZipFile] = React.useState<File | null>(null);
  const [progress, setProgress] = React.useState('');
  const [confirmImport, setConfirmImport] = React.useState(false);
  const [result, setResult] = React.useState<{ created: string[]; failed: Array<{ index: number; name: string; error: string }> } | null>(null);
  const mutation = useMutation({
    mutationFn: async (publish: boolean) => {
      let parsed: unknown;
      try { parsed = JSON.parse(json); } catch { throw new Error("Invalid JSON. Please check commas, quotes, and brackets."); }
      let products = Array.isArray(parsed) ? parsed : (parsed as { products?: unknown })?.products;
      if (!Array.isArray(products)) throw new Error('JSON must be an array, or an object containing a "products" array.');
      if (zipFile) {
        const zip = await JSZip.loadAsync(zipFile);
        const imageEntries = Object.values(zip.files).filter((entry) =>
          !entry.dir && /^images\//i.test(entry.name) && /\.(?:jpe?g|png|webp|avif|gif)$/i.test(entry.name),
        );
        products = await Promise.all(products.map(async (rawProduct, productIndex) => {
          const product = rawProduct as Record<string, unknown>;
          const productId = typeof product.id === 'string' ? product.id.trim() : '';
          if (!productId) return product;
          const matching = imageEntries
            .filter((entry) => entry.name.toLowerCase().startsWith(`images/${productId.toLowerCase()}/`))
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
          if (!matching.length) return product;
          const urls: string[] = [];
          for (let imageIndex = 0; imageIndex < matching.length; imageIndex++) {
            const entry = matching[imageIndex]!;
            setProgress(`Uploading image ${imageIndex + 1}/${matching.length} for product ${productIndex + 1}/${products.length}`);
            const extension = entry.name.split('.').pop()?.toLowerCase();
            const mimeType = extension === 'png' ? 'image/png'
              : extension === 'webp' ? 'image/webp'
              : extension === 'avif' ? 'image/avif'
              : extension === 'gif' ? 'image/gif'
              : 'image/jpeg';
            const uploaded = await uploadMedia({ data: {
              filename: entry.name.split('/').pop() || `${productId}-${imageIndex + 1}.${extension || 'jpg'}`,
              mimeType,
              base64: await entry.async('base64'),
              altText: typeof product.name === 'string' ? product.name : productId,
            } });
            if (!uploaded.success) throw new Error(`Image upload failed for ${productId}: ${uploaded.error}`);
            urls.push(uploaded.file.url);
          }
          return { ...product, imageUrl: urls[0], galleryImageUrls: urls.slice(1) };
        }));
      }
      setProgress('Creating products...');
      return bulkImportProducts({ data: { products, publish } });
    },
    onSuccess: (data) => {
      setConfirmImport(false);
      setProgress('');
      setResult(data);
      if (data.created.length) { toast.success(`${data.created.length} product(s) imported.`); onImported(); }
      if (data.failed.length) toast.error(`${data.failed.length} product(s) could not be imported.`);
    },
    onError: (error: Error) => { setProgress(''); toast.error(error.message || "Content import failed."); },
  });

  async function loadFile(file?: File) {
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.zip')) {
      try {
        const zip = await JSZip.loadAsync(file);
        const jsonEntry = Object.values(zip.files).find((entry) => !entry.dir && /(^|\/)products\.json$/i.test(entry.name));
        if (!jsonEntry) throw new Error('ZIP must contain products.json.');
        setJson(await jsonEntry.async('string'));
        setZipFile(file);
        setResult(null);
        toast.success('ZIP loaded. Product images will upload automatically.');
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Could not read ZIP file.');
      }
      return;
    }
    if (!file.name.toLowerCase().endsWith('.json')) { toast.error('Please choose a .json or .zip file.'); return; }
    setZipFile(null);
    const reader = new FileReader();
    reader.onload = () => { setJson(String(reader.result ?? "")); setResult(null); };
    reader.readAsText(file);
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Import products from JSON">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl">
        <div className="flex items-start justify-between border-b border-border p-5">
          <div><h2 className="text-lg font-bold text-foreground">Import content</h2><p className="mt-1 text-sm text-muted-foreground">Import JSON, or a ZIP containing products.json and images/&lt;product-id&gt;/ folders.</p></div>
          <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-lg hover:bg-accent" aria-label="Close"><X className="size-5" /></button>
        </div>
        <div className="space-y-4 overflow-y-auto p-5">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-3 text-sm font-semibold hover:bg-accent">
            <Upload className="size-4" /> Choose JSON or ZIP file
            <input type="file" accept="application/json,.json,application/zip,.zip" className="sr-only" onChange={(event) => void loadFile(event.target.files?.[0])} />
          </label>
          {zipFile && <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">ZIP selected: <strong className="text-foreground">{zipFile.name}</strong>. Images will be matched by product ID.</p>}
          <div><div className="mb-1.5 flex items-center justify-between"><label htmlFor="product-json" className="text-sm font-semibold">JSON data</label><span className="text-xs text-muted-foreground">Required: name, categoryId/categoryName, price</span></div>
            <textarea id="product-json" value={json} onChange={(event) => { setJson(event.target.value); setResult(null); }} spellCheck={false} className="min-h-[300px] w-full resize-y rounded-lg border border-border bg-background p-3 font-mono text-xs leading-5 outline-none focus:ring-2 focus:ring-ring" />
          </div>
          {result && <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm"><p className="font-semibold text-foreground">Created: {result.created.length} &nbsp; Failed: {result.failed.length}</p>{result.failed.length > 0 && <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-destructive">{result.failed.map((item) => <li key={`${item.index}-${item.name}`}>Row {item.index + 1} ({item.name}): {item.error}</li>)}</ul>}</div>}
          {progress && <p className="text-sm font-medium text-primary">{progress}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-border p-4"><button type="button" onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-accent">Close</button><button type="button" onClick={() => setConfirmImport(true)} disabled={mutation.isPending || !json.trim()} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"><FileJson className="size-4" /> Continue import</button></div>
      </div>
      {confirmImport && (
        <div className={'fixed inset-0 z-[110] grid place-items-center bg-black/55 p-4'} role={'alertdialog'} aria-modal={'true'} aria-labelledby={'import-status-title'}>
          <div className={'w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-2xl'}>
            <h3 id={'import-status-title'} className={'text-lg font-bold text-foreground'}>Publish imported products?</h3>
            <p className={'mt-2 text-sm text-muted-foreground'}>Choose one status for every product in this import. This choice overrides any isPublished value in the JSON.</p>
            <div className={'mt-5 grid gap-3 sm:grid-cols-2'}>
              <button type={'button'} onClick={() => mutation.mutate(false)} disabled={mutation.isPending} className={'flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-3 text-sm font-semibold hover:bg-accent disabled:opacity-50'}>
                {mutation.isPending ? <Loader2 className={'size-4 animate-spin'} /> : <EyeOff className={'size-4'} />} Save as draft
              </button>
              <button type={'button'} onClick={() => mutation.mutate(true)} disabled={mutation.isPending} className={'flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50'}>
                {mutation.isPending ? <Loader2 className={'size-4 animate-spin'} /> : <Eye className={'size-4'} />} Publish now
              </button>
            </div>
            <button type={'button'} onClick={() => setConfirmImport(false)} disabled={mutation.isPending} className={'mt-3 w-full rounded-lg px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-accent disabled:opacity-50'}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
