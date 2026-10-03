import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { Search, Ticket, Tag, Plus, Pencil, Archive, Loader2, Globe, Package, PowerOff, Power } from "lucide-react";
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
import { toast } from "sonner";

const listPromosSchema = z.object({
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  search: z.string().optional(),
});

export const listPromos = createServerFn({ method: "GET" })
  .validator(listPromosSchema)
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.view");
    const { db } = await import("@/lib/db/client");
    const { vouchers, voucherProductRestrictions } = await import("@/lib/db/schema/promotions");
    const { products } = await import("@/lib/db/schema/catalog");
    const { eq, or, like, desc, sql, and, isNull } = await import("drizzle-orm");
    const conditions = [isNull(vouchers.deletedAt)];
    if (data.search) {
      conditions.push(or(like(vouchers.code, `%${data.search}%`), like(vouchers.description, `%${data.search}%`))!);
    }
    const where = and(...conditions);
    const offset = (data.page - 1) * data.limit;
    const rows = await db.select().from(vouchers).where(where).orderBy(desc(vouchers.createdAt)).limit(data.limit).offset(offset);
    const countRow = await db.select({ count: sql<number>`count(*)` }).from(vouchers).where(where).get();
    const enriched = await Promise.all(
      rows.map(async (v) => {
        if (v.appliesTo === "products") {
          const restrictions = await db
            .select({ productId: voucherProductRestrictions.productId, productName: products.name })
            .from(voucherProductRestrictions)
            .leftJoin(products, eq(voucherProductRestrictions.productId, products.id))
            .where(eq(voucherProductRestrictions.voucherId, v.id));
          return { ...v, restrictedProducts: restrictions };
        }
        return { ...v, restrictedProducts: [] as { productId: string; productName: string | null }[] };
      })
    );
    return { rows: enriched, total: countRow?.count ?? 0, page: data.page, limit: data.limit };
  });

export const searchProductsForPromo = createServerFn({ method: "GET" })
  .validator(z.object({ q: z.string().optional() }))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("@/lib/admin/auth.server");
    await requireAdmin();
    const { db } = await import("@/lib/db/client");
    const { products } = await import("@/lib/db/schema/catalog");
    const { like, isNull, and, eq } = await import("drizzle-orm");
    const conditions: any[] = [isNull(products.deletedAt)];
    if (data.q) { conditions.push(like(products.name, `%${data.q}%`)); }
    const rows = await db.select({ id: products.id, name: products.name, sku: products.sku }).from(products).where(and(...conditions)).limit(30);
    return rows;
  });

const promoSchema = z.object({
  code: z.string().min(2, "Code is required").max(30),
  description: z.string().max(200).nullable().optional(),
  appliesTo: z.enum(["all", "products"]),
  restrictedProductIds: z.array(z.string()),
  type: z.enum(["percent", "fixed", "free_shipping"]),
  value: z.coerce.number().min(0, "Value cannot be negative"),
  minOrderAmount: z.coerce.number().nullable().optional(),
  maxUses: z.coerce.number().nullable().optional(),
  perUserLimit: z.coerce.number().min(1),
  validFrom: z.string().nullable().optional(),
  validUntil: z.string().nullable().optional(),
  isActive: z.boolean(),
});

type PromoValues = z.infer<typeof promoSchema>;

export const savePromo = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().optional(), data: promoSchema }))
  .handler(async ({ data: { id, data } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.update");
    const { db } = await import("@/lib/db/client");
    const { vouchers, voucherProductRestrictions } = await import("@/lib/db/schema/promotions");
    const { eq } = await import("drizzle-orm");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    const normalizedCode = data.code.trim().toUpperCase();
    if (id) {
      await db.update(vouchers).set({
        code: normalizedCode, description: data.description ?? null, type: data.type, value: data.value,
        appliesTo: data.appliesTo, minOrderAmount: data.minOrderAmount ?? null, maxUses: data.maxUses ?? null,
        perUserLimit: data.perUserLimit, validFrom: data.validFrom || null, validUntil: data.validUntil || null,
        isActive: data.isActive, updatedAt: new Date().toISOString(),
      }).where(eq(vouchers.id, id));
      await db.delete(voucherProductRestrictions).where(eq(voucherProductRestrictions.voucherId, id));
      if (data.appliesTo === "products" && data.restrictedProductIds?.length) {
        for (const productId of data.restrictedProductIds) {
          await db.insert(voucherProductRestrictions).values({
            id: `vpr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, voucherId: id, productId,
          });
        }
      }
      await writeAuditLog({ userId: admin.id, action: "update", resource: "promotions", resourceId: id, newValue: data });
      return { success: true, id };
    }
    const newId = `promo_${Date.now().toString(36)}`;
    try {
      await db.insert(vouchers).values({
        id: newId, code: normalizedCode, description: data.description ?? null, type: data.type,
        value: data.value, appliesTo: data.appliesTo, minOrderAmount: data.minOrderAmount ?? null,
        maxUses: data.maxUses ?? null, perUserLimit: data.perUserLimit,
        validFrom: data.validFrom || null, validUntil: data.validUntil || null,
        isActive: data.isActive, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      });
    } catch (e: any) {
      if (e.message?.includes("UNIQUE constraint failed: vouchers.code")) { throw new Error("A promo code with that code already exists."); }
      throw e;
    }
    if (data.appliesTo === "products" && data.restrictedProductIds?.length) {
      for (const productId of data.restrictedProductIds) {
        await db.insert(voucherProductRestrictions).values({
          id: `vpr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, voucherId: newId, productId,
        });
      }
    }
    await writeAuditLog({ userId: admin.id, action: "create", resource: "promotions", resourceId: newId, newValue: data });
    return { success: true, id: newId };
  });

export const archivePromo = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.delete");
    const { db } = await import("@/lib/db/client");
    const { vouchers } = await import("@/lib/db/schema/promotions");
    const { eq } = await import("drizzle-orm");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await db.update(vouchers).set({ deletedAt: new Date().toISOString(), isActive: false }).where(eq(vouchers.id, id));
    await writeAuditLog({ userId: admin.id, action: "delete", resource: "promotions", resourceId: id });
    return { success: true };
  });

export const togglePromoStatus = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), isActive: z.boolean() }))
  .handler(async ({ data: { id, isActive } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.update");
    const { db } = await import("@/lib/db/client");
    const { vouchers } = await import("@/lib/db/schema/promotions");
    const { eq } = await import("drizzle-orm");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await db.update(vouchers).set({ isActive, updatedAt: new Date().toISOString() }).where(eq(vouchers.id, id));
    await writeAuditLog({ userId: admin.id, action: "status_change", resource: "promotions", resourceId: id, newValue: { isActive } });
    return { success: true };
  });

const searchSchema = z.object({ page: z.coerce.number().default(1), q: z.string().optional() });


export const Route = createFileRoute("/admin/promo-codes")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Promo Codes — LightMart Admin" }] }),
  component: PromoCodesPage,
});

type PromoRow = Awaited<ReturnType<typeof listPromos>>["rows"][number];

function PromoCodesPage() {
  const routeSearch = Route.useSearch();
  const qc = useQueryClient();
  const [page, setPage] = React.useState(routeSearch.page ?? 1);
  const [search, setSearch] = React.useState(routeSearch.q ?? "");
  const [editPromo, setEditPromo] = React.useState<PromoRow | null | "new">(null);
  const [archiveId, setArchiveId] = React.useState<string | null>(null);
  const LIMIT = 20;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "promos", page, search],
    queryFn: () => listPromos({ data: { page, limit: LIMIT, search: search || undefined } }),
    staleTime: 30_000,
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archivePromo({ data: { id } }),
    onSuccess: () => { toast.success("Promo code archived."); setArchiveId(null); qc.invalidateQueries({ queryKey: ["admin", "promos"] }); },
    onError: (e: Error) => toast.error(e.message || "Failed to archive promo."),
  });

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      togglePromoStatus({ data: { id, isActive } }),
    onSuccess: (_, vars) => {
      toast.success(vars.isActive ? "Promo activated." : "Promo deactivated.");
      qc.invalidateQueries({ queryKey: ["admin", "promos"] });
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update status."),
  });

  function getStatusBadge(promo: PromoRow) {
    const now = new Date().toISOString();
    if (!promo.isActive) return { label: "Inactive", cls: "bg-muted text-muted-foreground" };
    if (promo.validUntil && now > promo.validUntil) return { label: "Expired", cls: "bg-destructive/10 text-destructive border-destructive/20" };
    if (promo.validFrom && now < promo.validFrom) return { label: "Scheduled", cls: "bg-warning/10 text-warning border-warning/20" };
    return { label: "Active", cls: "bg-success/10 text-success border-success/20" };
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Promo Codes"
        description={`${data?.total ?? 0} codes`}
        action={
          <button onClick={() => setEditPromo("new")} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition-colors">
            <Plus className="size-4" /> Add Promo
          </button>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input type="search" placeholder="Search code or description..." value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
        </div>
      </div>
      {isError && <AdminErrorState onRetry={() => refetch()} />}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="grid grid-cols-[1.5fr_2fr_1fr_1fr_1fr_100px_80px] gap-3 px-4 py-2.5 border-b border-border bg-muted/40 items-center">
          {["Code", "Scope", "Discount", "Validity", "Uses", "Status", "Actions"].map((h) => (
            <span key={h} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</span>
          ))}
        </div>
        {isLoading ? (
          <div className="p-4"><AdminTableSkeleton rows={8} cols={7} /></div>
        ) : !data || data.rows.length === 0 ? (
          <AdminEmptyState title="No promo codes found" description="Create your first promotion." icon={Ticket} />
        ) : (
          <div className="divide-y divide-border">
            {data.rows.map((promo) => {
              const badge = getStatusBadge(promo);
              return (
                <div key={promo.id} className="grid grid-cols-[1.5fr_2fr_1fr_1fr_1fr_100px_80px] gap-3 px-4 py-3 items-center hover:bg-accent/20 transition-colors">
                  <div>
                    <div className="flex items-center gap-2">
                      <Tag className="size-4 text-muted-foreground" />
                      <p className="text-sm font-bold font-mono text-foreground uppercase">{promo.code}</p>
                    </div>
                    {promo.description && <p className="text-xs text-muted-foreground truncate mt-0.5">{promo.description}</p>}
                  </div>
                  <div>
                    {promo.appliesTo === "products" ? (
                      <div className="flex items-center gap-1.5">
                        <Package className="size-3.5 text-muted-foreground shrink-0" />
                        <p className="text-xs text-foreground truncate">
                          {promo.restrictedProducts.length > 0 ? promo.restrictedProducts.map((r) => r.productName || r.productId).join(", ") : "Product-specific"}
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <Globe className="size-3.5 text-muted-foreground" />
                        <p className="text-xs text-muted-foreground">Website-wide</p>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {promo.type === "percent" ? `${promo.value}%` : promo.type === "fixed" ? `Rs. ${promo.value}` : "Free Shipping"}
                    </p>
                    {promo.minOrderAmount && <p className="text-xs text-muted-foreground">Min Rs. {promo.minOrderAmount}</p>}
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {promo.validFrom ? new Date(promo.validFrom).toLocaleDateString() : "—"}{" → "}
                      {promo.validUntil ? new Date(promo.validUntil).toLocaleDateString() : "∞"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{promo.usesCount} / {promo.maxUses || "∞"}</p>
                    <p className="text-xs text-muted-foreground">{promo.perUserLimit}/user</p>
                  </div>
                  <div>
                    <Badge variant="outline" className={cn("text-[10px]", badge.cls)}>{badge.label}</Badge>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => toggleMutation.mutate({ id: promo.id, isActive: !promo.isActive })}
                      disabled={toggleMutation.isPending}
                      className={cn("rounded-lg border border-border p-1.5 transition-colors", promo.isActive ? "hover:bg-warning/10" : "hover:bg-success/10")}
                      title={promo.isActive ? "Deactivate" : "Activate"}
                    >
                      {promo.isActive
                        ? <PowerOff className="size-3.5 text-warning" />
                        : <Power className="size-3.5 text-success" />}
                    </button>
                    <button onClick={() => setEditPromo(promo)} className="rounded-lg border border-border p-1.5 hover:bg-accent transition-colors" title="Edit">
                      <Pencil className="size-3.5 text-muted-foreground" />
                    </button>
                    <button onClick={() => setArchiveId(promo.id)} className="rounded-lg border border-border p-1.5 hover:bg-destructive/10 transition-colors" title="Archive">
                      <Archive className="size-3.5 text-muted-foreground" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Showing {(page - 1) * LIMIT + 1}&ndash;{Math.min(page * LIMIT, data?.total ?? 0)} of {data?.total ?? 0}</span>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => p - 1)} disabled={page === 1} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40">Previous</button>
            <button onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
      <ConfirmDialog open={!!archiveId} onOpenChange={(v) => !v && setArchiveId(null)} title="Archive Promo Code" description="This code will no longer be usable by customers." confirmLabel="Archive" onConfirm={() => archiveId && archiveMutation.mutate(archiveId)} isPending={archiveMutation.isPending} />
      <PromoSheet promo={editPromo} onClose={() => setEditPromo(null)} onSaved={() => { setEditPromo(null); qc.invalidateQueries({ queryKey: ["admin", "promos"] }); }} />
    </div>
  );
}

function PromoSheet({ promo, onClose, onSaved }: { promo: PromoRow | "new" | null; onClose: () => void; onSaved: () => void; }) {
  const isNew = promo === "new";
  const existing = promo !== "new" ? promo : null;
  const [productSearch, setProductSearch] = React.useState("");
  const [selectedProducts, setSelectedProducts] = React.useState<{ id: string; name: string }[]>([]);

  const { data: productResults } = useQuery({
    queryKey: ["admin", "promoProductSearch", productSearch],
    queryFn: () => searchProductsForPromo({ data: { q: productSearch || undefined } }),
    staleTime: 10_000,
  });

  const form = useForm<PromoValues>({
    resolver: zodResolver(promoSchema),
    defaultValues: { code: "", description: "", appliesTo: "all", restrictedProductIds: [], type: "percent", value: 0, minOrderAmount: null, maxUses: null, perUserLimit: 1, validFrom: "", validUntil: "", isActive: true },
  });

  const appliesTo = form.watch("appliesTo");

  React.useEffect(() => {
    if (promo) {
      if (promo === "new") {
        form.reset({ code: "", description: "", appliesTo: "all", restrictedProductIds: [], type: "percent", value: 0, minOrderAmount: null, maxUses: null, perUserLimit: 1, validFrom: "", validUntil: "", isActive: true });
        setSelectedProducts([]);
      } else {
        form.reset({
          code: promo.code, description: promo.description ?? "",
          appliesTo: (promo.appliesTo === "products" ? "products" : "all") as "all" | "products",
          restrictedProductIds: promo.restrictedProducts.map((r) => r.productId),
          type: promo.type as "percent" | "fixed" | "free_shipping", value: promo.value,
          minOrderAmount: promo.minOrderAmount, maxUses: promo.maxUses, perUserLimit: promo.perUserLimit,
          validFrom: promo.validFrom ?? "", validUntil: promo.validUntil ?? "", isActive: promo.isActive,
        });
        setSelectedProducts(promo.restrictedProducts.map((r) => ({ id: r.productId, name: r.productName || r.productId })));
      }
    }
  }, [promo]);

  function addProduct(product: { id: string; name: string | null; sku: string | null }) {
    if (selectedProducts.find((p) => p.id === product.id)) return;
    const newSelected = [...selectedProducts, { id: product.id, name: product.name || product.id }];
    setSelectedProducts(newSelected);
    form.setValue("restrictedProductIds", newSelected.map((p) => p.id));
  }

  function removeProduct(id: string) {
    const newSelected = selectedProducts.filter((p) => p.id !== id);
    setSelectedProducts(newSelected);
    form.setValue("restrictedProductIds", newSelected.map((p) => p.id));
  }

  const mutation = useMutation({
    mutationFn: (values: PromoValues) => savePromo({ data: { id: existing?.id, data: values } }),
    onSuccess: () => { toast.success(isNew ? "Promo code created." : "Promo code updated."); onSaved(); },
    onError: (e: Error) => toast.error(e.message ?? "Failed to save promo."),
  });

  return (
    <Sheet open={promo !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-5"><SheetTitle>{isNew ? "New Promo Code" : "Edit Promo Code"}</SheetTitle></SheetHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <Field label="Code *" error={form.formState.errors.code?.message}>
            <input {...form.register("code")} placeholder="e.g. WELCOME10" className={inputCls(!!form.formState.errors.code)} style={{ textTransform: "uppercase" }} readOnly={!isNew} />
          </Field>
          <Field label="Description" error={form.formState.errors.description?.message}>
            <input {...form.register("description")} placeholder="e.g. 10% off for new customers" className={inputCls(!!form.formState.errors.description)} />
          </Field>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-foreground">Promo Scope *</label>
            <div className="grid grid-cols-2 gap-2">
              {(["all", "products"] as const).map((opt) => (
                <label key={opt} className={cn("flex items-center gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors", appliesTo === opt ? "border-primary bg-primary/5" : "border-border hover:bg-accent")}>
                  <input type="radio" value={opt} {...form.register("appliesTo")} className="sr-only" />
                  {opt === "all" ? <Globe className="size-4 text-muted-foreground" /> : <Package className="size-4 text-muted-foreground" />}
                  <span className="text-sm font-medium">{opt === "all" ? "Website-wide" : "Product-specific"}</span>
                </label>
              ))}
            </div>
          </div>
          {appliesTo === "products" && (
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Restricted Products *</label>
              <input type="search" placeholder="Search products..." value={productSearch} onChange={(e) => setProductSearch(e.target.value)} className={inputCls(false)} />
              {productResults && productResults.length > 0 && (
                <div className="rounded-lg border border-border bg-background max-h-36 overflow-y-auto divide-y divide-border">
                  {productResults.map((p) => (
                    <button key={p.id} type="button" onClick={() => addProduct(p)} disabled={!!selectedProducts.find((s) => s.id === p.id)}
                      className="w-full flex items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent disabled:opacity-40 transition-colors">
                      <span className="font-medium">{p.name}</span>
                      {p.sku && <span className="text-xs text-muted-foreground ml-auto">{p.sku}</span>}
                    </button>
                  ))}
                </div>
              )}
              {selectedProducts.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedProducts.map((p) => (
                    <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-primary/10 text-primary text-xs px-2.5 py-1 font-medium">
                      {p.name}
                      <button type="button" onClick={() => removeProduct(p.id)} className="text-primary/60 hover:text-primary">x</button>
                    </span>
                  ))}
                </div>
              )}
              {selectedProducts.length === 0 && <p className="text-xs text-destructive">Select at least one product.</p>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Discount Type" error={form.formState.errors.type?.message}>
              <select {...form.register("type")} className={inputCls(!!form.formState.errors.type)}>
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed Amount (Rs.)</option>
                <option value="free_shipping">Free Shipping</option>
              </select>
            </Field>
            <Field label="Discount Value *" error={form.formState.errors.value?.message}>
              <input type="number" step="0.01" {...form.register("value")} className={inputCls(!!form.formState.errors.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Min Order (Rs.)" error={form.formState.errors.minOrderAmount?.message}>
              <input type="number" {...form.register("minOrderAmount", { setValueAs: (v) => (v === "" ? null : Number(v)) })} placeholder="Optional" className={inputCls(!!form.formState.errors.minOrderAmount)} />
            </Field>
            <Field label="Total Usage Limit" error={form.formState.errors.maxUses?.message}>
              <input type="number" {...form.register("maxUses", { setValueAs: (v) => (v === "" ? null : Number(v)) })} placeholder="Unlimited" className={inputCls(!!form.formState.errors.maxUses)} />
            </Field>
          </div>
          <Field label="Per User Limit *" error={form.formState.errors.perUserLimit?.message}>
            <input type="number" min="1" {...form.register("perUserLimit")} className={inputCls(!!form.formState.errors.perUserLimit)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valid From">
              <input type="datetime-local" {...form.register("validFrom")} className={inputCls(false)} />
            </Field>
            <Field label="Valid Until">
              <input type="datetime-local" {...form.register("validUntil")} className={inputCls(false)} />
            </Field>
          </div>
          <div className="flex flex-col gap-1.5 pt-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer font-medium">
              <input type="checkbox" {...form.register("isActive")} className="rounded" />
              Promo Code is Active
            </label>
          </div>
          <div className="flex gap-3 pt-4 border-t border-border mt-4">
            <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-border py-2.5 text-sm font-medium hover:bg-accent transition-colors">Cancel</button>
            <button type="submit" disabled={mutation.isPending} className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60 transition-colors flex items-center justify-center gap-2">
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              {isNew ? "Create Promo" : "Save Changes"}
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, error, children }: { label: string; error?: string | undefined; children: React.ReactNode; }) {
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
