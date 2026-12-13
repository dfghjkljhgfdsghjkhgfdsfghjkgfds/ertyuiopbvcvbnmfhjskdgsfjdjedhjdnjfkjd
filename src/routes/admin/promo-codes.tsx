/**
 * PROMO CODES — ADS Wholesaler Admin (/admin/promo-codes)
 * Create and manage discount codes: what they discount (whole cart, products,
 * categories), who can use them (everyone or chosen customer accounts),
 * limits, schedule and usage history.
 */

import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  Archive,
  Globe,
  History,
  Layers,
  Loader2,
  Package,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Search,
  Tag,
  Ticket,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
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
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  archivePromo,
  getPromoUsage,
  listPromos,
  promoInputSchema,
  savePromo,
  searchPromoTargets,
  togglePromoStatus,
  type PromoInput,
} from "@/lib/admin/promo-fn";

const searchSchema = z.object({ page: z.coerce.number().default(1), q: z.string().optional() });

export const Route = createFileRoute("/admin/promo-codes")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Promo Codes — ADS Wholesaler Admin" }] }),
  component: PromoCodesPage,
});

type PromoList = Awaited<ReturnType<typeof listPromos>>;
type PromoRow = PromoList["rows"][number];
type Target = { id: string; label: string; sub?: string };

const LIMIT = 20;

function PromoCodesPage() {
  const routeSearch = Route.useSearch();
  const qc = useQueryClient();
  const [page, setPage] = React.useState(routeSearch.page ?? 1);
  const [search, setSearch] = React.useState(routeSearch.q ?? "");
  const [editPromo, setEditPromo] = React.useState<PromoRow | "new" | null>(null);
  const [archiveId, setArchiveId] = React.useState<string | null>(null);
  const [usageOf, setUsageOf] = React.useState<PromoRow | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "promos", page, search],
    queryFn: () => listPromos({ data: { page, limit: LIMIT, search: search || undefined } }),
    staleTime: 15_000,
  });
  const totalPages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;
  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin", "promos"] });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archivePromo({ data: { id } }),
    onSuccess: () => {
      toast.success("Promo code archived.");
      setArchiveId(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to archive promo."),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      togglePromoStatus({ data: { id, isActive } }),
    onSuccess: (_, v) => {
      toast.success(v.isActive ? "Promo activated." : "Promo deactivated.");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update status."),
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Promo Codes"
        description={`${data?.total ?? 0} codes`}
        action={
          data?.can.create && (
            <button
              onClick={() => setEditPromo("new")}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              <Plus className="size-4" /> Add Promo
            </button>
          )
        }
      />

      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          placeholder="Search code or description…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="hidden grid-cols-[1.4fr_1.8fr_1fr_1.1fr_0.8fr_90px_120px] items-center gap-3 border-b border-border bg-muted/40 px-4 py-2.5 lg:grid">
          {["Code", "Applies to / Who", "Discount", "Validity", "Uses", "Status", ""].map((h) => (
            <span
              key={h}
              className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              {h}
            </span>
          ))}
        </div>
        {isLoading ? (
          <div className="p-4">
            <AdminTableSkeleton rows={6} cols={6} />
          </div>
        ) : !data || data.rows.length === 0 ? (
          <AdminEmptyState
            title="No promo codes found"
            description="Create your first promotion."
            icon={Ticket}
          />
        ) : (
          <div className="divide-y divide-border">
            {data.rows.map((promo) => {
              const status = promoStatus(promo);
              return (
                <div
                  key={promo.id}
                  className="grid grid-cols-1 gap-2 px-4 py-3 transition-colors hover:bg-accent/20 lg:grid-cols-[1.4fr_1.8fr_1fr_1.1fr_0.8fr_90px_120px] lg:items-center lg:gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Tag className="size-4 text-muted-foreground" />
                      <p className="font-mono text-sm font-bold uppercase text-foreground">
                        {promo.code}
                      </p>
                    </div>
                    {promo.description && (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {promo.description}
                      </p>
                    )}
                  </div>
                  <div className="min-w-0 space-y-0.5 text-xs">
                    <ScopeLine promo={promo} />
                    {promo.audience === "users" ? (
                      <p className="flex items-center gap-1.5 text-primary">
                        <UserCheck className="size-3.5 shrink-0" />
                        <span className="truncate">
                          Only{" "}
                          {promo.users.length === 1
                            ? promo.users[0]!.label
                            : `${promo.users.length} customers`}
                        </span>
                      </p>
                    ) : (
                      <p className="flex items-center gap-1.5 text-muted-foreground">
                        <Users className="size-3.5 shrink-0" /> Everyone
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{discountLabel(promo)}</p>
                    {promo.minOrderAmount ? (
                      <p className="text-xs text-muted-foreground">
                        Min {formatPrice(promo.minOrderAmount, storeConfig)}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {promo.validFrom ? formatDateTime(promo.validFrom) : "Now"}
                    {" → "}
                    {promo.validUntil ? formatDateTime(promo.validUntil) : "No end"}
                  </p>
                  <div>
                    <p className="text-sm text-muted-foreground">
                      {promo.usesCount} / {promo.maxUses ?? "∞"}
                    </p>
                    <p className="text-xs text-muted-foreground">{promo.perUserLimit}/customer</p>
                  </div>
                  <Badge variant="outline" className={cn("w-fit text-[10px]", status.cls)}>
                    {status.label}
                  </Badge>
                  <div className="flex gap-1.5 lg:justify-end">
                    <IconBtn title="Usage history" onClick={() => setUsageOf(promo)}>
                      <History className="size-3.5 text-muted-foreground" />
                    </IconBtn>
                    {data.can.update && (
                      <>
                        <IconBtn
                          title={promo.isActive ? "Deactivate" : "Activate"}
                          disabled={toggleMutation.isPending}
                          onClick={() =>
                            toggleMutation.mutate({ id: promo.id, isActive: !promo.isActive })
                          }
                        >
                          {promo.isActive ? (
                            <PowerOff className="size-3.5 text-warning" />
                          ) : (
                            <Power className="size-3.5 text-success" />
                          )}
                        </IconBtn>
                        <IconBtn title="Edit" onClick={() => setEditPromo(promo)}>
                          <Pencil className="size-3.5 text-muted-foreground" />
                        </IconBtn>
                      </>
                    )}
                    {data.can.delete && (
                      <IconBtn title="Archive" onClick={() => setArchiveId(promo.id)}>
                        <Archive className="size-3.5 text-muted-foreground" />
                      </IconBtn>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {page} of {totalPages}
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

      <ConfirmDialog
        open={!!archiveId}
        onOpenChange={(v) => !v && setArchiveId(null)}
        title="Archive promo code"
        description="Customers can no longer use this code. Past orders keep their discount."
        confirmLabel="Archive"
        onConfirm={() => archiveId && archiveMutation.mutate(archiveId)}
        isPending={archiveMutation.isPending}
      />
      <PromoSheet
        promo={editPromo}
        onClose={() => setEditPromo(null)}
        onSaved={() => {
          setEditPromo(null);
          invalidate();
        }}
      />
      <UsageSheet promo={usageOf} onClose={() => setUsageOf(null)} />
    </div>
  );
}

// ─── Row helpers ──────────────────────────────────────────────────────────────

function ScopeLine({ promo }: { promo: PromoRow }) {
  if (promo.appliesTo === "products") {
    return (
      <p className="flex items-center gap-1.5">
        <Package className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">
          {promo.products.map((p) => p.label).join(", ") || "Selected products"}
        </span>
      </p>
    );
  }
  if (promo.appliesTo === "categories") {
    return (
      <p className="flex items-center gap-1.5">
        <Layers className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">
          {promo.categories.map((c) => c.label).join(", ") || "Selected categories"}
        </span>
      </p>
    );
  }
  return (
    <p className="flex items-center gap-1.5 text-muted-foreground">
      <Globe className="size-3.5 shrink-0" /> Whole cart
    </p>
  );
}

function discountLabel(p: { type: string; value: number }) {
  if (p.type === "percent") return `${p.value}% off`;
  if (p.type === "fixed") return `${formatPrice(p.value, storeConfig)} off`;
  return "Free shipping";
}

function promoStatus(p: PromoRow) {
  const now = Date.now();
  if (!p.isActive) return { label: "Inactive", cls: "bg-muted text-muted-foreground" };
  if (p.validUntil && Date.parse(asUtc(p.validUntil)) < now)
    return { label: "Expired", cls: "border-destructive/20 bg-destructive/10 text-destructive" };
  if (p.maxUses !== null && p.usesCount >= p.maxUses)
    return { label: "Used up", cls: "border-destructive/20 bg-destructive/10 text-destructive" };
  if (p.validFrom && Date.parse(asUtc(p.validFrom)) > now)
    return { label: "Scheduled", cls: "border-info/20 bg-info/10 text-info" };
  return { label: "Active", cls: "border-success/20 bg-success/10 text-success" };
}

/** Old rows stored "YYYY-MM-DDTHH:mm" without a zone — those were saved as UTC. */
function asUtc(v: string) {
  return /([zZ]|[+-]\d{2}:?\d{2})$/.test(v) ? v : `${v}Z`;
}

function formatDateTime(v: string) {
  return new Date(asUtc(v)).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** ISO → value for <input type="datetime-local"> in the admin's own timezone */
function toLocalInput(v: string | null) {
  if (!v) return "";
  const d = new Date(asUtc(v));
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

function fromLocalInput(v: string) {
  return v ? new Date(v).toISOString() : null;
}

function IconBtn({
  children,
  title,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className="rounded-lg border border-border p-1.5 transition-colors hover:bg-accent disabled:opacity-50"
    >
      {children}
    </button>
  );
}

// ─── Create / edit sheet ──────────────────────────────────────────────────────

type FormState = {
  code: string;
  description: string;
  type: PromoInput["type"];
  value: string;
  appliesTo: PromoInput["appliesTo"];
  products: Target[];
  categories: Target[];
  audience: PromoInput["audience"];
  users: Target[];
  minOrderAmount: string;
  maxUses: string;
  perUserLimit: string;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
};

function emptyForm(): FormState {
  return {
    code: "",
    description: "",
    type: "percent",
    value: "",
    appliesTo: "all",
    products: [],
    categories: [],
    audience: "all",
    users: [],
    minOrderAmount: "",
    maxUses: "",
    perUserLimit: "1",
    validFrom: "",
    validUntil: "",
    isActive: true,
  };
}

function PromoSheet({
  promo,
  onClose,
  onSaved,
}: {
  promo: PromoRow | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = promo === "new";
  const [form, setForm] = React.useState<FormState>(emptyForm);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    setErrors({});
    if (promo === "new") setForm(emptyForm());
    else if (promo)
      setForm({
        code: promo.code,
        description: promo.description ?? "",
        type: promo.type,
        value: promo.type === "free_shipping" ? "" : String(promo.value),
        appliesTo: promo.appliesTo,
        products: promo.products,
        categories: promo.categories,
        audience: promo.audience,
        users: promo.users,
        minOrderAmount: promo.minOrderAmount?.toString() ?? "",
        maxUses: promo.maxUses?.toString() ?? "",
        perUserLimit: String(promo.perUserLimit),
        validFrom: toLocalInput(promo.validFrom),
        validUntil: toLocalInput(promo.validUntil),
        isActive: promo.isActive,
      });
  }, [promo]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors(({ [k as string]: _, ...rest }) => rest);
  };

  const num = (v: string) => (v.trim() === "" ? null : Number(v));

  const mutation = useMutation({
    mutationFn: (data: PromoInput) =>
      savePromo({ data: { id: promo && promo !== "new" ? promo.id : null, data } }),
    onSuccess: () => {
      toast.success(isNew ? "Promo code created." : "Promo code updated.");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to save promo."),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      code: form.code,
      description: form.description || null,
      type: form.type,
      value: form.type === "free_shipping" ? 0 : (num(form.value) ?? NaN),
      appliesTo: form.appliesTo,
      productIds: form.products.map((p) => p.id),
      categoryIds: form.categories.map((c) => c.id),
      audience: form.audience,
      userIds: form.users.map((u) => u.id),
      minOrderAmount: num(form.minOrderAmount),
      maxUses: num(form.maxUses),
      perUserLimit: num(form.perUserLimit) ?? 1,
      validFrom: fromLocalInput(form.validFrom),
      validUntil: fromLocalInput(form.validUntil),
      isActive: form.isActive,
    };
    const parsed = promoInputSchema.safeParse(payload);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        const field =
          key === "productIds"
            ? "products"
            : key === "categoryIds"
              ? "categories"
              : key === "userIds"
                ? "users"
                : key;
        errs[field] ??= issue.message.includes("Expected number")
          ? "Enter a number"
          : issue.message;
      }
      setErrors(errs);
      return;
    }
    mutation.mutate(parsed.data);
  }

  return (
    <Sheet open={promo !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="mb-5">
          <SheetTitle>{isNew ? "New promo code" : `Edit ${form.code}`}</SheetTitle>
        </SheetHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Code *" error={errors["code"]}>
              <input
                value={form.code}
                onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s/g, ""))}
                placeholder="WELCOME10"
                className={inputCls(!!errors["code"]) + " font-mono uppercase"}
              />
            </Field>
            <Field label="Status">
              <label className="flex h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => set("isActive", e.target.checked)}
                  className="accent-primary"
                />
                Active
              </label>
            </Field>
          </div>
          <Field label="Description (internal)" error={errors["description"]}>
            <input
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="e.g. Diwali sale for loyal customers"
              className={inputCls(false)}
            />
          </Field>

          {/* Discount */}
          <fieldset className="space-y-3 rounded-xl border border-border p-4">
            <legend className="px-1 text-sm font-semibold">Discount</legend>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["percent", "% off"],
                  ["fixed", "Amount off"],
                  ["free_shipping", "Free shipping"],
                ] as const
              ).map(([v, label]) => (
                <Choice key={v} active={form.type === v} onClick={() => set("type", v)}>
                  {label}
                </Choice>
              ))}
            </div>
            {form.type !== "free_shipping" && (
              <Field
                label={form.type === "percent" ? "Percent (1–100) *" : "Amount (Rs.) *"}
                error={errors["value"]}
              >
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={form.value}
                  onChange={(e) => set("value", e.target.value)}
                  className={inputCls(!!errors["value"])}
                />
              </Field>
            )}
          </fieldset>

          {/* What it applies to */}
          <fieldset className="space-y-3 rounded-xl border border-border p-4">
            <legend className="px-1 text-sm font-semibold">Applies to</legend>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["all", "Whole cart", Globe],
                  ["products", "Products", Package],
                  ["categories", "Categories", Layers],
                ] as const
              ).map(([v, label, Icon]) => (
                <Choice key={v} active={form.appliesTo === v} onClick={() => set("appliesTo", v)}>
                  <Icon className="size-3.5" /> {label}
                </Choice>
              ))}
            </div>
            {form.appliesTo === "products" && (
              <TargetPicker
                kind="products"
                placeholder="Search products by name or SKU…"
                value={form.products}
                onChange={(v) => set("products", v)}
                error={errors["products"]}
              />
            )}
            {form.appliesTo === "categories" && (
              <TargetPicker
                kind="categories"
                placeholder="Search categories…"
                value={form.categories}
                onChange={(v) => set("categories", v)}
                error={errors["categories"]}
              />
            )}
            {form.appliesTo !== "all" && (
              <p className="text-xs text-muted-foreground">
                The discount and minimum order are calculated on matching items only.
              </p>
            )}
          </fieldset>

          {/* Who can use it */}
          <fieldset className="space-y-3 rounded-xl border border-border p-4">
            <legend className="px-1 text-sm font-semibold">Who can use it</legend>
            <div className="grid grid-cols-2 gap-2">
              <Choice active={form.audience === "all"} onClick={() => set("audience", "all")}>
                <Users className="size-3.5" /> Everyone
              </Choice>
              <Choice active={form.audience === "users"} onClick={() => set("audience", "users")}>
                <UserCheck className="size-3.5" /> Specific customers
              </Choice>
            </div>
            {form.audience === "users" && (
              <>
                <TargetPicker
                  kind="users"
                  placeholder="Search customers by name, email or phone…"
                  value={form.users}
                  onChange={(v) => set("users", v)}
                  error={errors["users"]}
                />
                <p className="text-xs text-muted-foreground">
                  Only these accounts can redeem the code, and they must be logged in.
                </p>
              </>
            )}
          </fieldset>

          {/* Limits */}
          <fieldset className="space-y-3 rounded-xl border border-border p-4">
            <legend className="px-1 text-sm font-semibold">Limits & schedule</legend>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Min order (Rs.)" error={errors["minOrderAmount"]}>
                <input
                  type="number"
                  min="0"
                  value={form.minOrderAmount}
                  onChange={(e) => set("minOrderAmount", e.target.value)}
                  placeholder="None"
                  className={inputCls(!!errors["minOrderAmount"])}
                />
              </Field>
              <Field label="Total uses" error={errors["maxUses"]}>
                <input
                  type="number"
                  min="1"
                  value={form.maxUses}
                  onChange={(e) => set("maxUses", e.target.value)}
                  placeholder="Unlimited"
                  className={inputCls(!!errors["maxUses"])}
                />
              </Field>
              <Field label="Per customer" error={errors["perUserLimit"]}>
                <input
                  type="number"
                  min="1"
                  value={form.perUserLimit}
                  onChange={(e) => set("perUserLimit", e.target.value)}
                  className={inputCls(!!errors["perUserLimit"])}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Starts" error={errors["validFrom"]}>
                <input
                  type="datetime-local"
                  value={form.validFrom}
                  onChange={(e) => set("validFrom", e.target.value)}
                  className={inputCls(!!errors["validFrom"])}
                />
              </Field>
              <Field label="Ends" error={errors["validUntil"]}>
                <input
                  type="datetime-local"
                  value={form.validUntil}
                  onChange={(e) => set("validUntil", e.target.value)}
                  className={inputCls(!!errors["validUntil"])}
                />
              </Field>
            </div>
            <p className="text-xs text-muted-foreground">
              Leave dates blank to start now and never expire.
            </p>
          </fieldset>

          <div className="flex gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-border py-2.5 text-sm font-medium transition-colors hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              {isNew ? "Create promo" : "Save changes"}
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-medium transition-colors",
        active ? "border-primary bg-primary/5 text-primary" : "border-border hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

function TargetPicker({
  kind,
  value,
  onChange,
  placeholder,
  error,
}: {
  kind: "products" | "categories" | "users";
  value: Target[];
  onChange: (v: Target[]) => void;
  placeholder: string;
  error?: string | undefined;
}) {
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  const { data: results = [], isFetching } = useQuery({
    queryKey: ["admin", "promo-targets", kind, debounced],
    queryFn: () => searchPromoTargets({ data: { kind, q: debounced } }),
    staleTime: 30_000,
  });
  const chosen = new Set(value.map((v) => v.id));

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((t) => (
            <span
              key={t.id}
              className="flex items-center gap-1 rounded-full bg-primary/10 py-1 pl-2.5 pr-1.5 text-xs font-medium text-primary"
            >
              {t.label}
              <button
                type="button"
                aria-label={`Remove ${t.label}`}
                onClick={() => onChange(value.filter((v) => v.id !== t.id))}
                className="rounded-full p-0.5 hover:bg-primary/20"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          className={cn(inputCls(!!error), "pl-9")}
        />
        {isFetching && (
          <Loader2 className="absolute right-3 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>
      <div className="max-h-44 divide-y divide-border overflow-y-auto rounded-lg border border-border">
        {results.length === 0 ? (
          <p className="px-3 py-2 text-xs text-muted-foreground">
            {kind === "users" ? "No customers match." : "Nothing matches."}
          </p>
        ) : (
          results.map((r) => (
            <button
              key={r.id}
              type="button"
              disabled={chosen.has(r.id)}
              onClick={() => onChange([...value, { id: r.id, label: r.label, sub: r.sub ?? "" }])}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-accent disabled:opacity-40"
            >
              <span className="truncate font-medium">{r.label}</span>
              {r.sub && (
                <span className="ml-auto truncate text-xs text-muted-foreground">{r.sub}</span>
              )}
            </button>
          ))
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

// ─── Usage history ────────────────────────────────────────────────────────────

function UsageSheet({ promo, onClose }: { promo: PromoRow | null; onClose: () => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "promo-usage", promo?.id],
    queryFn: () => getPromoUsage({ data: { id: promo!.id } }),
    enabled: !!promo,
  });
  const total = (data ?? []).reduce((s, u) => s + u.amount, 0);

  return (
    <Sheet open={promo !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="mb-4">
          <SheetTitle>Usage — {promo?.code}</SheetTitle>
          <p className="text-sm text-muted-foreground">
            {data?.length ?? 0} redemptions · {formatPrice(total, storeConfig)} given as discount
          </p>
        </SheetHeader>
        {isLoading ? (
          <AdminTableSkeleton rows={4} cols={2} />
        ) : !data || data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Not used yet.</p>
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border text-sm">
            {data.map((u) => (
              <div key={u.orderId} className="flex items-center justify-between gap-2 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-medium">{u.customer ?? "—"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {u.orderId} · {new Date(u.usedAt).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-success">
                    -{formatPrice(u.amount, storeConfig)}
                  </p>
                  <p className="text-xs capitalize text-muted-foreground">
                    {u.status?.replace(/_/g, " ")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ─── Form bits ────────────────────────────────────────────────────────────────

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
      <label className="text-xs font-semibold text-foreground">{label}</label>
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
