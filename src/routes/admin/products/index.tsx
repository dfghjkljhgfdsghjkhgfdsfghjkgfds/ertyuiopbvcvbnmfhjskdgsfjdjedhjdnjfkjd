/**
 * PRODUCTS LIST — ADS Wholesaler Admin (/admin/products)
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
  ArchiveRestore,
  Archive,
  Eye,
  EyeOff,
  Star,
  StarOff,
  ChevronDown,
  Loader2,
  Trash2,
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
import { imgUrl } from "@/lib/image-url";
import { ProductJsonDialog } from "@/components/admin/products/ProductJsonDialog";
import { DeleteProductDialog } from "@/components/admin/products/DeleteProductDialog";

// ─── Server functions ─────────────────────────────────────────────────────────

const listProductsSchema = z.object({
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  search: z.string().optional(),
  categoryId: z.string().optional(),
  brandId: z.string().optional(),
  published: z.enum(["true", "false", "all"]).optional(),
  featured: z.enum(["true", "false", "all"]).optional(),
  /** "true" = only archived products (hidden from the store) */
  archived: z.enum(["true", "false"]).optional(),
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
    const { eq, isNull, isNotNull, and, or, ilike, desc, sql } = await import("drizzle-orm");

    const conditions = [
      data.archived === "true" ? isNotNull(products.deletedAt) : isNull(products.deletedAt),
    ];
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
          deletedAt: products.deletedAt,
          categoryLabel: categories.label,
          brandName: brands.name,
          // Main photo: primary first, then gallery order
          imageUrl: sql<string | null>`(
            select pi.url from product_images pi
            where pi.product_id = "products"."id"
            order by pi.is_primary desc, pi.sort_order asc
            limit 1
          )`,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .leftJoin(brands, eq(products.brandId, brands.id))
        .where(where)
        .orderBy(data.archived === "true" ? desc(products.deletedAt) : desc(products.createdAt))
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

export const bulkProductAction = createServerFn({ method: "POST" })
  .validator(
    z.object({
      ids: z.array(z.string()),
      action: z.enum(["publish", "unpublish", "feature", "unfeature", "archive", "restore"]),
    }),
  )
  .handler(async ({ data: { ids, action } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(
      admin,
      action === "archive" || action === "restore" ? "products.delete" : "products.publish",
    );
    if (action === "restore") {
      // Back from the archive as a draft (not visible until published again)
      const { db } = await import("@/lib/db/client");
      const { products } = await import("@/lib/db/schema/catalog");
      const { inArray } = await import("drizzle-orm");
      const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
      await db
        .update(products)
        .set({ deletedAt: null, isPublished: false, updatedAt: new Date().toISOString() })
        .where(inArray(products.id, ids));
      for (const id of ids)
        await writeAuditLog({
          userId: admin.id,
          action: "update",
          resource: "products",
          resourceId: id,
          newValue: { restored: true },
        });
      return { success: true, count: ids.length };
    }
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
  status: z.enum(["all", "published", "draft", "archived"]).optional(),
});

export const Route = createFileRoute("/admin/products/")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Products — ADS Wholesaler Admin" }] }),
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
  const [deleteTarget, setDeleteTarget] = React.useState<Array<{ id: string; name: string }>>([]);
  const [jsonImportOpen, setJsonImportOpen] = React.useState(false);
  const LIMIT = 20;
  const isArchived = routeSearch.status === "archived";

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
          archived: isArchived ? "true" : undefined,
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
    onSuccess: (result, v) => {
      toast.success(
        v.action === "restore"
          ? `${result.count} product(s) restored as draft.`
          : `${result.count} product(s) updated.`,
      );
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
            <button
              type="button"
              onClick={() => setJsonImportOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
            >
              <FileJson className="size-4" /> Import / Export JSON
            </button>
            <Link
              to="/admin/products/$id"
              params={{ id: "new" }}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
            >
              <Plus className="size-4" /> Add Product
            </Link>
          </div>
        }
      />

      {jsonImportOpen && (
        <ProductJsonDialog
          selectedIds={[...selected]}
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
              <option key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>

        {/* Status filter pills */}
        {(["all", "published", "draft", "archived"] as const).map((s) => (
          <button
            key={s}
            onClick={() => {
              setSelected(new Set());
              setPage(1);
              void navigate({ search: { ...routeSearch, status: s, page: 1 } });
            }}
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
            {isArchived && (
              <button
                type="button"
                onClick={() =>
                  bulkMutation.mutate({ ids: Array.from(selected), action: "restore" })
                }
                disabled={bulkMutation.isPending}
                className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent disabled:opacity-60"
              >
                <ArchiveRestore className="size-3.5" />
                Restore
              </button>
            )}
            {!isArchived &&
              (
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
            <button
              type="button"
              onClick={() =>
                setDeleteTarget(
                  Array.from(selected).map((id) => ({
                    id,
                    name: data?.rows.find((r) => r.id === id)?.name ?? id,
                  })),
                )
              }
              className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-900/60 dark:hover:bg-red-950/40"
            >
              <Trash2 className="size-3.5" />
              Delete
            </button>
            {!isArchived && (
              <select
                value=""
                disabled={sectionMutation.isPending}
                onChange={(e) => {
                  if (e.target.value) {
                    sectionMutation.mutate({
                      sectionId: e.target.value,
                      ids: Array.from(selected),
                    });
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
            )}
          </div>
        </div>
      )}

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      {/* Table */}
      {/* Scrolls sideways on phones instead of cutting off columns */}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-[32px_auto_1fr_100px_80px_80px_80px_112px] gap-3 px-4 py-2.5 border-b border-border bg-muted/40 items-center">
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
              title={isArchived ? "No archived products" : "No products found"}
              description={
                isArchived
                  ? "Archived products appear here. You can restore them or delete them permanently."
                  : "Add your first product or adjust your filters."
              }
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
                      "grid grid-cols-[32px_auto_1fr_100px_80px_80px_80px_112px] gap-3 px-4 py-3 items-center hover:bg-accent/20 transition-colors",
                      selected.has(p.id) && "bg-primary/5",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(p.id)}
                      onChange={() => toggleSelect(p.id)}
                      className="rounded"
                    />

                    {/* Product photo (box icon when it has none) */}
                    <Link
                      to="/admin/products/$id"
                      params={{ id: p.id }}
                      className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-white"
                      aria-label={`Edit ${p.name}`}
                    >
                      {p.imageUrl ? (
                        <img
                          src={imgUrl(p.imageUrl, 96)}
                          alt=""
                          loading="lazy"
                          className="size-full object-contain p-0.5"
                        />
                      ) : (
                        <Package className="size-4 text-muted-foreground" />
                      )}
                    </Link>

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
                      {p.deletedAt ? "Archived" : p.isPublished ? "Live" : "Draft"}
                    </Badge>

                    {p.isFeatured ? (
                      <Star className="size-4 text-warning fill-warning" />
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}

                    <div className="flex gap-1.5">
                      {p.deletedAt ? (
                        <button
                          onClick={() => bulkMutation.mutate({ ids: [p.id], action: "restore" })}
                          disabled={bulkMutation.isPending}
                          title="Restore (as draft)"
                          aria-label={`Restore ${p.name}`}
                          className="rounded-lg border border-border p-1.5 transition-colors hover:bg-accent disabled:opacity-50"
                        >
                          <ArchiveRestore className="size-3.5 text-muted-foreground" />
                        </button>
                      ) : (
                        <>
                          <Link
                            to={`/admin/products/$id`}
                            params={{ id: p.id }}
                            className="rounded-lg border border-border p-1.5 hover:bg-accent transition-colors"
                          >
                            <Pencil className="size-3.5 text-muted-foreground" />
                          </Link>
                          <button
                            onClick={() => setArchiveId(p.id)}
                            title="Archive (hide)"
                            aria-label={`Archive ${p.name}`}
                            className="rounded-lg border border-border p-1.5 hover:bg-destructive/10 transition-colors"
                          >
                            <Archive className="size-3.5 text-muted-foreground" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => setDeleteTarget([{ id: p.id, name: p.name }])}
                        title="Delete permanently"
                        aria-label={`Delete ${p.name} permanently`}
                        className="rounded-lg border border-red-200 p-1.5 transition-colors hover:bg-red-50 dark:border-red-900/60 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="size-3.5 text-red-600" />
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

      {/* Permanent delete (needs the delete code) */}
      <DeleteProductDialog
        open={deleteTarget.length > 0}
        products={deleteTarget}
        onClose={() => setDeleteTarget([])}
        onDeleted={(ids) => {
          setDeleteTarget([]);
          setSelected((s) => {
            const n = new Set(s);
            ids.forEach((id) => n.delete(id));
            return n;
          });
          void qc.invalidateQueries({ queryKey: ["admin", "products"] });
        }}
      />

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
