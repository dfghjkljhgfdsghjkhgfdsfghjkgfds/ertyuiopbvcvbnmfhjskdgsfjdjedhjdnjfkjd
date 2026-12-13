/**
 * HERO BANNERS — ADS Wholesaler Admin (/admin/hero-banners)
 * Create, edit, reorder, toggle active, archive hero carousel slides.
 */

import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, Archive, Eye, EyeOff, Images, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { accentStyle, contrastText, isCssColor } from "@/lib/banner-colors";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { ConfirmDialog } from "@/components/admin/shared/ConfirmDialog";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
import { LinkTargetPicker } from "@frontend/admin/shared/LinkTargetPicker";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "sonner";

// ─── Server functions ─────────────────────────────────────────────────────────

export const getHeroBanners = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, "homepage.view");
  const { dbGetHeroBanners } = await import("@/lib/db/repositories/homepage.repo");
  return dbGetHeroBanners();
});

const bannerSchema = z.object({
  eyebrow: z.string().max(60).nullable().optional(),
  heading: z.string().min(1, "Heading required").max(120),
  subtext: z.string().min(1, "Subtext required").max(300),
  ctaLabel: z.string().min(1, "CTA label required").max(60),
  ctaHref: z.string().min(1, "CTA link required"),
  imageUrl: z.string().min(1, "Image required"),
  imageAlt: z.string().max(200).optional(),
  bgColorClass: z.string().optional(),
  textColorClass: z.string().optional(),
  accentClass: z.string().nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
});
type BannerValues = z.infer<typeof bannerSchema>;

export const saveBanner = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().optional(), data: bannerSchema }))
  .handler(async ({ data: { id, data } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "homepage.update");
    const { dbCreateHeroBanner, dbUpdateHeroBanner } =
      await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    if (id) {
      await dbUpdateHeroBanner(id, {
        eyebrow: data.eyebrow ?? null,
        heading: data.heading,
        subtext: data.subtext,
        ctaLabel: data.ctaLabel,
        ctaHref: data.ctaHref,
        imageUrl: data.imageUrl,
        imageAlt: data.imageAlt ?? "",
        bgColorClass: data.bgColorClass ?? "bg-primary",
        textColorClass: data.textColorClass ?? "text-primary-foreground",
        accentClass: data.accentClass ?? null,
        sortOrder: data.sortOrder ?? 0,
        isActive: data.isActive ?? true,
        startsAt: data.startsAt ?? null,
        endsAt: data.endsAt ?? null,
      });
      await writeAuditLog({
        userId: admin.id,
        action: "update",
        resource: "hero_banners",
        resourceId: id,
      });
    } else {
      await dbCreateHeroBanner({
        eyebrow: data.eyebrow ?? null,
        heading: data.heading,
        subtext: data.subtext,
        ctaLabel: data.ctaLabel,
        ctaHref: data.ctaHref,
        imageUrl: data.imageUrl,
        imageAlt: data.imageAlt ?? "",
        bgColorClass: data.bgColorClass ?? "bg-primary",
        textColorClass: data.textColorClass ?? "text-primary-foreground",
        accentClass: data.accentClass ?? null,
        sortOrder: data.sortOrder ?? 0,
        isActive: data.isActive ?? true,
        startsAt: data.startsAt ?? null,
        endsAt: data.endsAt ?? null,
      });
      await writeAuditLog({ userId: admin.id, action: "create", resource: "hero_banners" });
    }
    return { success: true };
  });

export const toggleBanner = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), isActive: z.boolean() }))
  .handler(async ({ data: { id, isActive } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "homepage.update");
    const { dbUpdateHeroBanner } = await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await dbUpdateHeroBanner(id, { isActive });
    await writeAuditLog({
      userId: admin.id,
      action: "status_change",
      resource: "hero_banners",
      resourceId: id,
      newValue: { isActive },
    });
    return { success: true };
  });

export const archiveBanner = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "homepage.update");
    const { dbArchiveHeroBanner } = await import("@/lib/db/repositories/catalog-write.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await dbArchiveHeroBanner(id);
    await writeAuditLog({
      userId: admin.id,
      action: "delete",
      resource: "hero_banners",
      resourceId: id,
    });
    return { success: true };
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/hero-banners")({
  head: () => ({ meta: [{ title: "Hero Banners — ADS Wholesaler Admin" }] }),
  component: HeroBannersPage,
});

type Banner = Awaited<ReturnType<typeof getHeroBanners>>[number];

function HeroBannersPage() {
  const qc = useQueryClient();
  const [edit, setEdit] = React.useState<Banner | "new" | null>(null);
  const [archiveId, setArchiveId] = React.useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "hero-banners"],
    queryFn: () => getHeroBanners(),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      toggleBanner({ data: { id, isActive } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "hero-banners"] });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveBanner({ data: { id } }),
    onSuccess: () => {
      toast.success("Banner archived.");
      setArchiveId(null);
      qc.invalidateQueries({ queryKey: ["admin", "hero-banners"] });
    },
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Hero Banners"
        description="Manage homepage carousel slides."
        action={
          <button
            onClick={() => setEdit("new")}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
          >
            <Plus className="size-4" /> Add Banner
          </button>
        }
      />

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="space-y-3">
        {isLoading ? (
          <AdminTableSkeleton rows={4} cols={4} />
        ) : !data || data.length === 0 ? (
          <AdminEmptyState
            title="No hero banners"
            description="Add your first hero carousel slide."
            icon={Images}
          />
        ) : (
          data.map((b) => (
            <div
              key={b.id}
              className={cn(
                "flex items-center gap-4 rounded-xl border border-border bg-card p-4",
                !b.isActive && "opacity-60",
              )}
            >
              {/* Image preview */}
              <div className="size-20 rounded-lg overflow-hidden shrink-0 bg-muted/30">
                <img
                  src={imgUrl(b.imageUrl, 400)}
                  alt={b.imageAlt ?? ""}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-foreground">
                    {b.heading.replace("\n", " ")}
                  </p>
                  {b.eyebrow && (
                    <Badge variant="outline" className="text-[10px]">
                      {b.eyebrow}
                    </Badge>
                  )}
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px]",
                      b.isActive ? "text-success border-success/30" : "text-muted-foreground",
                    )}
                  >
                    {b.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">{b.subtext}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  CTA: <span className="font-medium">{b.ctaLabel}</span> → {b.ctaHref} · Sort:{" "}
                  {b.sortOrder}
                </p>
              </div>

              <div className="flex gap-1.5 shrink-0">
                <button
                  onClick={() => toggleMutation.mutate({ id: b.id, isActive: !b.isActive })}
                  className="rounded-lg border border-border p-1.5 hover:bg-accent transition-colors"
                  title={b.isActive ? "Deactivate" : "Activate"}
                >
                  {b.isActive ? (
                    <EyeOff className="size-3.5 text-muted-foreground" />
                  ) : (
                    <Eye className="size-3.5 text-muted-foreground" />
                  )}
                </button>
                <button
                  onClick={() => setEdit(b)}
                  className="rounded-lg border border-border p-1.5 hover:bg-accent transition-colors"
                >
                  <Pencil className="size-3.5 text-muted-foreground" />
                </button>
                <button
                  onClick={() => setArchiveId(b.id)}
                  className="rounded-lg border border-border p-1.5 hover:bg-destructive/10 transition-colors"
                >
                  <Archive className="size-3.5 text-muted-foreground" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmDialog
        open={!!archiveId}
        onOpenChange={(v) => !v && setArchiveId(null)}
        title="Archive banner"
        description="This banner will be removed from the carousel."
        onConfirm={() => archiveId && archiveMutation.mutate(archiveId)}
        isPending={archiveMutation.isPending}
      />

      <BannerSheet
        banner={edit}
        onClose={() => setEdit(null)}
        onSaved={() => {
          setEdit(null);
          qc.invalidateQueries({ queryKey: ["admin", "hero-banners"] });
        }}
      />
    </div>
  );
}

// ─── Banner form sheet ─────────────────────────────────────────────────────────

function BannerSheet({
  banner,
  onClose,
  onSaved,
}: {
  banner: Banner | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = banner === "new";
  const existing = banner !== "new" ? banner : null;

  const form = useForm<BannerValues>({
    resolver: zodResolver(bannerSchema),
    defaultValues: {
      eyebrow: existing?.eyebrow ?? null,
      heading: existing?.heading ?? "",
      subtext: existing?.subtext ?? "",
      ctaLabel: existing?.ctaLabel ?? "Shop Now",
      ctaHref: existing?.ctaHref ?? "/shop",
      imageUrl: existing?.imageUrl ?? "",
      imageAlt: existing?.imageAlt ?? "",
      bgColorClass: existing?.bgColorClass ?? "bg-primary",
      textColorClass: existing?.textColorClass ?? "text-primary-foreground",
      sortOrder: existing?.sortOrder ?? 0,
      isActive: existing?.isActive ?? true,
    },
  });

  React.useEffect(() => {
    if (banner === "new")
      form.reset({
        heading: "",
        subtext: "",
        ctaLabel: "Shop Now",
        ctaHref: "/shop",
        imageUrl: "",
        bgColorClass: "bg-primary",
        textColorClass: "text-primary-foreground",
        sortOrder: 0,
        isActive: true,
      });
    else if (banner)
      form.reset({
        eyebrow: banner.eyebrow ?? null,
        heading: banner.heading,
        subtext: banner.subtext,
        ctaLabel: banner.ctaLabel,
        ctaHref: banner.ctaHref,
        imageUrl: banner.imageUrl,
        imageAlt: banner.imageAlt ?? "",
        bgColorClass: banner.bgColorClass,
        textColorClass: banner.textColorClass,
        accentClass: banner.accentClass ?? null,
        sortOrder: banner.sortOrder,
        isActive: banner.isActive,
      });
  }, [banner]);

  const mutation = useMutation({
    mutationFn: (v: BannerValues) => saveBanner({ data: { id: existing?.id, data: v } }),
    onSuccess: () => {
      toast.success(isNew ? "Banner created." : "Banner saved.");
      onSaved();
    },
    onError: () => toast.error("Failed to save banner."),
  });

  const imageUrl = form.watch("imageUrl");

  return (
    <Sheet open={banner !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-5">
          <SheetTitle>{isNew ? "New Banner" : "Edit Banner"}</SheetTitle>
        </SheetHeader>

        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <Field label="Eyebrow text (optional)">
            <input
              {...form.register("eyebrow")}
              placeholder="New Collection"
              className={inputCls(false)}
            />
          </Field>
          <Field label="Heading *" error={form.formState.errors.heading?.message}>
            <input
              {...form.register("heading")}
              placeholder="Modern Home\nLighting"
              className={inputCls(!!form.formState.errors.heading)}
            />
            <p className="text-xs text-muted-foreground">Use \n for line breaks</p>
          </Field>
          <Field label="Subtext *" error={form.formState.errors.subtext?.message}>
            <textarea
              {...form.register("subtext")}
              rows={2}
              className={inputCls(!!form.formState.errors.subtext) + " resize-none"}
            />
          </Field>
          <Field label="CTA label *" error={form.formState.errors.ctaLabel?.message}>
            <input
              {...form.register("ctaLabel")}
              placeholder="Shop Now"
              className={inputCls(!!form.formState.errors.ctaLabel)}
            />
          </Field>
          <Field
            label="Link — button and banner image *"
            error={form.formState.errors.ctaHref?.message}
          >
            <p className="text-xs text-muted-foreground">
              Opens when shoppers tap the button or the picture (on phones only the picture shows).
            </p>
            <LinkTargetPicker
              value={form.watch("ctaHref") ?? ""}
              onChange={(href) =>
                form.setValue("ctaHref", href, { shouldDirty: true, shouldValidate: true })
              }
            />
          </Field>
          <MediaPicker
            label="Banner image *"
            value={imageUrl || null}
            onChange={(url) => form.setValue("imageUrl", url ?? "")}
          />
          <Field label="Image alt text">
            <input {...form.register("imageAlt")} className={inputCls(false)} />
          </Field>
          <ColorField
            label="Background colour"
            hint="The side of the banner behind the text"
            value={form.watch("bgColorClass")}
            presets={BG_PRESETS}
            fallback="#2a55e5"
            onChange={(c, auto) => {
              form.setValue("bgColorClass", c, { shouldDirty: true });
              // Keep the text readable when it was never picked by hand
              if (auto && !isCssColor(form.getValues("textColorClass")))
                form.setValue("textColorClass", contrastText(c), { shouldDirty: true });
            }}
          />
          <ColorField
            label="Text colour"
            hint="Heading, subtext and the small label"
            value={form.watch("textColorClass")}
            presets={TEXT_PRESETS}
            fallback="#ffffff"
            onChange={(c) => form.setValue("textColorClass", c, { shouldDirty: true })}
          />
          <BannerPreview
            bg={form.watch("bgColorClass")}
            text={form.watch("textColorClass")}
            eyebrow={form.watch("eyebrow")}
            heading={form.watch("heading")}
            subtext={form.watch("subtext")}
            cta={form.watch("ctaLabel")}
            image={imageUrl}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Sort order">
              <input type="number" {...form.register("sortOrder")} className={inputCls(false)} />
            </Field>
            <div className="flex flex-col gap-1.5 pt-6">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" {...form.register("isActive")} className="rounded" /> Active
              </label>
            </div>
          </div>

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
    "w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none transition-colors focus:ring-2 focus:ring-ring focus:border-ring placeholder:text-muted-foreground",
    hasError ? "border-destructive" : "border-border",
  );
}

// ─── Colour pickers + live preview ─────────────────────────────────────────────

const BG_PRESETS = [
  "#2a55e5",
  "#1e3a8a",
  "#0f172a",
  "#111827",
  "#7a0f12",
  "#c81e1e",
  "#e8590c",
  "#f59e0b",
  "#fde68a",
  "#15803d",
  "#0f766e",
  "#7c3aed",
  "#db2777",
  "#fff7ed",
  "#f1f5f9",
  "#ffffff",
];
const TEXT_PRESETS = ["#ffffff", "#111827", "#fde68a", "#ffc94d", "#7a0f12", "#1e3a8a"];

function ColorField({
  label,
  hint,
  value,
  presets,
  fallback,
  onChange,
}: {
  label: string;
  hint: string;
  value: string | undefined;
  presets: string[];
  fallback: string;
  onChange: (color: string, fromPreset: boolean) => void;
}) {
  const current = isCssColor(value) ? value : null;
  const [draft, setDraft] = React.useState(current ?? "");
  React.useEffect(() => setDraft(current ?? ""), [current]);

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-semibold text-foreground">{label}</label>
      <p className="-mt-1 text-xs text-muted-foreground">
        {hint}
        {!current && " · currently the theme default"}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        {presets.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            onClick={() => onChange(c, true)}
            className={cn(
              "size-7 rounded-full border border-border shadow-sm transition-transform hover:scale-110",
              current?.toLowerCase() === c && "ring-2 ring-primary ring-offset-2",
            )}
            style={{ background: c }}
          />
        ))}
        <label
          title="Pick any colour"
          className="relative grid size-7 cursor-pointer place-items-center overflow-hidden rounded-full border border-border bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] shadow-sm"
        >
          <input
            type="color"
            value={current && /^#[0-9a-f]{6}$/i.test(current) ? current : fallback}
            onChange={(e) => onChange(e.target.value, true)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
      <div className="flex items-center gap-2">
        <span
          className="size-9 shrink-0 rounded-lg border border-border"
          style={{ background: current ?? undefined }}
        />
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (isCssColor(e.target.value) && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(e.target.value))
              onChange(e.target.value, false);
          }}
          placeholder="#2a55e5"
          className={inputCls(false) + " font-mono uppercase"}
        />
      </div>
    </div>
  );
}

function BannerPreview({
  bg,
  text,
  eyebrow,
  heading,
  subtext,
  cta,
  image,
}: {
  bg: string | undefined;
  text: string | undefined;
  eyebrow: string | null | undefined;
  heading: string | undefined;
  subtext: string | undefined;
  cta: string | undefined;
  image: string | undefined;
}) {
  const bgCss = isCssColor(bg) ? bg : null;
  const textCss = isCssColor(text) ? text : null;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-semibold text-foreground">Preview</p>
      <div
        className={cn(
          "grid h-36 grid-cols-2 overflow-hidden rounded-xl border border-border",
          !bgCss && (bg || "bg-primary"),
        )}
        style={bgCss ? { background: bgCss } : undefined}
      >
        <div
          className={cn(
            "flex min-w-0 flex-col justify-center gap-1 px-3",
            !textCss && (text || "text-primary-foreground"),
          )}
          style={textCss ? { color: textCss } : undefined}
        >
          {eyebrow && (
            <span
              className={cn(
                "self-start rounded-full px-2 py-0.5 text-[8px] font-bold uppercase tracking-widest",
                !textCss && "bg-white/15",
              )}
              style={textCss ? accentStyle(textCss) : undefined}
            >
              {eyebrow}
            </span>
          )}
          <p className="line-clamp-2 text-sm font-extrabold leading-tight">
            {(heading || "Your heading").replace(/\n/g, " ")}
          </p>
          <p className="line-clamp-2 text-[10px] opacity-90">{subtext || "Subtext"}</p>
          <span className="mt-1 self-start rounded-md bg-card px-2 py-1 text-[9px] font-bold text-foreground">
            {cta || "Shop Now"}
          </span>
        </div>
        <div className="relative bg-black/5">
          {image && (
            <img
              src={imgUrl(image, 400)}
              alt=""
              className="absolute inset-0 size-full object-cover"
            />
          )}
        </div>
      </div>
    </div>
  );
}
