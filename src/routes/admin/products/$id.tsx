/**
 * PRODUCT CREATE / EDIT FORM — LightMart Admin
 * /admin/products/new (id = "new") | /admin/products/:id
 */

import * as React from "react";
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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminErrorState } from "@/components/admin/shared/AdminStates";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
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
    const { isNull } = await import("drizzle-orm");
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
<<<<<<< HEAD
    const { dbGetProductZoneRules } = await import("@/lib/db/repositories/shipping.repo");
    const zoneRules = await dbGetProductZoneRules([id]);
    return { ...product, sectionIds, zoneRules };
=======
    return { ...product, sectionIds };
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
<<<<<<< HEAD
});

// Schema shared with the form (client) and upsertProduct (server).
=======
});

/** Blank number inputs arrive as "" — treat them as "not set" instead of 0. */
const blankToNull = (v: unknown) =>
  v === "" || v === null || v === undefined || (typeof v === "number" && Number.isNaN(v)) ? null : v;
const optionalNumber = z.preprocess(blankToNull, z.coerce.number().min(0).nullable().optional());
const optionalInt = z.preprocess(blankToNull, z.coerce.number().int().min(0).nullable().optional());

const variantRowSchema = z.object({
  attributes: z.record(z.string(), z.string()),
  sku: z.string().max(80).nullable().optional(),
  price: z.coerce.number().positive("Price required"),
  compareAtPrice: optionalNumber,
  stockQty: optionalInt,
});

const attributeSchema = z.object({
  name: z.string().trim().min(1, "Name required").max(40),
  options: z.array(z.string().trim().min(1).max(40)).min(1, "Add at least one option").max(30),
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
  compareAtPrice: optionalNumber,
  price: z.coerce.number({ invalid_type_error: "Price required" }).positive("Price must be above 0"),
  // Inventory
  stockQty: optionalInt,
  trackInventory: z.boolean().optional(),
  // Display
  badgeTone: z.enum(["sale", "new", "off", "hot", ""]).optional(),
  badgeLabel: z.string().max(30).nullable().optional(),
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  // Shipping
  weightKg: optionalNumber,
  freeShipping: z.boolean().optional(),
  // Tags
  tagsRaw: z.string().optional(), // comma-separated
  // SEO
  seoTitle: z.string().max(80).nullable().optional(),
  seoDescription: z.string().max(200).nullable().optional(),
  seoKeywords: z.string().max(300).nullable().optional(),
  // Homepage placement
  sectionIds: z.array(z.string()).optional(),
  // Variants (empty = simple product)
  attributes: z.array(attributeSchema).max(3).optional(),
  variants: z.array(variantRowSchema).max(200).optional(),
  // Images
  primaryImageUrl: z.string().nullable().optional(),
  galleryImageUrls: z.array(z.string()).optional(),
});

type ProductValues = z.infer<typeof productSchema>;
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b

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
      longDescription: data.longDescription || "",
      brandId: data.brandId || null,
      sku: data.sku || null,
      categoryId: data.categoryId,
      subcategoryId: data.subcategoryId || null,
      price: data.price,
      compareAtPrice: data.compareAtPrice || null,
      discountPercent,
      stockQty: data.stockQty ?? null,
      trackInventory: data.trackInventory ?? true,
      badgeLabel: data.badgeLabel ?? null,
      badgeTone: (data.badgeTone === "" ? null : data.badgeTone) as
        "sale" | "new" | "off" | "hot" | null,
      isPublished: data.isPublished ?? false,
      isFeatured: data.isFeatured ?? false,
      weightKg: data.weightKg ?? null,
      freeShipping: data.shippingChargeType === "free",
      tags,
      seoTitle: data.seoTitle || null,
      seoDescription: data.seoDescription || null,
      seoKeywords: data.seoKeywords || null,
<<<<<<< HEAD
      fulfilment: {
        shippingChargeType: data.shippingChargeType,
        deliveryMode: data.deliveryMode,
        processingDays: data.processingDays ?? null,
        allowBackorder: data.allowBackorder ?? false,
        lowStockThreshold: data.lowStockThreshold ?? null,
        returnMode: data.returnMode,
        returnPolicyId: data.returnMode === "policy" ? data.returnPolicyId || null : null,
        returnCustomDays: data.returnMode === "custom" ? (data.returnCustomDays ?? 0) : null,
        returnCustomNote: data.returnMode === "custom" ? data.returnCustomNote || null : null,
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

    const { dbSetProductSections, dbUpsertProductAttributes, dbUpsertProductVariants } =
      await import("@/lib/db/repositories/catalog-write.repo");
    const { dbSetProductZoneRules } = await import("@/lib/db/repositories/shipping.repo");
    async function saveExtras(productId: string) {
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
=======
    };

    const {
      dbSetProductSections,
      dbUpsertProductAttributes,
      dbUpsertProductVariants,
    } = await import("@/lib/db/repositories/catalog-write.repo");
    const slugify = (v: string) =>
      v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "option";
    async function saveExtras(productId: string) {
      if (data.sectionIds) await dbSetProductSections(productId, data.sectionIds);
      if (data.attributes) {
        const attrs = data.attributes.map((a) => ({
          name: a.name,
          slug: slugify(a.name),
          options: a.options.map((o) => ({ value: o, label: o })),
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
        }));
        await dbUpsertProductAttributes(productId, attrs);
        await dbUpsertProductVariants(
          productId,
          attrs.length === 0
            ? []
            : (data.variants ?? []).map((v) => ({
                sku: v.sku || null,
<<<<<<< HEAD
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
=======
                price: v.price,
                compareAtPrice: v.compareAtPrice ?? null,
                stockQty: v.stockQty ?? null,
                // Form keys variants by attribute name; storefront uses slugs.
                attributes: Object.fromEntries(
                  Object.entries(v.attributes).map(([name, val]) => [slugify(name), val]),
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
                ),
              })),
        );
      }
    }
<<<<<<< HEAD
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
=======
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b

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
<<<<<<< HEAD
      await saveExtrasSafe(created.id);
=======
      await saveExtras(created.id);
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
<<<<<<< HEAD
    await saveExtrasSafe(data.id);
=======
    await saveExtras(data.id);
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
      seoTitle: null,
      seoDescription: null,
      seoKeywords: null,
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
        seoTitle: product.seoTitle ?? null,
        seoDescription: product.seoDescription ?? null,
        seoKeywords: product.seoKeywords ?? null,
        sectionIds: product.sectionIds,
        attributes: product.attributes.map((a) => ({
          name: a.name,
<<<<<<< HEAD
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
=======
          options: a.options.map((o) => o.label),
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
<<<<<<< HEAD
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
=======
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            stockQty: v.stockQty,
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
<<<<<<< HEAD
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
=======
          <TabsList className="flex-wrap gap-1">
            {["basic", "pricing", "inventory", "variants", "specifications", "media", "seo"].map((t) => (
              <TabsTrigger key={t} value={t} className="capitalize">
                {t}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
            </div>

            <PlacementCard form={form} sections={opts?.sections ?? []} />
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
              </p>
            )}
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
                          src={url}
                          alt=""
                          className="w-full h-32 object-contain rounded-lg border border-border bg-muted/30"
                        />
                        <button
                          type="button"
                          onClick={() => {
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
<<<<<<< HEAD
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
=======
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
          </TabsContent>

          {/* ── Specifications ──────────────────────────────────── */}
          <TabsContent value="specifications" className="space-y-4">
            <SpecificationsEditor specs={specs} onChange={setSpecs} />
          </TabsContent>
        </Tabs>
      </form>

      {Object.keys(form.formState.errors).length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          Please fix:{" "}
          {Object.entries(form.formState.errors)
<<<<<<< HEAD
            .map(
              ([k, e]) =>
                `${FIELD_TAB[k] ?? k} — ${(e as { message?: string })?.message ?? "invalid"}`,
            )
=======
            .map(([k, e]) => `${k} — ${(e as { message?: string })?.message ?? "invalid"}`)
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
  function addRow() {
    onChange([...specs, { groupName: "General", label: "", value: "" }]);
  }

  function removeRow(i: number) {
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
        <button
          type="button"
          onClick={addRow}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
        >
          <Plus className="size-3.5" /> Add Row
        </button>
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
<<<<<<< HEAD
  sections: {
    id: string;
    heading: string;
    strategy: string;
    isActive: boolean;
    limitCount: number;
  }[];
=======
  sections: { id: string; heading: string; strategy: string; isActive: boolean; limitCount: number }[];
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
<<<<<<< HEAD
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
=======
          <input type="checkbox" {...form.register("isPublished")} className="size-4 accent-primary" />
          Published (visible in the store)
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" {...form.register("isFeatured")} className="size-4 accent-primary" />
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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

<<<<<<< HEAD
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
=======
// ─── Variants editor ──────────────────────────────────────────────────────────

type VariantRow = NonNullable<ProductValues["variants"]>[number];

/** Every combination of the attribute options, e.g. 9W/Warm, 9W/Cool, 12W/Warm… */
function combinations(attrs: { name: string; options: string[] }[]): Record<string, string>[] {
  return attrs.reduce<Record<string, string>[]>(
    (acc, attr) => acc.flatMap((combo) => attr.options.map((o) => ({ ...combo, [attr.name]: o }))),
    [{}],
  );
}

const comboKey = (a: Record<string, string>) =>
  JSON.stringify(Object.keys(a).sort().map((k) => [k, a[k]]));

function VariantsEditor({ form }: { form: FormApi }) {
  const attributes = form.watch("attributes") ?? [];
  const variants = form.watch("variants") ?? [];
  const basePrice = form.watch("price");
  const baseCompare = form.watch("compareAtPrice");
  const [drafts, setDrafts] = React.useState<string[]>(() => attributes.map((a) => a.options.join(", ")));
  React.useEffect(() => {
    setDrafts(attributes.map((a) => a.options.join(", ")));
    // only when the attribute list itself is replaced (load / add / remove)
  }, [attributes.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const setAttributes = (next: { name: string; options: string[] }[]) =>
    form.setValue("attributes", next, { shouldDirty: true });
  const setVariants = (next: VariantRow[]) => form.setValue("variants", next, { shouldDirty: true });

  function regenerate(attrs: { name: string; options: string[] }[]) {
    const valid = attrs.filter((a) => a.name.trim() && a.options.length > 0);
    if (valid.length === 0) {
      setVariants([]);
      return;
    }
    const existing = new Map(variants.map((v) => [comboKey(v.attributes), v]));
    setVariants(
      combinations(valid).map(
        (combo) =>
          existing.get(comboKey(combo)) ?? {
            attributes: combo,
            sku: null,
            price: Number(basePrice) || 0,
            compareAtPrice: baseCompare ?? null,
            stockQty: null,
          },
      ),
    );
  }

  function updateVariant(i: number, patch: Partial<VariantRow>) {
    setVariants(variants.map((v, idx) => (idx === i ? { ...v, ...patch } : v)));
  }

  const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Variants</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Use this when a product comes in options (e.g. Wattage 9W / 12W, Colour Warm / Cool). Each
          combination gets its own price, SKU and stock. Leave empty for a simple product.
        </p>
      </div>

      <div className="space-y-3">
        {attributes.map((attr, i) => (
          <div key={i} className="grid grid-cols-[180px_1fr_auto] items-start gap-2">
            <input
              value={attr.name}
              placeholder="Option name, e.g. Wattage"
              onChange={(e) => {
                const next = attributes.map((a, idx) => (idx === i ? { ...a, name: e.target.value } : a));
                setAttributes(next);
              }}
              onBlur={() => regenerate(attributes)}
              className={inputCls(false)}
            />
            <input
              value={drafts[i] ?? ""}
              placeholder="Values, comma-separated: 9W, 12W, 15W"
              onChange={(e) => setDrafts((d) => d.map((x, idx) => (idx === i ? e.target.value : x)))}
              onBlur={() => {
                const options = [
                  ...new Set((drafts[i] ?? "").split(",").map((o) => o.trim()).filter(Boolean)),
                ];
                const next = attributes.map((a, idx) => (idx === i ? { ...a, options } : a));
                setAttributes(next);
                regenerate(next);
              }}
              className={inputCls(false)}
            />
            <button
              type="button"
              title="Remove option"
              onClick={() => {
                const next = attributes.filter((_, idx) => idx !== i);
                setAttributes(next);
                regenerate(next);
              }}
              className="rounded-md p-2 hover:bg-destructive/10"
            >
              <Trash2 className="size-4 text-muted-foreground" />
            </button>
          </div>
        ))}
        {attributes.length < 3 && (
          <button
            type="button"
            onClick={() => setAttributes([...attributes, { name: "", options: [] }])}
            className="flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Plus className="size-3.5" /> Add option (max 3)
          </button>
        )}
      </div>

      {variants.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">Variant</th>
                <th className="px-3 py-2 text-left font-semibold">SKU</th>
                <th className="px-3 py-2 text-left font-semibold">Price *</th>
                <th className="px-3 py-2 text-left font-semibold">MRP</th>
                <th className="px-3 py-2 text-left font-semibold">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {variants.map((v, i) => (
                <tr key={comboKey(v.attributes)}>
                  <td className="whitespace-nowrap px-3 py-2 font-medium">
                    {Object.values(v.attributes).join(" / ")}
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      value={v.sku ?? ""}
                      onChange={(e) => updateVariant(i, { sku: e.target.value || null })}
                      className={inputCls(false) + " min-w-28"}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={Number.isFinite(v.price) ? v.price : ""}
                      onChange={(e) => updateVariant(i, { price: Number(e.target.value) })}
                      className={inputCls(!(v.price > 0)) + " min-w-24"}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={v.compareAtPrice ?? ""}
                      onChange={(e) => updateVariant(i, { compareAtPrice: numOrNull(e.target.value) })}
                      className={inputCls(false) + " min-w-24"}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="∞"
                      value={v.stockQty ?? ""}
                      onChange={(e) => updateVariant(i, { stockQty: numOrNull(e.target.value) })}
                      className={inputCls(false) + " min-w-20"}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {variants.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {variants.length} variants. Customers must pick an option before adding to cart. Blank
          stock = unlimited.
        </p>
      )}
    </div>
  );
}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
