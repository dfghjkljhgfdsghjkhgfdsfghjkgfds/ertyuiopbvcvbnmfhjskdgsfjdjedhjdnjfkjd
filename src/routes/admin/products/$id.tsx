/**
 * PRODUCT CREATE / EDIT FORM — Battery Mandu Admin
 * /admin/products/new (id = "new") | /admin/products/:id
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import { RichTextEditor } from "@frontend/admin/products/RichTextEditor";
import { DeleteProductDialog } from "@/components/admin/products/DeleteProductDialog";
import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { parseVideoLines, youtubeThumb, youtubeWatchUrl } from "@/lib/youtube";
import { applyMediaOrder, imageKey, videoKey } from "@/lib/media-order";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Loader2,
  Save,
  Eye,
  EyeOff,
  ChevronLeft,
  AlertCircle,
  X,
  Plus,
  GripVertical,
  Trash2,
  Copy,
  Braces,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminErrorState } from "@/components/admin/shared/AdminStates";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
import { ProductBadge } from "@/components/shop/ProductBadge";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { productSchema, slugify, type ProductValues } from "@/lib/admin/product-schema";
import { VariantsEditor } from "@/components/admin/products/VariantsEditor";
import {
  DeliveryTab,
  ExpiryTab,
  ReturnsTab,
  WarrantyTab,
} from "@/components/admin/products/FulfilmentTabs";
import { getFulfilmentOptions } from "@/lib/admin/shipping-fn";

// ─── Server functions ─────────────────────────────────────────────────────────

export const getProductForEdit = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.view");
    if (id === "new") return null;
    const { dbGetProductAdmin } = await import("@/lib/db/repositories/products.repo");
    const product = await dbGetProductAdmin(id);
    if (!product) return null;
    const { db } = await import("@/lib/db/client");
    const { featuredSections } = await import("@/lib/db/schema/homepage");
    const { productCategories } = await import("@/lib/db/schema/catalog");
    const { isNull, eq } = await import("drizzle-orm");
    const sections = await db
      .select({ id: featuredSections.id, productIds: featuredSections.productIds })
      .from(featuredSections)
      .where(isNull(featuredSections.deletedAt));
    const sectionIds = sections
      .filter((s) => {
        try {
          return (JSON.parse(s.productIds ?? "[]") as string[]).includes(id);
        } catch {
          return false;
        }
      })
      .map((s) => s.id);
    const { dbGetProductZoneRules } = await import("@/lib/db/repositories/shipping.repo");
    const zoneRules = await dbGetProductZoneRules([id]);
    const additionalCategoryIds = await db
      .select({ categoryId: productCategories.categoryId })
      .from(productCategories)
      .where(eq(productCategories.productId, id))
      .then((rows) => rows.map((row) => row.categoryId));
    return { ...product, sectionIds, zoneRules, additionalCategoryIds };
  });

export const getProductSpecs = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const { requireAdmin } = await import("@/lib/admin/auth.server");
    await requireAdmin();
    if (id === "new") return [];
    const { dbGetProductSpecifications } = await import("@/lib/db/repositories/catalog-write.repo");
    return dbGetProductSpecifications(id);
  });

export const saveProductSpecs = createServerFn({ method: "POST" })
  .validator(
    z.object({
      productId: z.string(),
      specs: z.array(
        z.object({
          groupName: z.string().default("General"),
          label: z.string().min(1),
          value: z.string().min(1),
        }),
      ),
    }),
  )
  .handler(async ({ data: { productId, specs } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.update");
    const { dbUpsertProductSpecifications } =
      await import("@/lib/db/repositories/catalog-write.repo");
    await dbUpsertProductSpecifications(productId, specs);
    return { success: true };
  });

export const getProductFormOptions = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("@/lib/admin/auth.server");
  await requireAdmin();
  const { db } = await import("@/lib/db/client");
  const { categories, subcategories, brands } = await import("@/lib/db/schema/catalog");
  const { featuredSections } = await import("@/lib/db/schema/homepage");
  const { isNull, asc } = await import("drizzle-orm");
  const [cats, subs, brs, secs] = await Promise.all([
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
    db
      .select({
        id: featuredSections.id,
        heading: featuredSections.heading,
        strategy: featuredSections.strategy,
        isActive: featuredSections.isActive,
        limitCount: featuredSections.limitCount,
      })
      .from(featuredSections)
      .where(isNull(featuredSections.deletedAt))
      .orderBy(asc(featuredSections.sortOrder)),
  ]);
  return { categories: cats, subcategories: subs, brands: brs, sections: secs };
});

const customCatalogOptionSchema = z.object({
  type: z.enum(["category", "subcategory", "brand"]),
  name: z.string().trim().min(2, "Enter at least 2 characters").max(80),
  parentId: z.string().optional(),
});

export const createCustomCatalogOption = createServerFn({ method: "POST" })
  .validator(customCatalogOptionSchema)
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, data.type === "brand" ? "brands.create" : "categories.create");
    if (data.type === "subcategory" && !data.parentId) {
      throw new Error("Select a category before adding a subcategory.");
    }

    const { dbCreateCategory, dbCreateSubcategory, dbCreateBrand } =
      await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    const slug = slugify(data.name);
    let result: { id: string; label: string; parentId?: string };

    if (data.type === "category") {
      const row = await dbCreateCategory({
        slug,
        label: data.name,
        icon: "other",
        navOrder: 50,
        isActive: true,
      });
      result = { id: row.id, label: row.label };
    } else if (data.type === "subcategory") {
      const row = await dbCreateSubcategory({
        parentId: data.parentId!,
        slug,
        label: data.name,
        navOrder: 50,
        isActive: true,
      });
      if (!row) throw new Error("Could not create subcategory.");
      result = { id: row.id, label: row.label, parentId: row.parentId };
    } else {
      const row = await dbCreateBrand({
        id: slug,
        name: data.name,
        slug,
        shopUrl: `/shop?brand=${slug}`,
        isActive: true,
      });
      result = { id: row.id, label: row.name };
    }

    await writeAuditLog({
      userId: admin.id,
      action: "create",
      resource: data.type === "brand" ? "brands" : "categories",
      resourceId: result.id,
      newValue: { inlineFromProduct: true, type: data.type, name: data.name },
    });
    return { ...result, type: data.type };
  });
// Schema shared with the form (client) and upsertProduct (server).

export const upsertProduct = createServerFn({ method: "POST" })
  .validator(z.object({ isNew: z.boolean(), data: productSchema }))
  .handler(async ({ data: { isNew, data } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, isNew ? "products.create" : "products.update");
    const { dbCreateProduct, dbUpdateProduct, dbAddProductImage } =
      await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

    const { parseVideoLines, youtubeWatchUrl } = await import("@/lib/youtube");
    const videoUrls = parseVideoLines(data.videoUrlsRaw ?? "").ids.map(youtubeWatchUrl);

    const tags = data.tagsRaw
      ? data.tagsRaw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const discountAmt =
      data.compareAtPrice && data.compareAtPrice > data.price
        ? data.compareAtPrice - data.price
        : 0;
    const discountPercent =
      data.compareAtPrice && data.compareAtPrice > data.price
        ? Math.round((discountAmt / data.compareAtPrice) * 100)
        : null;

    const payload = {
      id: data.id,
      name: data.name,
      shortDescription: data.shortDescription || "",
      longDescription: data.longDescription
        ? await (
            await import("@/lib/rich-text.server")
          ).prepareDescriptionHtml(data.longDescription)
        : "",
      brandId: data.brandId || null,
      sku: data.sku || null,
      categoryId: data.categoryId,
      subcategoryId: data.subcategoryId || null,
      price: data.price,
      compareAtPrice: data.compareAtPrice || null,
      discountPercent,
      stockQty: data.stockQty ?? null,
      trackInventory: data.trackInventory ?? true,
      badgeLabel: data.badgeTone ? data.badgeLabel?.trim() || null : null,
      badgeTone: (data.badgeTone === "" ? null : data.badgeTone) as
        "sale" | "new" | "off" | "hot" | "custom" | null,
      badgeColor: data.badgeTone === "custom" ? data.badgeColor || "#e11d48" : null,
      isPublished: data.isPublished ?? false,
      isFeatured: data.isFeatured ?? false,
      weightKg: data.weightKg ?? null,
      packageWeightKg: data.packageWeightKg ?? null,
      freeShipping: data.shippingChargeType === "free",
      tags,
      videoUrls,
      mediaOrder: data.mediaOrder ?? [],
      seoTitle: data.seoTitle || null,
      seoDescription: data.seoDescription || null,
      seoKeywords: data.seoKeywords || null,
      // Only keep the split option if the product still has that option
      splitVariantsBy:
        data.splitVariantsBy &&
        (data.attributes ?? []).some((a) => slugify(a.name) === data.splitVariantsBy)
          ? data.splitVariantsBy
          : null,
      fulfilment: {
        shippingChargeType: data.shippingChargeType,
        // Standard delivery always uses the zone delivery times
        deliveryMode: data.shippingChargeType === "standard" ? "default" : data.deliveryMode,
        // Processing time was removed — delivery days are exactly the zone's days
        processingDays: null,
        allowBackorder: data.allowBackorder ?? false,
        lowStockThreshold: data.lowStockThreshold ?? null,
        returnMode: data.returnMode,
        returnPolicyId: data.returnMode === "policy" ? data.returnPolicyId || null : null,
        returnCustomDays: data.returnMode === "custom" ? (data.returnCustomDays ?? 0) : null,
        returnCustomNote: data.returnMode === "custom" ? data.returnCustomNote || null : null,
        returnResolution: data.returnResolution ?? "both",
        warrantyType: data.warrantyType,
        warrantyDuration: data.warrantyType === "none" ? null : (data.warrantyDuration ?? null),
        warrantyUnit: data.warrantyType === "none" ? null : (data.warrantyUnit ?? null),
        warrantyTerms: data.warrantyType === "none" ? null : data.warrantyTerms || null,
        guaranteeType: data.guaranteeType,
        guaranteeDuration: data.guaranteeType === "none" ? null : (data.guaranteeDuration ?? null),
        guaranteeUnit: data.guaranteeType === "none" ? null : (data.guaranteeUnit ?? null),
        guaranteeTerms: data.guaranteeType === "none" ? null : data.guaranteeTerms || null,
        expiryMode: data.expiryMode,
        expiryDate: data.expiryMode === "fixed" ? data.expiryDate || null : null,
        shelfLifeValue: data.expiryMode === "shelf_life" ? (data.shelfLifeValue ?? null) : null,
        shelfLifeUnit: data.expiryMode === "shelf_life" ? (data.shelfLifeUnit ?? null) : null,
        showExpiry: data.showExpiry ?? true,
      },
    };

    // Snapshot for the audit log (price, stock and policy changes are tracked).
    const { dbGetProductAdmin } = await import("@/lib/db/repositories/products.repo");
    const before = isNew ? null : await dbGetProductAdmin(data.id);
    if (!isNew && !before) throw new Error("Product not found.");
    const auditView = (p: Record<string, unknown> | null) =>
      p && {
        price: p["price"],
        compareAtPrice: p["compareAtPrice"],
        stockQty: p["stockQty"],
        shippingChargeType: p["shippingChargeType"],
        deliveryMode: p["deliveryMode"],
        returnMode: p["returnMode"],
        returnPolicyId: p["returnPolicyId"],
        returnCustomDays: p["returnCustomDays"],
        warrantyType: p["warrantyType"],
        warrantyDuration: p["warrantyDuration"],
        warrantyUnit: p["warrantyUnit"],
        isPublished: p["isPublished"],
        variants: Array.isArray(p["variants"])
          ? (
              p["variants"] as {
                sku: string | null;
                price: number;
                stockQty: number | null;
                isActive?: boolean;
              }[]
            ).map((v) => ({
              sku: v.sku,
              price: v.price,
              stockQty: v.stockQty,
              isActive: v.isActive,
            }))
          : undefined,
      };

    const {
      dbSetProductSections,
      dbSetProductCategories,
      dbUpsertProductAttributes,
      dbUpsertProductVariants,
    } = await import("@/lib/db/repositories/catalog-write.repo");
    const { dbSetProductZoneRules } = await import("@/lib/db/repositories/shipping.repo");
    async function saveExtras(productId: string) {
      await dbSetProductCategories(productId, data.categoryId, data.additionalCategoryIds ?? []);
      if (data.sectionIds) await dbSetProductSections(productId, data.sectionIds);
      await dbSetProductZoneRules(
        productId,
        (data.zoneRules ?? []).map((r) => ({
          zoneId: r.zoneId,
          isAvailable: r.isAvailable,
          minDays: data.deliveryMode === "custom" ? (r.minDays ?? null) : null,
          maxDays: data.deliveryMode === "custom" ? (r.maxDays ?? r.minDays ?? null) : null,
          charge: data.shippingChargeType === "custom" ? (r.charge ?? null) : null,
        })),
      );
      if (data.attributes) {
        const attrs = data.attributes.map((a) => ({
          name: a.name.trim(),
          slug: slugify(a.name),
          options: a.values.map((o) => ({
            value: o.label.trim(),
            label: o.label.trim(),
            swatch: o.swatch ?? null,
            imageUrls: o.imageUrls,
          })),
        }));
        await dbUpsertProductAttributes(productId, attrs);
        await dbUpsertProductVariants(
          productId,
          attrs.length === 0
            ? []
            : (data.variants ?? []).map((v) => ({
                sku: v.sku || null,
                barcode: v.barcode || null,
                price: v.price,
                compareAtPrice: v.compareAtPrice ?? null,
                stockQty: v.stockQty ?? null,
                lowStockThreshold: v.lowStockThreshold ?? null,
                weightKg: v.weightKg ?? null,
                isActive: v.isActive,
                imageUrls: v.imageUrls,
                // Form keys variants by option name; storefront uses slugs.
                attributes: Object.fromEntries(
                  Object.entries(v.attributes).map(([name, val]) => [slugify(name), val.trim()]),
                ),
              })),
        );
      }
    }
    async function saveExtrasSafe(productId: string) {
      try {
        await saveExtras(productId);
      } catch (err) {
        const { isUniqueViolation } = await import("@/lib/db/errors");
        if (isUniqueViolation(err))
          throw new Error("A variant SKU is already used by another product.");
        throw err;
      }
    }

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
      if (data.galleryImageUrls?.length) {
        for (let i = 0; i < data.galleryImageUrls.length; i++) {
          await dbAddProductImage({
            productId: created.id,
            url: data.galleryImageUrls[i]!,
            alt: data.name,
            isPrimary: false,
            sortOrder: i + 1,
          });
        }
      }
      await saveExtrasSafe(created.id);
      const { invalidateCache } = await import("@/lib/server-cache");
      invalidateCache("sf:");
      await writeAuditLog({
        userId: admin.id,
        action: "create",
        resource: "products",
        resourceId: created.id,
        newValue: auditView(await dbGetProductAdmin(created.id)),
      });
      return { success: true, id: created.id };
    }

    await dbUpdateProduct(data.id, payload);

    // Replace all images
    const { db } = await import("@/lib/db/client");
    const { productImages } = await import("@/lib/db/schema/catalog");
    const { eq } = await import("drizzle-orm");
    await db.delete(productImages).where(eq(productImages.productId, data.id));

    if (data.primaryImageUrl) {
      await dbAddProductImage({
        productId: data.id,
        url: data.primaryImageUrl,
        alt: data.name,
        isPrimary: true,
        sortOrder: 0,
      });
    }
    if (data.galleryImageUrls?.length) {
      for (let i = 0; i < data.galleryImageUrls.length; i++) {
        await dbAddProductImage({
          productId: data.id,
          url: data.galleryImageUrls[i]!,
          alt: data.name,
          isPrimary: false,
          sortOrder: i + 1,
        });
      }
    }
    await saveExtrasSafe(data.id);
    const { invalidateCache } = await import("@/lib/server-cache");
    invalidateCache("sf:");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "products",
      resourceId: data.id,
      oldValue: auditView(before),
      newValue: auditView(await dbGetProductAdmin(data.id)),
    });
    return { success: true, id: data.id };
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/products/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.id === "new" ? "New Product" : "Edit Product"} — Battery Mandu Admin` },
    ],
  }),
  component: ProductFormPage,
});

function ProductFormPage() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const qc = useQueryClient();
  const [customType, setCustomType] = React.useState<"category" | "subcategory" | "brand" | null>(
    null,
  );
  const [customCategoryTarget, setCustomCategoryTarget] = React.useState<"primary" | "additional">(
    "primary",
  );
  const [customName, setCustomName] = React.useState("");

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
  const { data: fulfilmentOpts } = useQuery({
    queryKey: ["admin", "fulfilment-options"],
    queryFn: () => getFulfilmentOptions(),
    staleTime: 60_000,
  });

  const form = useForm<ProductValues>({
    // preprocess() widens the schema's input type; values are validated the same.
    resolver: zodResolver(productSchema) as unknown as Resolver<ProductValues>,
    defaultValues: {
      id: "",
      name: "",
      shortDescription: "",
      longDescription: "",
      brandId: null,
      sku: null,
      categoryId: "",
      additionalCategoryIds: [],
      subcategoryId: null,
      price: 0,
      compareAtPrice: null,
      stockQty: null,
      trackInventory: true,
      badgeTone: "",
      badgeLabel: null,
      badgeColor: null,
      isPublished: false,
      isFeatured: false,
      weightKg: null,
      packageWeightKg: null,
      allowBackorder: false,
      lowStockThreshold: null,
      shippingChargeType: "standard",
      deliveryMode: "default",
      processingDays: null,
      zoneRules: [],
      returnMode: "inherit",
      returnPolicyId: null,
      returnCustomDays: null,
      returnCustomNote: null,
      returnResolution: "both",
      warrantyType: "none",
      warrantyDuration: null,
      warrantyUnit: null,
      warrantyTerms: null,
      guaranteeType: "none",
      guaranteeDuration: null,
      guaranteeUnit: null,
      guaranteeTerms: null,
      expiryMode: "none",
      expiryDate: null,
      shelfLifeValue: null,
      shelfLifeUnit: null,
      showExpiry: true,
      tagsRaw: "",
      videoUrlsRaw: "",
      mediaOrder: [],
      seoTitle: null,
      seoDescription: null,
      seoKeywords: null,
      splitVariantsBy: null,
      sectionIds: [],
      attributes: [],
      variants: [],
      primaryImageUrl: null,
      galleryImageUrls: [],
    },
  });

  // Specifications state — managed separately since it's a dynamic list outside react-hook-form
  const [specs, setSpecs] = React.useState<SpecRow[]>([]);

  const { data: existingSpecs } = useQuery({
    queryKey: ["admin", "product-specs", id],
    queryFn: () => getProductSpecs({ data: { id } }),
    enabled: !isNew,
  });

  React.useEffect(() => {
    if (existingSpecs) {
      setSpecs(
        existingSpecs.map((s) => ({ groupName: s.groupName, label: s.label, value: s.value })),
      );
    }
  }, [existingSpecs]);

  const specsMutation = useMutation({
    mutationFn: (productId: string) => saveProductSpecs({ data: { productId, specs } }),
  });

  const watchName = form.watch("name");
  const isIdDirty = form.formState.dirtyFields.id;

  React.useEffect(() => {
    if (isNew && !isIdDirty && watchName) {
      const generatedSlug = watchName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
      form.setValue("id", generatedSlug, { shouldValidate: true });
    }
  }, [watchName, isNew, isIdDirty, form]);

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
      const galleryImg = product.images
        .filter((i) => i.url !== primaryImg)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((i) => i.url);
      form.reset({
        id: product.id,
        name: product.name,
        shortDescription: product.shortDescription ?? "",
        longDescription: product.longDescription ?? "",
        brandId: product.brandId ?? null,
        sku: product.sku ?? null,
        categoryId: product.categoryId,
        additionalCategoryIds: product.additionalCategoryIds ?? [],
        subcategoryId: product.subcategoryId ?? null,
        price: product.price,
        compareAtPrice: product.compareAtPrice ?? null,
        stockQty: product.stockQty ?? null,
        trackInventory: product.trackInventory,
        badgeTone: (product.badgeTone ?? "") as ProductValues["badgeTone"],
        badgeLabel: product.badgeLabel ?? null,
        badgeColor: product.badgeColor ?? null,
        isPublished: product.isPublished,
        isFeatured: product.isFeatured,
        weightKg: product.weightKg ?? null,
        packageWeightKg: product.packageWeightKg ?? null,
        allowBackorder: product.allowBackorder,
        lowStockThreshold: product.lowStockThreshold ?? null,
        shippingChargeType: product.shippingChargeType,
        deliveryMode: product.deliveryMode,
        processingDays: product.processingDays ?? null,
        zoneRules: product.zoneRules.map((r) => ({
          zoneId: r.zoneId,
          isAvailable: r.isAvailable,
          minDays: r.minDays,
          maxDays: r.maxDays,
          charge: r.charge,
        })),
        returnMode: product.returnMode,
        returnPolicyId: product.returnPolicyId ?? null,
        returnCustomDays: product.returnCustomDays ?? null,
        returnCustomNote: product.returnCustomNote ?? null,
        returnResolution: product.returnResolution ?? "both",
        warrantyType: product.warrantyType,
        warrantyDuration: product.warrantyDuration ?? null,
        warrantyUnit: product.warrantyUnit ?? null,
        warrantyTerms: product.warrantyTerms ?? null,
        guaranteeType: product.guaranteeType,
        guaranteeDuration: product.guaranteeDuration ?? null,
        guaranteeUnit: product.guaranteeUnit ?? null,
        guaranteeTerms: product.guaranteeTerms ?? null,
        expiryMode: product.expiryMode,
        expiryDate: product.expiryDate ?? null,
        shelfLifeValue: product.shelfLifeValue ?? null,
        shelfLifeUnit: product.shelfLifeUnit ?? null,
        showExpiry: product.showExpiry,
        tagsRaw: tags,
        mediaOrder: (() => {
          try {
            return JSON.parse((product as { mediaOrder?: string }).mediaOrder ?? "[]") as string[];
          } catch {
            return [];
          }
        })(),
        videoUrlsRaw: (() => {
          try {
            return (
              JSON.parse((product as { videoUrls?: string }).videoUrls ?? "[]") as string[]
            ).join("\n");
          } catch {
            return "";
          }
        })(),
        seoTitle: product.seoTitle ?? null,
        seoDescription: product.seoDescription ?? null,
        seoKeywords: product.seoKeywords ?? null,
        splitVariantsBy: product.splitVariantsBy ?? null,
        sectionIds: product.sectionIds,
        attributes: product.attributes.map((a) => ({
          name: a.name,
          values: a.options.map((o) => ({
            label: o.label,
            swatch: o.swatch ?? null,
            imageUrls: (() => {
              try {
                return JSON.parse(o.imageUrls) as string[];
              } catch {
                return [];
              }
            })(),
          })),
        })),
        variants: product.variants.map((v) => {
          let bySlug: Record<string, string> = {};
          try {
            bySlug = JSON.parse(v.attributes) as Record<string, string>;
          } catch {
            bySlug = {};
          }
          // Re-key by attribute name for the editor.
          const byName = Object.fromEntries(
            product.attributes.map((a) => [a.name, bySlug[a.slug] ?? ""]),
          );
          return {
            attributes: byName,
            sku: v.sku,
            barcode: v.barcode,
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            stockQty: v.stockQty,
            lowStockThreshold: v.lowStockThreshold,
            weightKg: v.weightKg,
            isActive: v.isActive,
            imageUrls: (() => {
              try {
                return JSON.parse(v.imageUrls) as string[];
              } catch {
                return [];
              }
            })(),
          };
        }),
        primaryImageUrl: primaryImg,
        galleryImageUrls: galleryImg,
      });
    }
  }, [product]);

  const mutation = useMutation({
    mutationFn: (values: ProductValues) => upsertProduct({ data: { isNew, data: values } }),
    onSuccess: async (result) => {
      // Save specs after product is saved (product must exist first)
      await specsMutation.mutateAsync(result.id).catch(() => {});
      toast.success(isNew ? "Product created." : "Product saved.");
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
      qc.invalidateQueries({ queryKey: ["admin", "product", result.id] });
      qc.invalidateQueries({ queryKey: ["admin", "homepage-sections"] });
      qc.invalidateQueries({ queryKey: ["admin", "product-specs", result.id] });
      if (isNew) navigate({ to: "/admin/products/$id", params: { id: result.id } });
    },
    onError: (err: Error) => toast.error(err.message || "Failed to save product."),
  });

  const customOptionMutation = useMutation({
    mutationFn: (type: "category" | "subcategory" | "brand") =>
      createCustomCatalogOption({
        data: { type, name: customName, parentId: form.getValues("categoryId") || undefined },
      }),
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: ["admin", "product-form-opts"] });
      await qc.refetchQueries({ queryKey: ["admin", "product-form-opts"] });
      if (result.type === "category" && customCategoryTarget === "additional") {
        const current = form.getValues("additionalCategoryIds") ?? [];
        form.setValue("additionalCategoryIds", [...new Set([...current, result.id])], {
          shouldDirty: true,
          shouldValidate: true,
        });
      } else {
        const field =
          result.type === "category"
            ? "categoryId"
            : result.type === "subcategory"
              ? "subcategoryId"
              : "brandId";
        form.setValue(field, result.id, { shouldDirty: true, shouldValidate: true });
        if (result.type === "category") form.setValue("subcategoryId", null, { shouldDirty: true });
      }
      toast.success(`${result.label} added and selected.`);
      setCustomType(null);
      setCustomName("");
    },
    onError: (err: Error) => toast.error(err.message || "Could not add custom option."),
  });

  const openCustomOption = (
    type: "category" | "subcategory" | "brand",
    categoryTarget: "primary" | "additional" = "primary",
  ) => {
    if (type === "subcategory" && !form.getValues("categoryId")) {
      toast.error("Select or add a category first.");
      return;
    }
    setCustomName("");
    setCustomCategoryTarget(categoryTarget);
    setCustomType(type);
  };
  // Live pricing preview
  const watchPrice = form.watch("price");
  const watchCompare = form.watch("compareAtPrice");
  const discountAmt =
    watchCompare && watchPrice && watchPrice > 0 && watchCompare > watchPrice
      ? watchCompare - watchPrice
      : null;
  const discountPct =
    discountAmt && watchCompare ? Math.round((discountAmt / watchCompare) * 100) : null;

  // Discount % input — lets admin type a % and auto-fill the selling price
  const [discountPctInput, setDiscountPctInput] = React.useState<string>("");
  // Keep the % input in sync when the user edits prices directly
  React.useEffect(() => {
    if (discountPct != null) {
      setDiscountPctInput(String(discountPct));
    } else {
      setDiscountPctInput("");
    }
  }, [discountPct]);

  function handleDiscountPctChange(raw: string) {
    setDiscountPctInput(raw);
    if (!raw.trim()) return;
    const pct = parseFloat(raw);
    if (!isNaN(pct) && pct > 0 && pct < 100) {
      const mrp = watchCompare ?? watchPrice;
      if (mrp && mrp > 0) {
        // If MRP (compare-at) is set, derive selling price from it
        // If not, set the selling price = current price, and set compare-at accordingly
        if (watchCompare && watchCompare > 0) {
          const newPrice = Math.round(watchCompare * (1 - pct / 100));
          form.setValue("price", newPrice, { shouldValidate: true, shouldDirty: true });
        } else if (watchPrice && watchPrice > 0) {
          // No compare-at set: treat current price as MRP, derive new selling price
          const newCompare = watchPrice;
          const newPrice = Math.round(newCompare * (1 - pct / 100));
          form.setValue("compareAtPrice", newCompare, { shouldDirty: true });
          form.setValue("price", newPrice, { shouldValidate: true, shouldDirty: true });
        }
      }
    }
  }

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
            {!isNew && product && (
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                title="Delete permanently"
                className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-900/60 dark:hover:bg-red-950/40"
              >
                <Trash2 className="size-4" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            )}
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

      {!isNew && product && (
        <DeleteProductDialog
          open={deleteOpen}
          products={[{ id: product.id, name: product.name }]}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => {
            setDeleteOpen(false);
            void qc.invalidateQueries({ queryKey: ["admin", "products"] });
            void navigate({ to: "/admin/products" });
          }}
        />
      )}

      <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
        <Tabs defaultValue="basic" className="space-y-4">
          <TabsList className="h-auto flex-wrap justify-start gap-1">
            {(
              [
                ["basic", "Basic"],
                ["pricing", "Pricing"],
                ["inventory", "Inventory"],
                ["variants", "Variants"],
                ["media", "Media"],
                ["delivery", "Delivery & Shipping"],
                ["returns", "Returns"],
                ["warranty", "Warranty"],
                ["expiry", "Expiry"],
                ["specifications", "Specifications"],
                ["seo", "SEO"],
              ] as const
            ).map(([t, label]) => (
              <TabsTrigger key={t} value={t}>
                {label}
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
                  value={form.watch("categoryId") || ""}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") return openCustomOption("category");
                    form.setValue("categoryId", e.target.value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                    form.setValue("subcategoryId", null, { shouldDirty: true });
                  }}
                  className={inputCls(!!form.formState.errors.categoryId)}
                >
                  <option value="">Select category…</option>
                  {(opts?.categories ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                  <option value="__custom__">＋ Add custom category</option>
                </select>
              </Field>
              <Field label="Subcategory">
                <select
                  value={form.watch("subcategoryId") || ""}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") return openCustomOption("subcategory");
                    form.setValue("subcategoryId", e.target.value || null, { shouldDirty: true });
                  }}
                  disabled={!watchCat}
                  className={cn(inputCls(false), !watchCat && "cursor-not-allowed opacity-60")}
                >
                  <option value="">{watchCat ? "None" : "Select category first"}</option>
                  {filteredSubs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                  {watchCat && <option value="__custom__">＋ Add custom subcategory</option>}
                </select>
              </Field>
              <Field label="Brand">
                <select
                  value={form.watch("brandId") || ""}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") return openCustomOption("brand");
                    form.setValue("brandId", e.target.value || null, { shouldDirty: true });
                  }}
                  className={inputCls(false)}
                >
                  <option value="">No brand</option>
                  {(opts?.brands ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                  <option value="__custom__">＋ Add custom brand</option>
                </select>
              </Field>
            </div>
            <Field label="Additional categories">
              <div className="rounded-lg border border-border bg-background p-3">
                <p className="mb-3 text-xs text-muted-foreground">
                  This product will also appear in every selected category.
                </p>
                <div className="flex flex-wrap gap-2">
                  {(opts?.categories ?? [])
                    .filter((category) => category.id !== form.watch("categoryId"))
                    .map((category) => {
                      const selected = (form.watch("additionalCategoryIds") ?? []).includes(
                        category.id,
                      );
                      return (
                        <label
                          key={category.id}
                          className={cn(
                            "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                            selected
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border hover:bg-accent",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(event) => {
                              const current = form.getValues("additionalCategoryIds") ?? [];
                              form.setValue(
                                "additionalCategoryIds",
                                event.target.checked
                                  ? [...new Set([...current, category.id])]
                                  : current.filter((id) => id !== category.id),
                                { shouldDirty: true, shouldValidate: true },
                              );
                            }}
                            className="rounded border-border"
                          />
                          {category.label}
                        </label>
                      );
                    })}
                  <button
                    type="button"
                    onClick={() => openCustomOption("category", "additional")}
                    className="flex items-center gap-1.5 rounded-lg border border-dashed border-primary/50 px-3 py-2 text-sm font-medium text-primary hover:bg-primary/5"
                  >
                    <Plus className="size-3.5" /> Create new category
                  </button>
                </div>
              </div>
            </Field>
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
              <Controller
                control={form.control}
                name="longDescription"
                render={({ field }) => (
                  <RichTextEditor value={field.value ?? ""} onChange={field.onChange} />
                )}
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
                  <option value="custom">Custom (your own text &amp; colour)</option>
                </select>
              </Field>
              {form.watch("badgeTone") && (
                <Field
                  label={form.watch("badgeTone") === "custom" ? "Badge text *" : "Badge label"}
                  error={form.formState.errors.badgeLabel?.message}
                >
                  <input
                    {...form.register("badgeLabel")}
                    maxLength={30}
                    placeholder={
                      form.watch("badgeTone") === "custom"
                        ? "e.g. Best Seller, Limited, Made in Nepal"
                        : BADGE_DEFAULT_LABEL[
                            form.watch("badgeTone") as keyof typeof BADGE_DEFAULT_LABEL
                          ]
                    }
                    className={inputCls(!!form.formState.errors.badgeLabel)}
                  />
                </Field>
              )}
            </div>
            {form.watch("badgeTone") === "custom" && (
              <BadgeColorPicker
                value={form.watch("badgeColor") || "#e11d48"}
                label={form.watch("badgeLabel") || "Your badge"}
                onChange={(c) => form.setValue("badgeColor", c, { shouldDirty: true })}
              />
            )}
            <PlacementCard form={form} sections={opts?.sections ?? []} />
          </TabsContent>

          {/* ── Pricing ────────────────────────────────────────────── */}
          <TabsContent value="pricing" className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field label="Original / compare-at price (Rs.) — MRP">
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
              <Field label="Discount (%) — auto-calculates selling price">
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="99"
                    step="1"
                    value={discountPctInput}
                    onChange={(e) => handleDiscountPctChange(e.target.value)}
                    placeholder="e.g. 20"
                    className={inputCls(false)}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium pointer-events-none">
                    %
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Enter % to auto-set selling price from MRP
                </p>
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
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <input
                      type="number"
                      {...form.register("stockQty")}
                      placeholder="Leave blank = unlimited"
                      className={cn(
                        inputCls(false),
                        String(form.watch("stockQty") ?? "") === "0" &&
                          "border-destructive bg-destructive/5 text-destructive font-semibold",
                      )}
                    />
                    {String(form.watch("stockQty") ?? "") === "0" && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 text-destructive text-xs font-bold">
                        OUT OF STOCK
                      </div>
                    )}
                  </div>
                  {Number(form.watch("stockQty")) === 0 &&
                  form.watch("stockQty") !== null &&
                  String(form.watch("stockQty") ?? "") !== "" ? (
                    <button
                      type="button"
                      onClick={() => form.setValue("stockQty", null, { shouldDirty: true })}
                      className="px-3 py-2 rounded-lg border border-success text-success text-sm font-medium hover:bg-success/5 transition-colors"
                      title="Available again (unlimited stock — or type a quantity)"
                    >
                      Back in stock
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        form.setValue("stockQty", 0, { shouldDirty: true });
                        form.setValue("trackInventory", true, { shouldDirty: true });
                        form.setValue("allowBackorder", false, { shouldDirty: true });
                      }}
                      className="px-3 py-2 rounded-lg border border-destructive text-destructive text-sm font-medium hover:bg-destructive/5 transition-colors"
                      title="Mark the whole product as out of stock"
                    >
                      Out of Stock
                    </button>
                  )}
                </div>
              </Field>
              <Field
                label="Low-stock alert at"
                error={form.formState.errors.lowStockThreshold?.message}
              >
                <input
                  type="number"
                  min={0}
                  {...form.register("lowStockThreshold")}
                  placeholder="Store setting"
                  className={inputCls(false)}
                />
              </Field>
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" {...form.register("trackInventory")} className="rounded" />{" "}
                Track inventory
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" {...form.register("allowBackorder")} className="rounded" />{" "}
                Allow orders when out of stock (pre-order / back-order)
              </label>
            </div>
            {(form.watch("variants") ?? []).length > 0 && (
              <p className="text-xs text-muted-foreground">
                This product has variants — stock is tracked per variant in the Variants tab.
                Setting stock to 0 here (Out of Stock) marks the whole product out of stock,
                whatever the variant stock is. Click “Back in stock” to sell it again.
              </p>
            )}
          </TabsContent>

          {/* ── Media ──────────────────────────────────────────────── */}
          <TabsContent value="media" className="space-y-4">
            <ProductVideosField
              value={form.watch("videoUrlsRaw") ?? ""}
              error={form.formState.errors.videoUrlsRaw?.message}
              onChange={(v) =>
                form.setValue("videoUrlsRaw", v, { shouldDirty: true, shouldValidate: true })
              }
            />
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

            <div className="pt-4 border-t border-border">
              <label className="text-sm font-semibold text-foreground mb-2 block">
                Gallery images
              </label>
              <Controller
                control={form.control}
                name="galleryImageUrls"
                render={({ field }) => (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {(field.value || []).map((url, i) => (
                      <div key={i} className="relative group">
                        <img
                          src={imgUrl(url, 200)}
                          alt=""
                          className="w-full h-32 object-contain rounded-lg border border-border bg-muted/30"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (
                              !(await confirmAction({
                                title: "Remove this image?",
                                description:
                                  "It will be removed from the product when you save. The file stays in the media library.",
                                confirmLabel: "Remove image",
                              }))
                            )
                              return;
                            const newArr = [...(field.value || [])];
                            newArr.splice(i, 1);
                            field.onChange(newArr);
                          }}
                          className="absolute top-2 right-2 rounded-full bg-destructive text-destructive-foreground p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ))}
                    <MediaPicker
                      value={null}
                      label="Add gallery image"
                      onChange={(url) => {
                        if (url) {
                          field.onChange([...(field.value || []), url]);
                        }
                      }}
                    />
                  </div>
                )}
              />
            </div>
            <GalleryOrderField
              primary={form.watch("primaryImageUrl") ?? null}
              gallery={form.watch("galleryImageUrls") ?? []}
              videos={parseVideoLines(form.watch("videoUrlsRaw") ?? "").ids}
              value={form.watch("mediaOrder") ?? []}
              onChange={(order) => form.setValue("mediaOrder", order, { shouldDirty: true })}
            />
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
            <Field label="SEO keywords (comma-separated)">
              <input
                {...form.register("seoKeywords")}
                placeholder="led bulb, 9w bulb, philips bulb nepal"
                className={inputCls(false)}
              />
            </Field>
          </TabsContent>

          {/* ── Variants ───────────────────────────────────────── */}
          <TabsContent value="variants" className="space-y-4">
            <VariantsEditor form={form} />
            <SplitVariantsSetting form={form} />
          </TabsContent>

          {/* ── Delivery / Returns / Warranty / Expiry ─────────────── */}
          <TabsContent value="delivery">
            <DeliveryTab form={form} options={fulfilmentOpts} />
          </TabsContent>
          <TabsContent value="returns">
            <ReturnsTab form={form} options={fulfilmentOpts} />
          </TabsContent>
          <TabsContent value="warranty">
            <WarrantyTab form={form} />
          </TabsContent>
          <TabsContent value="expiry">
            <ExpiryTab form={form} />
          </TabsContent>

          {/* ── Specifications ──────────────────────────────────── */}
          <TabsContent value="specifications" className="space-y-4">
            <SpecificationsEditor specs={specs} onChange={setSpecs} />
          </TabsContent>
        </Tabs>
      </form>

      {customType && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-sm"
          onMouseDown={() => !customOptionMutation.isPending && setCustomType(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-option-title"
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="custom-option-title" className="text-lg font-bold text-foreground">
                  Add custom {customType}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {customType === "subcategory"
                    ? `It will be added under ${opts?.categories.find((c) => c.id === watchCat)?.label ?? "the selected category"}.`
                    : "It will be saved to the catalog and selected for this product."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                disabled={customOptionMutation.isPending}
                onClick={() => setCustomType(null)}
                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
              >
                <X className="size-4" />
              </button>
            </div>
            <label className="mt-5 block text-sm font-semibold text-foreground">Name</label>
            <input
              autoFocus
              value={customName}
              maxLength={80}
              onChange={(e) => setCustomName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && customName.trim().length >= 2)
                  customOptionMutation.mutate(customType);
              }}
              placeholder={`Enter ${customType} name`}
              className={cn(
                inputCls(customName.length > 0 && customName.trim().length < 2),
                "mt-2",
              )}
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={customOptionMutation.isPending}
                onClick={() => setCustomType(null)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-accent"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={customName.trim().length < 2 || customOptionMutation.isPending}
                onClick={() => customOptionMutation.mutate(customType)}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
              >
                {customOptionMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                {customOptionMutation.isPending ? "Adding…" : "Add & select"}
              </button>
            </div>
          </div>
        </div>
      )}

      {Object.keys(form.formState.errors).length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          Please fix:{" "}
          {Object.entries(form.formState.errors)
            .map(
              ([k, e]) =>
                `${FIELD_TAB[k] ?? k} — ${(e as { message?: string })?.message ?? "invalid"}`,
            )
            .join("; ")}
        </div>
      )}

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

// ─── Specifications Editor ────────────────────────────────────────────────────

type SpecRow = { groupName: string; label: string; value: string };

const COMMON_GROUPS = [
  "General",
  "Electrical",
  "Physical",
  "Lighting",
  "Installation",
  "Warranty",
  "Performance",
  "Compatibility",
];

function SpecificationsEditor({
  specs,
  onChange,
}: {
  specs: SpecRow[];
  onChange: (specs: SpecRow[]) => void;
}) {
  const [jsonText, setJsonText] = React.useState("");
  const [jsonError, setJsonError] = React.useState<string | null>(null);

  function rowsFromJson(input: unknown): SpecRow[] {
    const clean = (group: unknown, label: unknown, value: unknown): SpecRow | null => {
      const name = String(label ?? "").trim();
      const val = String(value ?? "").trim();
      return name && val
        ? { groupName: String(group ?? "").trim() || "General", label: name, value: val }
        : null;
    };
    if (Array.isArray(input)) {
      return input
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const row = item as Record<string, unknown>;
          return clean(row["groupName"] ?? row["group"], row["label"] ?? row["name"], row["value"]);
        })
        .filter((row): row is SpecRow => row !== null);
    }
    if (input && typeof input === "object") {
      const rows: SpecRow[] = [];
      for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
        if (value && typeof value === "object" && !Array.isArray(value)) {
          for (const [label, nestedValue] of Object.entries(value as Record<string, unknown>)) {
            const row = clean(key, label, nestedValue);
            if (row) rows.push(row);
          }
        } else {
          const row = clean("General", key, value);
          if (row) rows.push(row);
        }
      }
      return rows;
    }
    return [];
  }

  function addJson() {
    try {
      const rows = rowsFromJson(JSON.parse(jsonText));
      if (rows.length === 0) throw new Error("No valid label/value specifications found.");
      onChange([...specs, ...rows]);
      setJsonText("");
      setJsonError(null);
      toast.success(`${rows.length} specification${rows.length === 1 ? "" : "s"} added.`);
    } catch (error) {
      setJsonError(error instanceof Error ? error.message : "Invalid JSON.");
    }
  }

  async function copyJson() {
    const json = JSON.stringify(
      specs.map(({ groupName, label, value }) => ({ groupName, label, value })),
      null,
      2,
    );
    try {
      await navigator.clipboard.writeText(json);
      toast.success("Specifications JSON copied.");
    } catch {
      setJsonText(json);
      setJsonError("Clipboard permission was blocked. JSON is shown below.");
    }
  }

  async function clearAllSpecifications() {
    if (
      specs.length > 0 &&
      !(await confirmAction({
        title: "Clear all specifications?",
        description: `This will remove all ${specs.length} specification rows. Save the product to apply this change.`,
        confirmLabel: "Clear all",
      }))
    ) {
      return;
    }
    onChange([]);
    setJsonText("");
    setJsonError(null);
    toast.success("All specifications cleared. Save the product to apply.");
  }

  function addRow() {
    onChange([...specs, { groupName: "General", label: "", value: "" }]);
  }

  async function removeRow(i: number) {
    const row = specs[i];
    if (
      (row?.label || row?.value) &&
      !(await confirmAction({
        title: "Remove this specification?",
        itemName: [row.label, row.value].filter(Boolean).join(": "),
        confirmLabel: "Remove",
      }))
    )
      return;
    onChange(specs.filter((_, idx) => idx !== i));
  }

  function updateRow(i: number, field: keyof SpecRow, val: string) {
    const next = specs.map((s, idx) => (idx === i ? { ...s, [field]: val } : s));
    onChange(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Specifications</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Add technical specs shown on the product page (e.g. Wattage: 9W, Material: Aluminum).
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={clearAllSpecifications}
            disabled={specs.length === 0 && !jsonText}
            className="flex items-center gap-1.5 rounded-lg border border-destructive/40 px-3 py-2 text-sm font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
          >
            <Trash2 className="size-3.5" /> Clear All
          </button>
          <button
            type="button"
            onClick={copyJson}
            disabled={specs.length === 0}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50"
          >
            <Copy className="size-3.5" /> Copy JSON
          </button>
          <button
            type="button"
            onClick={addRow}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Add Row
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-muted/20 p-4">
        <div className="mb-2 flex items-center gap-2">
          <Braces className="size-4 text-primary" />
          <h4 className="text-sm font-semibold">Add specifications from JSON</h4>
        </div>
        <textarea
          value={jsonText}
          onChange={(event) => {
            setJsonText(event.target.value);
            setJsonError(null);
          }}
          rows={5}
          spellCheck={false}
          placeholder={'{"Brand":"Philips","Wattage":"9W","Voltage":"220V"}'}
          className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className={cn("text-xs", jsonError ? "text-destructive" : "text-muted-foreground")}>
            {jsonError ??
              "Simple label/value JSON goes to General by default. Arrays and grouped JSON are also supported."}
          </p>
          <div className="flex items-center gap-2">
            {jsonText && (
              <button
                type="button"
                onClick={() => {
                  setJsonText("");
                  setJsonError(null);
                }}
                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-accent"
              >
                Clear JSON
              </button>
            )}
            <button
              type="button"
              onClick={addJson}
              disabled={!jsonText.trim()}
              className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
            >
              Add from JSON
            </button>
          </div>
        </div>
      </div>

      {specs.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
          <GripVertical className="size-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">No specifications yet.</p>
          <p className="text-xs mt-1">
            Click "Add Row" to add spec rows like Wattage, Color Temp, etc.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-hidden">
          {/* Header */}
          <div className="grid grid-cols-[180px_1fr_1fr_40px] gap-2 px-4 py-2.5 border-b border-border bg-muted/40">
            {["Group", "Label", "Value", ""].map((h) => (
              <span
                key={h}
                className="text-xs font-semibold text-muted-foreground uppercase tracking-wide"
              >
                {h}
              </span>
            ))}
          </div>
          <div className="divide-y divide-border">
            {specs.map((spec, i) => (
              <div
                key={i}
                className="grid grid-cols-[180px_1fr_1fr_40px] gap-2 px-4 py-2.5 items-center"
              >
                {/* Group selector */}
                <select
                  value={spec.groupName}
                  onChange={(e) => updateRow(i, "groupName", e.target.value)}
                  className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:ring-1 focus:ring-ring"
                >
                  {COMMON_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                  {!COMMON_GROUPS.includes(spec.groupName) && (
                    <option value={spec.groupName}>{spec.groupName}</option>
                  )}
                </select>
                {/* Label */}
                <input
                  type="text"
                  placeholder="e.g. Wattage"
                  value={spec.label}
                  onChange={(e) => updateRow(i, "label", e.target.value)}
                  className="rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground"
                />
                {/* Value */}
                <input
                  type="text"
                  placeholder="e.g. 9W"
                  value={spec.value}
                  onChange={(e) => updateRow(i, "value", e.target.value)}
                  className="rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground"
                />
                {/* Remove */}
                <button
                  type="button"
                  onClick={() => removeRow(i)}
                  className="rounded-md p-1.5 hover:bg-destructive/10 transition-colors group"
                  title="Remove row"
                >
                  <Trash2 className="size-3.5 text-muted-foreground group-hover:text-destructive" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick-add common specs */}
      {specs.length < 20 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Quick add common specs:</p>
          <div className="flex flex-wrap gap-1.5">
            {[
              { groupName: "Electrical", label: "Wattage", value: "" },
              { groupName: "Electrical", label: "Voltage", value: "220-240V" },
              { groupName: "Lighting", label: "Color Temperature", value: "" },
              { groupName: "Lighting", label: "Lumens", value: "" },
              { groupName: "Lighting", label: "Base Type", value: "" },
              { groupName: "Physical", label: "Material", value: "" },
              { groupName: "Physical", label: "Color", value: "" },
              { groupName: "Physical", label: "Dimensions", value: "" },
              { groupName: "Physical", label: "Weight", value: "" },
              { groupName: "Warranty", label: "Warranty", value: "1 Year" },
            ]
              .filter((preset) => !specs.some((s) => s.label === preset.label))
              .map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChange([...specs, preset])}
                  className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                >
                  + {preset.label}
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Placement: publish / featured / homepage sections ───────────────────────

const STRATEGY_HINT: Record<string, string> = {
  "on-sale": "auto-fills with discounted products",
  "best-selling": "auto-fills with best sellers",
  newest: "auto-fills with newest products",
  "top-rated": "auto-fills with highest rated",
  category: "auto-fills from a category",
  manual: "shows only products you pick",
};

type FormApi = ReturnType<typeof useForm<ProductValues>>;

function PlacementCard({
  form,
  sections,
}: {
  form: FormApi;
  sections: {
    id: string;
    heading: string;
    strategy: string;
    isActive: boolean;
    limitCount: number;
  }[];
}) {
  const selected = form.watch("sectionIds") ?? [];
  const toggle = (id: string) =>
    form.setValue(
      "sectionIds",
      selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id],
      { shouldDirty: true },
    );

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Where to show this product</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Ticked sections show this product first, ahead of their automatic picks.
        </p>
      </div>
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            {...form.register("isPublished")}
            className="size-4 accent-primary"
          />
          Published (visible in the store)
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            {...form.register("isFeatured")}
            className="size-4 accent-primary"
          />
          Featured
        </label>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {sections.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No homepage sections yet — create them in Homepage → Homepage Sections.
          </p>
        ) : (
          sections.map((s) => {
            const on = selected.includes(s.id);
            return (
              <label
                key={s.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
                  on ? "border-primary bg-primary/5" : "border-border hover:bg-accent/50",
                )}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggle(s.id)}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                    {s.heading}
                    {!s.isActive && (
                      <Badge variant="outline" className="text-[10px] text-muted-foreground">
                        Hidden
                      </Badge>
                    )}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Shows {s.limitCount} · {STRATEGY_HINT[s.strategy] ?? s.strategy}
                  </span>
                </span>
              </label>
            );
          })
        )}
      </div>
      {!form.watch("isPublished") && selected.length > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-warning">
          <EyeOff className="size-3.5" /> Draft products don't appear in sections until published.
        </p>
      )}
    </div>
  );
}

/** Where each field lives, for the "Please fix" summary. */
const FIELD_TAB: Record<string, string> = {
  zoneRules: "Delivery & Shipping",
  processingDays: "Delivery & Shipping",
  returnPolicyId: "Returns",
  returnCustomDays: "Returns",
  warrantyDuration: "Warranty",
  guaranteeDuration: "Warranty",
  expiryDate: "Expiry",
  shelfLifeValue: "Expiry",
  variants: "Variants",
  attributes: "Variants",
  compareAtPrice: "Pricing (MRP)",
  price: "Pricing",
  lowStockThreshold: "Inventory",
};

// ─── Badge helpers ─────────────────────────────────────────────────────────────

/** Shown on the storefront when a preset badge has no label typed */
const BADGE_DEFAULT_LABEL = { sale: "Sale", new: "New", hot: "Hot", off: "Off" } as const;

const BADGE_COLORS = [
  "#e11d48",
  "#dc2626",
  "#ea580c",
  "#f59e0b",
  "#16a34a",
  "#0d9488",
  "#2563eb",
  "#4f46e5",
  "#7c3aed",
  "#db2777",
  "#111827",
  "#78350f",
];

function BadgeColorPicker({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange: (color: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/30 p-3">
      <span className="text-sm font-semibold">Badge colour</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {BADGE_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            onClick={() => onChange(c)}
            className={cn(
              "size-7 rounded-full border border-border shadow-sm transition-transform hover:scale-110",
              value.toLowerCase() === c && "ring-2 ring-primary ring-offset-2",
            )}
            style={{ background: c }}
          />
        ))}
        <label
          title="Pick any colour"
          className="relative size-7 cursor-pointer overflow-hidden rounded-full border border-border bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] shadow-sm"
        >
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        Preview:
        <ProductBadge badge={{ label, tone: "custom", color: value }} size="md" />
      </div>
    </div>
  );
}

// ─── YouTube videos ───────────────────────────────────────────────────────────

function ProductVideosField({
  value,
  error,
  onChange,
}: {
  value: string;
  error?: string | undefined;
  onChange: (v: string) => void;
}) {
  // Stored as one link per line; the line order is the gallery order.
  const { ids } = parseVideoLines(value);
  const [draft, setDraft] = React.useState("");
  const [draftError, setDraftError] = React.useState("");
  const write = (next: string[]) => onChange(next.map(youtubeWatchUrl).join("\n"));

  const add = () => {
    const found = parseVideoLines(draft);
    if (found.invalid.length > 0) {
      setDraftError(`Not a YouTube link: ${found.invalid[0]}`);
      return;
    }
    const fresh = found.ids.filter((id) => !ids.includes(id));
    if (fresh.length === 0) {
      setDraftError(found.ids.length ? "That video is already added." : "Paste a YouTube link.");
      return;
    }
    write([...ids, ...fresh]);
    setDraft("");
    setDraftError("");
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    const next = [...ids];
    [next[i], next[j]] = [next[j]!, next[i]!];
    write(next);
  };

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div>
        <label className="block text-sm font-semibold text-foreground" htmlFor="product-video-add">
          YouTube videos
        </label>
        <p className="text-xs text-muted-foreground">
          Paste a YouTube link (watch, youtu.be, Shorts or live) and click Add. Videos show after
          the photos in the gallery, in the order below — use the arrows to reorder.
        </p>
      </div>
      <div className="flex gap-2">
        <input
          id="product-video-add"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setDraftError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="https://www.youtube.com/watch?v=…"
          className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="button"
          onClick={add}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          Add
        </button>
      </div>
      {(draftError || error) && <p className="text-xs text-destructive">{draftError || error}</p>}
      {ids.length === 0 ? (
        <p className="text-xs text-muted-foreground">No videos yet.</p>
      ) : (
        <ol className="space-y-2">
          {ids.map((id, i) => (
            <li
              key={id}
              className="flex items-center gap-3 rounded-lg border border-border bg-card p-2"
            >
              <span className="w-5 text-center text-xs font-bold text-muted-foreground">
                {i + 1}
              </span>
              <a
                href={`https://www.youtube.com/watch?v=${id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="relative block h-12 w-20 shrink-0 overflow-hidden rounded-md border border-border"
                title="Open on YouTube"
              >
                <img src={youtubeThumb(id, "mq")} alt="" className="size-full object-cover" />
                <span className="absolute inset-0 grid place-items-center bg-black/25 text-sm text-white">
                  ▶
                </span>
              </a>
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
                youtu.be/{id}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label="Move video up"
                  className="rounded border border-border px-1.5 py-1 text-xs hover:bg-accent disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === ids.length - 1}
                  aria-label="Move video down"
                  className="rounded border border-border px-1.5 py-1 text-xs hover:bg-accent disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => write(ids.filter((x) => x !== id))}
                  aria-label="Remove video"
                  className="rounded border border-border p-1 text-destructive hover:bg-destructive/10"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ─── Gallery order (photos + videos) ──────────────────────────────────────────

function GalleryOrderField({
  primary,
  gallery,
  videos,
  value,
  onChange,
}: {
  primary: string | null;
  gallery: string[];
  videos: string[];
  value: string[];
  onChange: (order: string[]) => void;
}) {
  const all = [
    ...new Set([
      ...(primary ? [imageKey(primary)] : []),
      ...gallery.map(imageKey),
      ...videos.map(videoKey),
    ]),
  ];
  const keys = applyMediaOrder(all, (k) => k, value);
  if (keys.length < 2) return null;

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= keys.length) return;
    const next = [...keys];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div>
        <p className="text-sm font-semibold text-foreground">Gallery order (photos + videos)</p>
        <p className="text-xs text-muted-foreground">
          The order shoppers see on the product page — put a video first, a photo second, any way
          you like. Product cards in the shop always use the primary image.
        </p>
      </div>
      <ol className="space-y-2">
        {keys.map((k, i) => {
          const isVideo = k.startsWith("video:");
          const ref = k.slice(k.indexOf(":") + 1);
          return (
            <li
              key={k}
              className="flex items-center gap-3 rounded-lg border border-border bg-card p-2"
            >
              <span className="w-5 text-center text-xs font-bold text-muted-foreground">
                {i + 1}
              </span>
              <span className="relative block h-12 w-16 shrink-0 overflow-hidden rounded-md border border-border bg-muted/30">
                <img
                  src={isVideo ? youtubeThumb(ref, "mq") : imgUrl(ref, 120)}
                  alt=""
                  className={isVideo ? "size-full object-cover" : "size-full object-contain"}
                />
                {isVideo && (
                  <span className="absolute inset-0 grid place-items-center bg-black/25 text-xs text-white">
                    ▶
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1 text-xs">
                <span
                  className={
                    isVideo
                      ? "rounded bg-red-100 px-1.5 py-0.5 font-semibold text-red-700"
                      : "rounded bg-muted px-1.5 py-0.5 font-semibold text-muted-foreground"
                  }
                >
                  {isVideo
                    ? "Video"
                    : primary && k === imageKey(primary)
                      ? "Primary photo"
                      : "Photo"}
                </span>
                {i === 0 && <span className="ml-2 text-muted-foreground">Shown first</span>}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label="Move up"
                  className="rounded border border-border px-1.5 py-1 text-xs hover:bg-accent disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === keys.length - 1}
                  aria-label="Move down"
                  className="rounded border border-border px-1.5 py-1 text-xs hover:bg-accent disabled:opacity-30"
                >
                  ↓
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ─── Listing: one card per option value ──────────────────────────────────────

/**
 * "Show each Colour as its own product card" — the variants stay in this one
 * product (one stock, one page), but shop listings show a card per value.
 * Clicking a card opens the product with that value already selected.
 */
function SplitVariantsSetting({ form }: { form: ReturnType<typeof useForm<ProductValues>> }) {
  const attributes = form.watch("attributes") ?? [];
  const current = form.watch("splitVariantsBy") ?? "";
  const named = attributes.filter((a) => a.name.trim());
  if (named.length === 0) return null;
  const chosen = named.find((a) => slugify(a.name) === current);
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-sm font-semibold text-foreground">
        Show variants as separate products in the shop
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Each value gets its own card in listings (e.g. “{form.watch("name") || "Product"} – Black”,
        “– White”). Everything is still managed here in one product, and on the product page the
        clicked value is pre-selected with the others available to switch.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {[
          { label: "Off — one card", value: "" },
          ...named.map((a) => ({ label: `One card per ${a.name}`, value: slugify(a.name) })),
        ].map((o) => (
          <button
            key={o.value || "off"}
            type="button"
            onClick={() => form.setValue("splitVariantsBy", o.value || null, { shouldDirty: true })}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
              (current || "") === o.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:border-primary",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      {chosen && (
        <p className="mt-2 text-xs text-muted-foreground">
          {chosen.values.length} cards:{" "}
          {chosen.values
            .map((v) => v.label)
            .filter(Boolean)
            .join(", ")}
        </p>
      )}
    </div>
  );
}
