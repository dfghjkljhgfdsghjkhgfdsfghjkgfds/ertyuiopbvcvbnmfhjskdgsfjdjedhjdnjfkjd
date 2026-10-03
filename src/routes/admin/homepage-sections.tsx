/**
 * HOMEPAGE SECTIONS — LightMart Admin (/admin/homepage-sections)
 * Manage featured product sections and promo trust strip.
 */

import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Eye, EyeOff, Layout, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "sonner";

// ─── Server functions ─────────────────────────────────────────────────────────

export const getSections = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, "homepage.view");
  const { dbGetActiveFeaturedSections } = await import("@/lib/db/repositories/homepage.repo");
  const { db } = await import("@/lib/db/client");
  const { featuredSections } = await import("@/lib/db/schema/homepage");
  const { isNull } = await import("drizzle-orm");
  // Get all sections including inactive
  return db.select().from(featuredSections).where(isNull(featuredSections.deletedAt)).orderBy();
});

const sectionSchema = z.object({
  heading: z.string().min(1, "Heading required").max(100),
  subtitle: z.string().max(200).nullable().optional(),
  strategy: z.enum(["manual", "category", "newest", "best-selling", "on-sale", "top-rated"]),
  categoryId: z.string().nullable().optional(),
  limitCount: z.coerce.number().int().min(1).max(20).optional(),
  viewAllHref: z.string().min(1, "View-all link required"),
  badgeLabel: z.string().max(30).nullable().optional(),
  badgeColor: z.enum(["sale", "new", "hot", "off", ""]).optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});
type SectionValues = z.infer<typeof sectionSchema>;

export const saveSection = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), data: sectionSchema }))
  .handler(async ({ data: { id, data } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "homepage.update");
    const { dbUpdateFeaturedSection } = await import("@/lib/db/repositories/catalog-write.repo");
    await dbUpdateFeaturedSection(id, {
      heading: data.heading,
      subtitle: data.subtitle ?? null,
      strategy: data.strategy,
      categoryId: data.categoryId ?? null,
      limitCount: data.limitCount ?? 8,
      viewAllHref: data.viewAllHref,
      badgeLabel: data.badgeLabel ?? null,
      badgeColor:
        data.badgeColor === ""
          ? null
          : ((data.badgeColor as "sale" | "new" | "hot" | "off" | undefined) ?? null),
      sortOrder: data.sortOrder ?? 0,
      isActive: data.isActive ?? true,
    });
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "featured_sections",
      resourceId: id,
      newValue: data,
    });
    return { success: true };
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/homepage-sections")({
  head: () => ({ meta: [{ title: "Homepage Sections — LightMart Admin" }] }),
  component: HomepageSectionsPage,
});

type Section = Awaited<ReturnType<typeof getSections>>[number];

const STRATEGY_LABELS: Record<string, string> = {
  "on-sale": "Deals / On Sale",
  "best-selling": "Best Sellers",
  newest: "New Arrivals",
  "top-rated": "Top Rated",
  category: "By Category",
  manual: "Manual Selection",
};

function HomepageSectionsPage() {
  const qc = useQueryClient();
  const [edit, setEdit] = React.useState<Section | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "homepage-sections"],
    queryFn: () => getSections(),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      saveSection({
        data: {
          id,
          data: {
            heading: "placeholder",
            strategy: "newest" as const,
            viewAllHref: "/shop",
            isActive,
          },
        },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "homepage-sections"] }),
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Homepage Sections"
        description="Manage featured product sections shown on the homepage."
      />

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="space-y-3">
        {isLoading ? (
          <AdminTableSkeleton rows={5} cols={4} />
        ) : !data || data.length === 0 ? (
          <AdminEmptyState
            title="No sections configured"
            description="Sections are seeded automatically."
            icon={Layout}
          />
        ) : (
          data.map((s) => (
            <div
              key={s.id}
              className={cn(
                "flex items-center gap-4 rounded-xl border border-border bg-card p-4",
                !s.isActive && "opacity-60",
              )}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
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
                      s.isActive ? "text-success border-success/30" : "text-muted-foreground",
                    )}
                  >
                    {s.isActive ? "Visible" : "Hidden"}
                  </Badge>
                </div>
                {s.subtitle && <p className="text-xs text-muted-foreground mt-0.5">{s.subtitle}</p>}
                <p className="text-xs text-muted-foreground mt-0.5">
                  Strategy:{" "}
                  <span className="font-medium">{STRATEGY_LABELS[s.strategy] ?? s.strategy}</span>·
                  Limit: {s.limitCount} · Sort: {s.sortOrder}
                </p>
              </div>

              <div className="flex gap-1.5 shrink-0">
                <button
                  onClick={() => toggleMutation.mutate({ id: s.id, isActive: !s.isActive })}
                  className="rounded-lg border border-border p-1.5 hover:bg-accent transition-colors"
                >
                  {s.isActive ? (
                    <EyeOff className="size-3.5 text-muted-foreground" />
                  ) : (
                    <Eye className="size-3.5 text-muted-foreground" />
                  )}
                </button>
                <button
                  onClick={() => setEdit(s)}
                  className="rounded-lg border border-border p-1.5 hover:bg-accent transition-colors"
                >
                  <Pencil className="size-3.5 text-muted-foreground" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <SectionSheet
        section={edit}
        onClose={() => setEdit(null)}
        onSaved={() => {
          setEdit(null);
          qc.invalidateQueries({ queryKey: ["admin", "homepage-sections"] });
        }}
      />
    </div>
  );
}

// ─── Section form sheet ───────────────────────────────────────────────────────

function SectionSheet({
  section,
  onClose,
  onSaved,
}: {
  section: Section | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const form = useForm<SectionValues>({
    resolver: zodResolver(sectionSchema),
    defaultValues: {
      heading: section?.heading ?? "",
      subtitle: section?.subtitle ?? null,
      strategy: (section?.strategy ?? "newest") as SectionValues["strategy"],
      categoryId: section?.categoryId ?? null,
      limitCount: section?.limitCount ?? 8,
      viewAllHref: section?.viewAllHref ?? "/shop",
      badgeLabel: section?.badgeLabel ?? null,
      badgeColor: (section?.badgeColor ?? "") as SectionValues["badgeColor"],
      sortOrder: section?.sortOrder ?? 0,
      isActive: section?.isActive ?? true,
    },
  });

  React.useEffect(() => {
    if (section)
      form.reset({
        heading: section.heading,
        subtitle: section.subtitle ?? null,
        strategy: section.strategy as SectionValues["strategy"],
        categoryId: section.categoryId ?? null,
        limitCount: section.limitCount,
        viewAllHref: section.viewAllHref,
        badgeLabel: section.badgeLabel ?? null,
        badgeColor: (section.badgeColor ?? "") as SectionValues["badgeColor"],
        sortOrder: section.sortOrder,
        isActive: section.isActive,
      });
  }, [section]);

  const mutation = useMutation({
    mutationFn: (v: SectionValues) => saveSection({ data: { id: section!.id, data: v } }),
    onSuccess: () => {
      toast.success("Section saved.");
      onSaved();
    },
    onError: () => toast.error("Failed to save section."),
  });

  return (
    <Sheet open={section !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-5">
          <SheetTitle>Edit Section</SheetTitle>
        </SheetHeader>

        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <Field label="Heading *" error={form.formState.errors.heading?.message}>
            <input
              {...form.register("heading")}
              className={inputCls(!!form.formState.errors.heading)}
            />
          </Field>
          <Field label="Subtitle">
            <input {...form.register("subtitle")} className={inputCls(false)} />
          </Field>
          <Field label="Product selection strategy">
            <select {...form.register("strategy")} className={inputCls(false)}>
              {Object.entries(STRATEGY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Max products to show">
              <input type="number" {...form.register("limitCount")} className={inputCls(false)} />
            </Field>
            <Field label="Sort order">
              <input type="number" {...form.register("sortOrder")} className={inputCls(false)} />
            </Field>
          </div>
          <Field label="'View all' link *" error={form.formState.errors.viewAllHref?.message}>
            <input
              {...form.register("viewAllHref")}
              placeholder="/shop"
              className={inputCls(!!form.formState.errors.viewAllHref)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Badge label">
              <input
                {...form.register("badgeLabel")}
                placeholder="🔥 Hot Deals"
                className={inputCls(false)}
              />
            </Field>
            <Field label="Badge colour">
              <select {...form.register("badgeColor")} className={inputCls(false)}>
                <option value="">None</option>
                <option value="sale">Sale</option>
                <option value="new">New</option>
                <option value="hot">Hot</option>
                <option value="off">Off</option>
              </select>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" {...form.register("isActive")} className="rounded" /> Visible on
            homepage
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
              className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Save changes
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
    "w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none transition-colors focus:ring-2 focus:ring-ring focus:border-ring placeholder:text-muted-foreground",
    hasError ? "border-destructive" : "border-border",
  );
}
