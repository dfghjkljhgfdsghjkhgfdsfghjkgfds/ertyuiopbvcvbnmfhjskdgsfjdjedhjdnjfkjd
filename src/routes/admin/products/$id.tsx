/**
 * PRODUCT CREATE / EDIT FORM — LightMart Admin
 * /admin/products/new (id = "new") | /admin/products/:id
 */

import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save, Eye, EyeOff, ChevronLeft, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminErrorState } from "@/components/admin/shared/AdminStates";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";

// ─── Server functions ─────────────────────────────────────────────────────────

export const getProductForEdit = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.view");
    if (id === "new") return null;
    const { dbGetProduct } = await import("@/lib/db/repositories/products.repo");
    return dbGetProduct(id);
  });

export const getProductFormOptions = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("@/lib/admin/auth.server");
  await requireAdmin();
  const { db } = await import("@/lib/db/client");
  const { categories, subcategories, brands } = await import("@/lib/db/schema/catalog");
  const { isNull, asc, eq } = await import("drizzle-orm");
  const [cats, subs, brs] = await Promise.all([
    db
      .select({ id: categories.id, label: categories.label })
      .from(categories)
      .where(isNull(categories.deletedAt))
      .orderBy(asc(categories.navOrder)),
    db
      .select({
        id: subcategories.id,
        label: subcategories.label,
        parentId: subcategories.parentId,
      })
      .from(subcategories)
      .where(isNull(subcategories.deletedAt)),
    db
      .select({ id: brands.id, name: brands.name })
      .from(brands)
      .where(isNull(brands.deletedAt))
      .orderBy(asc(brands.name)),
  ]);
  return { categories: cats, subcategories: subs, brands: brs };
});

const productSchema = z.object({
  id: z
    .string()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?$/, "Lowercase letters, numbers, hyphens"),
  name: z.string().min(1, "Product name required").max(200),
  shortDescription: z.string().max(300).optional(),
  longDescription: z.string().max(10000).optional(),
  brandId: z.string().nullable().optional(),
  sku: z.string().max(80).nullable().optional(),
  categoryId: z.string().min(1, "Category required"),
  subcategoryId: z.string().nullable().optional(),
  // Pricing
  compareAtPrice: z.coerce.number().min(0).nullable().optional(),
  price: z.coerce.number().min(0, "Price required"),
  // Inventory
  stockQty: z.coerce.number().int().min(0).nullable().optional(),
  trackInventory: z.boolean().optional(),
  // Display
  badgeTone: z.enum(["sale", "new", "off", "hot", ""]).optional(),
  badgeLabel: z.string().max(30).nullable().optional(),
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  // Shipping
  weightKg: z.coerce.number().min(0).nullable().optional(),
  freeShipping: z.boolean().optional(),
  // Tags
  tagsRaw: z.string().optional(), // comma-separated
  // SEO
  seoTitle: z.string().max(80).nullable().optional(),
  seoDescription: z.string().max(200).nullable().optional(),
  // Primary image URL
  primaryImageUrl: z.string().nullable().optional(),
});

type ProductValues = z.infer<typeof productSchema>;

export const upsertProduct = createServerFn({ method: "POST" })
  .validator(z.object({ isNew: z.boolean(), data: productSchema }))
  .handler(async ({ data: { isNew, data } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, isNew ? "products.create" : "products.update");
    const { dbCreateProduct, dbUpdateProduct, dbAddProductImage } =
      await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

    const tags = data.tagsRaw
      ? data.tagsRaw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const payload = {
      id: data.id,
      name: data.name,
      shortDescription: data.shortDescription ?? "",
      longDescription: data.longDescription ?? "",
      brandId: data.brandId ?? null,
      sku: data.sku ?? null,
      categoryId: data.categoryId,
      subcategoryId: data.subcategoryId ?? null,
      price: data.price,
      compareAtPrice: data.compareAtPrice ?? null,
      stockQty: data.stockQty ?? null,
      trackInventory: data.trackInventory ?? true,
      badgeLabel: data.badgeLabel ?? null,
      badgeTone: (data.badgeTone === "" ? null : data.badgeTone) as
        "sale" | "new" | "off" | "hot" | null,
      isPublished: data.isPublished ?? false,
      isFeatured: data.isFeatured ?? false,
      weightKg: data.weightKg ?? null,
      freeShipping: data.freeShipping ?? false,
      tags,
      seoTitle: data.seoTitle ?? null,
      seoDescription: data.seoDescription ?? null,
    };

    if (isNew) {
      const created = await dbCreateProduct(payload);
      if (data.primaryImageUrl) {
        await dbAddProductImage({
          productId: created.id,
          url: data.primaryImageUrl,
          alt: data.name,
          isPrimary: true,
          sortOrder: 0,
        });
      }
      await writeAuditLog({
        userId: admin.id,
        action: "create",
        resource: "products",
        resourceId: created.id,
      });
      return { success: true, id: created.id };
    }

    await dbUpdateProduct(data.id, payload);
    if (data.primaryImageUrl) {
      const { db } = await import("@/lib/db/client");
      const { productImages } = await import("@/lib/db/schema/catalog");
      const { eq } = await import("drizzle-orm");
      const existing = await db
        .select()
        .from(productImages)
        .where(eq(productImages.productId, data.id));
      if (existing.length === 0) {
        await dbAddProductImage({
          productId: data.id,
          url: data.primaryImageUrl,
          alt: data.name,
          isPrimary: true,
          sortOrder: 0,
        });
      }
    }
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "products",
      resourceId: data.id,
    });
    return { success: true, id: data.id };
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/products/$id")({
  head: ({ params }) => ({
    meta: [{ title: `${params.id === "new" ? "New Product" : "Edit Product"} — LightMart Admin` }],
  }),
  component: ProductFormPage,
});

function ProductFormPage() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: product, isLoading: loadingProduct } = useQuery({
    queryKey: ["admin", "product", id],
    queryFn: () => getProductForEdit({ data: { id } }),
    enabled: !isNew,
  });

  const { data: opts } = useQuery({
    queryKey: ["admin", "product-form-opts"],
    queryFn: () => getProductFormOptions(),
    staleTime: 5 * 60_000,
  });

  const form = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      id: "",
      name: "",
      shortDescription: "",
      longDescription: "",
      brandId: null,
      sku: null,
      categoryId: "",
      subcategoryId: null,
      price: 0,
      compareAtPrice: null,
      stockQty: null,
      trackInventory: true,
      badgeTone: "",
      badgeLabel: null,
      isPublished: false,
      isFeatured: false,
      weightKg: null,
      freeShipping: false,
      tagsRaw: "",
      seoTitle: null,
      seoDescription: null,
      primaryImageUrl: null,
    },
  });

  React.useEffect(() => {
    if (product) {
      const tags = (() => {
        try {
          return (JSON.parse(product.tags) as string[]).join(", ");
        } catch {
          return "";
        }
      })();
      const primaryImg =
        product.images.find((i) => i.isPrimary)?.url ?? product.images[0]?.url ?? null;
      form.reset({
        id: product.id,
        name: product.name,
        shortDescription: product.shortDescription ?? "",
        longDescription: product.longDescription ?? "",
        brandId: product.brandId ?? null,
        sku: product.sku ?? null,
        categoryId: product.categoryId,
        subcategoryId: product.subcategoryId ?? null,
        price: product.price,
        compareAtPrice: product.compareAtPrice ?? null,
        stockQty: product.stockQty ?? null,
        trackInventory: product.trackInventory,
        badgeTone: (product.badgeTone ?? "") as ProductValues["badgeTone"],
        badgeLabel: product.badgeLabel ?? null,
        isPublished: product.isPublished,
        isFeatured: product.isFeatured,
        weightKg: product.weightKg ?? null,
        freeShipping: product.freeShipping,
        tagsRaw: tags,
        seoTitle: product.seoTitle ?? null,
        seoDescription: product.seoDescription ?? null,
        primaryImageUrl: primaryImg,
      });
    }
  }, [product]);

  const mutation = useMutation({
    mutationFn: (values: ProductValues) => upsertProduct({ data: { isNew, data: values } }),
    onSuccess: (result) => {
      toast.success(isNew ? "Product created." : "Product saved.");
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
      if (isNew) navigate({ to: "/admin/products/$id", params: { id: result.id } });
    },
    onError: (err: Error) => toast.error(err.message || "Failed to save product."),
  });

  // Live pricing preview
  const watchPrice = form.watch("price");
  const watchCompare = form.watch("compareAtPrice");
  const discountAmt = watchCompare && watchCompare > watchPrice ? watchCompare - watchPrice : null;
  const discountPct =
    discountAmt && watchCompare ? Math.round((discountAmt / watchCompare) * 100) : null;

  const watchCat = form.watch("categoryId");
  const filteredSubs = opts?.subcategories.filter((s) => s.parentId === watchCat) ?? [];

  if (!isNew && loadingProduct) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
        Loading product…
      </div>
    );
  }

  if (!isNew && !loadingProduct && !product) {
    return (
      <AdminErrorState
        title="Product not found"
        description="This product does not exist or has been archived."
      />
    );
  }

  return (
    <div className="space-y-5 pb-16">
      <AdminPageHeader
        title={isNew ? "New Product" : `Edit: ${product?.name ?? "…"}`}
        action={
          <div className="flex items-center gap-2">
            <Link
              to="/admin/products"
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent transition-colors"
            >
              <ChevronLeft className="size-4" /> Products
            </Link>
            <button
              type="button"
              onClick={form.handleSubmit((v) => mutation.mutate({ ...v, isPublished: false }))}
              disabled={mutation.isPending}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-60"
            >
              Save draft
            </button>
            <button
              type="button"
              onClick={form.handleSubmit((v) => mutation.mutate({ ...v, isPublished: true }))}
              disabled={mutation.isPending}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
            >
              {mutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {form.watch("isPublished") ? "Save & Publish" : "Publish"}
            </button>
          </div>
        }
      />

      <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
        <Tabs defaultValue="basic" className="space-y-4">
          <TabsList className="flex-wrap gap-1">
            {["basic", "pricing", "inventory", "media", "seo"].map((t) => (
              <TabsTrigger key={t} value={t} className="capitalize">
                {t}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* ── Basic ──────────────────────────────────────────────── */}
          <TabsContent value="basic" className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Product name *" error={form.formState.errors.name?.message}>
                <input
                  {...form.register("name")}
                  className={inputCls(!!form.formState.errors.name)}
                />
              </Field>
              <Field label="Slug (ID) *" error={form.formState.errors.id?.message}>
                <input
                  {...form.register("id")}
                  readOnly={!isNew}
                  className={cn(inputCls(!!form.formState.errors.id), !isNew && "opacity-70")}
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field label="Category *" error={form.formState.errors.categoryId?.message}>
                <select
                  {...form.register("categoryId")}
                  className={inputCls(!!form.formState.errors.categoryId)}
                >
                  <option value="">Select category…</option>
                  {(opts?.categories ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Subcategory">
                <select {...form.register("subcategoryId")} className={inputCls(false)}>
                  <option value="">None</option>
                  {filteredSubs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Brand">
                <select {...form.register("brandId")} className={inputCls(false)}>
                  <option value="">No brand</option>
                  {(opts?.brands ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="SKU">
              <input
                {...form.register("sku")}
                placeholder="LM-PRODUCT-001"
                className={inputCls(false)}
              />
            </Field>
            <Field label="Short description">
              <textarea
                {...form.register("shortDescription")}
                rows={2}
                placeholder="Brief marketing tagline for product cards"
                className={inputCls(false) + " resize-none"}
              />
            </Field>
            <Field label="Full description">
              <textarea
                {...form.register("longDescription")}
                rows={6}
                placeholder="Detailed product description"
                className={inputCls(false) + " resize-none"}
              />
            </Field>
            <Field label="Tags (comma-separated)">
              <input
                {...form.register("tagsRaw")}
                placeholder="led, indoor, modern, warm-white"
                className={inputCls(false)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <Field label="Badge">
                <select {...form.register("badgeTone")} className={inputCls(false)}>
                  <option value="">None</option>
                  <option value="sale">Sale</option>
                  <option value="new">New</option>
                  <option value="hot">Hot</option>
                  <option value="off">Off</option>
                </select>
              </Field>
              <Field label="Badge label">
                <input
                  {...form.register("badgeLabel")}
                  placeholder="Hot"
                  className={inputCls(false)}
                />
              </Field>
              <div className="flex flex-col gap-1.5 pt-6">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" {...form.register("isPublished")} className="rounded" />{" "}
                  Published
                </label>
              </div>
              <div className="flex flex-col gap-1.5 pt-6">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" {...form.register("isFeatured")} className="rounded" />{" "}
                  Featured
                </label>
              </div>
            </div>
          </TabsContent>

          {/* ── Pricing ────────────────────────────────────────────── */}
          <TabsContent value="pricing" className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Original / compare-at price (Rs.)">
                <input
                  type="number"
                  step="0.01"
                  {...form.register("compareAtPrice")}
                  placeholder="1200"
                  className={inputCls(false)}
                />
              </Field>
              <Field label="Selling price (Rs.) *" error={form.formState.errors.price?.message}>
                <input
                  type="number"
                  step="0.01"
                  {...form.register("price")}
                  placeholder="850"
                  className={inputCls(!!form.formState.errors.price)}
                />
              </Field>
            </div>

            {/* Live discount preview */}
            {discountAmt && discountPct ? (
              <div className="rounded-xl border border-border bg-success/8 p-4 space-y-1">
                <p className="text-xs font-semibold text-success">Discount preview</p>
                <div className="flex items-baseline gap-3">
                  <span className="text-xl font-extrabold text-price">
                    {formatPrice(watchPrice, storeConfig)}
                  </span>
                  <span className="text-sm text-compare line-through">
                    {formatPrice(watchCompare!, storeConfig)}
                  </span>
                  <Badge className="bg-sale text-sale-foreground border-0">-{discountPct}%</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Customer saves {formatPrice(discountAmt, storeConfig)} ({discountPct}% off).
                  Discount is calculated automatically — no manual entry needed.
                </p>
              </div>
            ) : watchPrice > 0 ? (
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">
                  Set a higher compare-at price to show a discount badge on the storefront.
                </p>
                <p className="text-base font-extrabold text-price mt-1">
                  {formatPrice(watchPrice, storeConfig)}
                </p>
              </div>
            ) : null}
          </TabsContent>

          {/* ── Inventory ──────────────────────────────────────────── */}
          <TabsContent value="inventory" className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Stock quantity">
                <input
                  type="number"
                  {...form.register("stockQty")}
                  placeholder="Leave blank = unlimited"
                  className={inputCls(false)}
                />
              </Field>
              <Field label="Weight (kg)">
                <input
                  type="number"
                  step="0.01"
                  {...form.register("weightKg")}
                  className={inputCls(false)}
                />
              </Field>
            </div>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" {...form.register("trackInventory")} className="rounded" />{" "}
                Track inventory
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" {...form.register("freeShipping")} className="rounded" />{" "}
                Free shipping
              </label>
            </div>
          </TabsContent>

          {/* ── Media ──────────────────────────────────────────────── */}
          <TabsContent value="media" className="space-y-4">
            <Controller
              control={form.control}
              name="primaryImageUrl"
              render={({ field }) => (
                <MediaPicker
                  label="Primary image"
                  value={field.value ?? null}
                  onChange={field.onChange}
                />
              )}
            />
            <p className="text-xs text-muted-foreground">
              Additional images and gallery ordering will be available after creating the product.
            </p>
          </TabsContent>

          {/* ── SEO ────────────────────────────────────────────────── */}
          <TabsContent value="seo" className="space-y-4">
            <Field label="SEO title (leave blank to use product name)">
              <input {...form.register("seoTitle")} className={inputCls(false)} />
            </Field>
            <Field label="SEO description">
              <textarea
                {...form.register("seoDescription")}
                rows={3}
                className={inputCls(false) + " resize-none"}
              />
            </Field>
          </TabsContent>
        </Tabs>
      </form>

      {/* Server error */}
      {mutation.isError && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {(mutation.error as Error)?.message ?? "An error occurred."}
        </div>
      )}
    </div>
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
