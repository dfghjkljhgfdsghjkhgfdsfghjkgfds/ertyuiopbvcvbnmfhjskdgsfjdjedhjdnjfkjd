/**
 * ADMIN — SEASONAL OFFERS MANAGEMENT
 * Manage promotional offer banners (e.g., "Dashain Special Offers — Shop Your Favorites")
 */

import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState, AdminErrorState } from "@/components/admin/shared/AdminStates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Edit, Trash2, CheckCircle, Circle, Upload } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/shared/ConfirmDialog";
import { LinkTargetPicker } from "@frontend/admin/shared/LinkTargetPicker";
import { saveAdminSettings } from "@/lib/admin/settings-fn";

// ─── Types ───────────────────────────────────────────────────────────────────

type Offer = {
  id: string;
  label: string;
  description: string;
  icon: string;
  href?: string;
  sortOrder: number;
  isActive: boolean;
};

// ─── Server Functions ────────────────────────────────────────────────────────

const listOffers = createServerFn({ method: "GET" }).handler(async () => {
  const { db } = await import("@/lib/db/client");
  const { promoBanners } = await import("@/lib/db/schema/homepage");
  const { isNull } = await import("drizzle-orm");

  const offers = await db
    .select()
    .from(promoBanners)
    .where(isNull(promoBanners.deletedAt))
    .orderBy(promoBanners.sortOrder);

  return offers as Offer[];
});

const createOfferSchema = z.object({
  label: z.string().min(1).max(100),
  description: z.string().min(1).max(200),
  icon: z.string().min(1),
  href: z.string().optional(),
  sortOrder: z.number().default(0),
});

const createOffer = createServerFn({ method: "POST" })
  .validator(createOfferSchema)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const { db } = await import("@/lib/db/client");
      const { promoBanners } = await import("@/lib/db/schema/homepage");

      const id = `offer_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      const now = new Date().toISOString();

      await db.insert(promoBanners).values({
        id,
        label: data.label,
        description: data.description,
        icon: data.icon as any,
        href: data.href,
        sortOrder: data.sortOrder,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: "Failed to create offer" };
    }
  });

const updateOfferSchema = z.object({
  id: z.string(),
  label: z.string().min(1).max(100),
  description: z.string().min(1).max(200),
  icon: z.string().min(1),
  href: z.string().optional(),
  isActive: z.boolean(),
  sortOrder: z.number(),
});

const updateOffer = createServerFn({ method: "POST" })
  .validator(updateOfferSchema)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const { db } = await import("@/lib/db/client");
      const { promoBanners } = await import("@/lib/db/schema/homepage");
      const { eq } = await import("drizzle-orm");

      const now = new Date().toISOString();

      await db
        .update(promoBanners)
        .set({
          label: data.label,
          description: data.description,
          icon: data.icon as any,
          href: data.href,
          isActive: data.isActive,
          sortOrder: data.sortOrder,
          updatedAt: now,
        })
        .where(eq(promoBanners.id, data.id));

      return { success: true };
    } catch (error) {
      return { success: false, error: "Failed to update offer" };
    }
  });

const deleteOfferSchema = z.object({ id: z.string() });

const deleteOffer = createServerFn({ method: "POST" })
  .validator(deleteOfferSchema)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const { db } = await import("@/lib/db/client");
      const { promoBanners } = await import("@/lib/db/schema/homepage");
      const { eq } = await import("drizzle-orm");

      const now = new Date().toISOString();

      await db
        .update(promoBanners)
        .set({
          deletedAt: now,
          updatedAt: now,
        })
        .where(eq(promoBanners.id, data.id));

      return { success: true };
    } catch (error) {
      return { success: false, error: "Failed to delete offer" };
    }
  });

// ─── Offer Image Management ──────────────────────────────────────────────────

const getOfferImageUrl = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { dbGetStoreConfig } = await import("@/lib/db/repositories/settings.repo");
    const { storeConfig } = await import("@/config/store");
    const config = await dbGetStoreConfig(storeConfig);
    return {
      imageUrl: config.display.offerImageUrl ?? "/offers/battery-mandu-dashain.png",
      linkUrl: config.display.offerLinkUrl ?? "",
      position: config.display.offerPosition ?? "below_hero",
    };
  } catch {
    return {
      imageUrl: "/offers/battery-mandu-dashain.png",
      linkUrl: "",
      position: "below_hero" as const,
    };
  }
});

const updateOfferImageSchema = z.object({
  // Empty = remove the custom banner (the default offer image shows)
  offerImageUrl: z.string().max(500),
  /** Where the banner goes when clicked; omitted = leave unchanged */
  offerLinkUrl: z.string().max(500).optional(),
});

const updateOfferImage = createServerFn({ method: "POST" })
  .validator(updateOfferImageSchema)
  .handler(async ({ data }): Promise<{ success: true } | { success: false; error: string }> => {
    try {
      const { validateSettings } = await import("@/lib/admin/settings-schema");
      const urlValue = data.offerImageUrl || "";
      const values: Record<string, unknown> = { "display.offerImageUrl": urlValue };
      if (data.offerLinkUrl !== undefined)
        values["display.offerLinkUrl"] = data.offerLinkUrl.trim();
      const result = validateSettings(values);
      if (!result.ok)
        return {
          success: false,
          error:
            result.errors["display.offerImageUrl"] ||
            result.errors["display.offerLinkUrl"] ||
            "Invalid image URL",
        };

      const { dbSaveSettings } = await import("@/lib/db/repositories/settings.repo");
      const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
      const { requireAdmin } = await import("@/lib/admin/auth.server");

      const admin = await requireAdmin();
      await dbSaveSettings(result.data, admin.id);
      await writeAuditLog({
        userId: admin.id,
        action: "update",
        resource: "settings",
        newValue: values,
      });
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || "Failed to update offer image" };
    }
  });

// ─── Component ───────────────────────────────────────────────────────────────

function OffersAdmin() {
  const queryClient = useQueryClient();
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const {
    data: offers = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["offers"],
    queryFn: () => listOffers(),
  });

  const { data: banner } = useQuery({
    queryKey: ["offerImage"],
    queryFn: () => getOfferImageUrl(),
  });
  const currentImageUrl = banner?.imageUrl ?? "/offers/battery-mandu-dashain.png";
  const currentLinkUrl = banner?.linkUrl ?? "";
  const currentPosition = banner?.position ?? "below_hero";

  type Position = "below_hero" | "below_section_1";
  const POSITION_LABEL: Record<Position, string> = {
    below_hero: "Below the hero slider",
    below_section_1: "Below the 1st homepage section",
  };
  const [pickedPosition, setPickedPosition] = useState<Position | null>(null);
  const shownPosition = pickedPosition ?? currentPosition;
  const positionMutation = useMutation({
    mutationFn: async (position: Position) => {
      const r = await saveAdminSettings({
        data: { values: { "display.offerPosition": position } },
      });
      if (!r.success) throw new Error(Object.values(r.errors)[0] ?? "Could not save.");
      // Read it back from the database to confirm the change really landed
      const fresh = await getOfferImageUrl();
      queryClient.setQueryData(["offerImage"], fresh);
      if (fresh.position !== position) throw new Error("The change didn't save. Please try again.");
      return position;
    },
    onSuccess: (position) => {
      setPickedPosition(null);
      toast.success(
        `Confirmed — the store now shows the banner ${POSITION_LABEL[position].toLowerCase()}. It updates on the live site within a few seconds.`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const createMutation = useMutation({
    mutationFn: (data: Parameters<typeof createOffer>[0]["data"]) => createOffer({ data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["offers"] });
      toast.success("Offer created!");
      setEditingOffer(null);
    },
    onError: () => {
      toast.error("Failed to create offer");
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: Parameters<typeof updateOffer>[0]["data"]) => updateOffer({ data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["offers"] });
      toast.success("Offer updated!");
      setEditingOffer(null);
    },
    onError: () => {
      toast.error("Failed to update offer");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (data: { id: string }) => deleteOffer({ data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["offers"] });
      toast.success("Offer deleted!");
      setDeleteConfirm(null);
    },
    onError: () => {
      toast.error("Failed to delete offer");
    },
  });

  const updateImageMutation = useMutation({
    mutationFn: async (v: { url: string | null; link?: string }) => {
      const r = await updateOfferImage({
        data: { offerImageUrl: v.url ?? "", offerLinkUrl: v.link },
      });
      if (!r.success) throw new Error(r.error);
      return r;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["offerImage"] });
      queryClient.invalidateQueries({ queryKey: ["storefront", "offerBanner"] });
      toast.success("Offer banner updated!");
    },
    onError: (error: any) => {
      console.error("Update error:", error);
      toast.error(error?.message || "Failed to update offer image");
    },
  });

  if (isLoading) return <AdminPageHeader title="Seasonal Offers" />;
  if (error) return <AdminErrorState title="Failed to load offers" />;

  return (
    <>
      <AdminPageHeader
        title="Seasonal Offers"
        description="Manage promotional offer banners displayed on homepage"
      />

      <div className="mx-auto max-w-7xl px-4 py-6">
        {/* Offer Image Section */}
        <div className="mb-8 rounded-lg border border-border bg-card p-6">
          <h2 className="mb-1 text-lg font-semibold">Homepage Offer Image</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Update the GIF or image banner displayed on the homepage, and choose where it opens
          </p>

          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            {currentImageUrl && (
              <div className="flex-1">
                <img
                  src={currentImageUrl}
                  alt="Current offer"
                  className="h-24 w-full rounded object-cover"
                />
                <div className="mt-3 rounded-lg border border-border p-3">
                  <p className="mb-2 text-sm font-semibold">Where should the banner show?</p>
                  <div
                    className="flex flex-wrap gap-2"
                    role="radiogroup"
                    aria-label="Banner position"
                  >
                    {(Object.keys(POSITION_LABEL) as Position[]).map((value) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={shownPosition === value}
                        disabled={positionMutation.isPending}
                        onClick={() => setPickedPosition(value === currentPosition ? null : value)}
                        className={
                          shownPosition === value
                            ? "flex items-center gap-1.5 rounded-full border-2 border-primary bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"
                            : "flex items-center gap-1.5 rounded-full border-2 border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent disabled:opacity-50"
                        }
                      >
                        <span
                          className={
                            shownPosition === value
                              ? "size-3 rounded-full border-[3px] border-primary bg-white"
                              : "size-3 rounded-full border-2 border-muted-foreground/50"
                          }
                        />
                        {POSITION_LABEL[value]}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!pickedPosition || positionMutation.isPending}
                      onClick={() => pickedPosition && positionMutation.mutate(pickedPosition)}
                    >
                      {positionMutation.isPending ? "Saving…" : "Save position"}
                    </Button>
                    {pickedPosition && !positionMutation.isPending && (
                      <button
                        type="button"
                        onClick={() => setPickedPosition(null)}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        Cancel
                      </button>
                    )}
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <CheckCircle className="h-3.5 w-3.5 text-success" />
                      Live on store:{" "}
                      <b className="text-foreground">{POSITION_LABEL[currentPosition]}</b>
                    </span>
                    <a
                      href="/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      View store ↗
                    </a>
                  </div>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Opens:{" "}
                  <span className="font-mono text-foreground">
                    {currentLinkUrl || "/shop?q=battery (default)"}
                  </span>
                </p>
              </div>
            )}

            <div className="flex gap-2">
              <Sheet>
                <SheetTrigger asChild>
                  <Button>Update Image</Button>
                </SheetTrigger>
                <SheetContent className="w-full max-w-2xl overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>Update Offer Image</SheetTitle>
                  </SheetHeader>
                  <OfferImageForm
                    currentImageUrl={currentImageUrl}
                    currentLinkUrl={currentLinkUrl}
                    onSubmit={async (url, link) => {
                      await updateImageMutation.mutateAsync({ url, link });
                    }}
                    isLoading={updateImageMutation.isPending}
                  />
                </SheetContent>
              </Sheet>

              {currentImageUrl && (
                <ConfirmDialog
                  title="Delete Offer Image?"
                  description="This will remove the current offer banner from the homepage."
                  onConfirm={async () => {
                    await updateImageMutation.mutateAsync({ url: null });
                  }}
                  trigger={<Button variant="destructive">Delete</Button>}
                />
              )}
            </div>
          </div>
        </div>

        <div className="mb-6 flex justify-end">
          <Sheet>
            <SheetTrigger asChild>
              <Button onClick={() => setEditingOffer(null)}>
                <Plus className="mr-2 h-4 w-4" />
                New Offer
              </Button>
            </SheetTrigger>
            <SheetContent className="w-full max-w-2xl overflow-y-auto">
              <SheetHeader>
                <SheetTitle>{editingOffer ? "Edit Offer" : "Create New Offer"}</SheetTitle>
              </SheetHeader>
              <OfferForm
                offer={editingOffer}
                onSubmit={async (data) => {
                  if (editingOffer) {
                    await updateMutation.mutateAsync({
                      ...data,
                      id: editingOffer.id,
                      isActive: editingOffer.isActive,
                    });
                  } else {
                    await createMutation.mutateAsync(data);
                  }
                }}
                isLoading={createMutation.isPending || updateMutation.isPending}
              />
            </SheetContent>
          </Sheet>
        </div>

        {offers.length === 0 ? (
          <AdminEmptyState
            title="No offers yet"
            description="Create your first seasonal offer to get started"
            action={
              <Sheet>
                <SheetTrigger asChild>
                  <Button>Create Offer</Button>
                </SheetTrigger>
                <SheetContent className="w-full max-w-2xl overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>Create New Offer</SheetTitle>
                  </SheetHeader>
                  <OfferForm
                    offer={null}
                    onSubmit={async (data) => {
                      await createMutation.mutateAsync(data);
                    }}
                    isLoading={createMutation.isPending}
                  />
                </SheetContent>
              </Sheet>
            }
          />
        ) : (
          <div className="grid gap-4">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className="flex items-center justify-between rounded-lg border border-border bg-card p-4"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-sm font-semibold">{offer.label}</h3>
                    {offer.isActive ? (
                      <Badge variant="default" className="gap-1">
                        <CheckCircle className="h-3 w-3" />
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1">
                        <Circle className="h-3 w-3" />
                        Inactive
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{offer.description}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Icon: {offer.icon} • Order: {offer.sortOrder}
                  </p>
                </div>

                <div className="flex gap-2">
                  <Sheet>
                    <SheetTrigger asChild>
                      <Button size="sm" variant="outline" onClick={() => setEditingOffer(offer)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                    </SheetTrigger>
                    <SheetContent className="w-full max-w-2xl overflow-y-auto">
                      <SheetHeader>
                        <SheetTitle>Edit Offer</SheetTitle>
                      </SheetHeader>
                      <OfferForm
                        offer={offer}
                        onSubmit={async (data) => {
                          await updateMutation.mutateAsync({
                            ...data,
                            id: offer.id,
                            isActive: offer.isActive,
                          });
                        }}
                        isLoading={updateMutation.isPending}
                      />
                    </SheetContent>
                  </Sheet>

                  <ConfirmDialog
                    title="Delete Offer?"
                    description="This offer will be permanently removed."
                    onConfirm={() => {
                      deleteMutation.mutate({ id: offer.id });
                    }}
                    trigger={
                      <Button size="sm" variant="destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// ─── Offer Image Form ────────────────────────────────────────────────────────

interface OfferImageFormProps {
  currentImageUrl: string;
  currentLinkUrl: string;
  onSubmit: (url: string, link: string) => Promise<void>;
  isLoading: boolean;
}

function OfferImageForm({
  currentImageUrl,
  currentLinkUrl,
  onSubmit,
  isLoading,
}: OfferImageFormProps) {
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(currentImageUrl || null);
  const [linkUrl, setLinkUrl] = useState(currentLinkUrl);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!selectedImageUrl) {
          toast.error("Please select an image");
          return;
        }
        await onSubmit(selectedImageUrl, linkUrl);
      }}
      className="space-y-6 py-6"
    >
      <div>
        <label className="mb-3 block text-sm font-medium">Select or Upload Image</label>
        <MediaPicker
          value={selectedImageUrl}
          onChange={(url) => setSelectedImageUrl(url ?? null)}
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Click to upload a new GIF/image or select from media library
        </p>
      </div>

      {selectedImageUrl && (
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Preview:</p>
          <img
            src={selectedImageUrl}
            alt="Preview"
            className="h-32 w-full rounded-lg object-cover"
          />
        </div>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium">When clicked, open…</label>
        <p className="mb-3 text-xs text-muted-foreground">
          Pick a category, product or brand — or paste any link.
        </p>
        <LinkTargetPicker value={linkUrl} onChange={setLinkUrl} />
      </div>

      <Button type="submit" disabled={isLoading || !selectedImageUrl} className="w-full">
        {isLoading ? "Saving..." : "Save banner"}
      </Button>
    </form>
  );
}

// ─── Offer Form ──────────────────────────────────────────────────────────────

interface OfferFormProps {
  offer: Offer | null;
  onSubmit: (data: z.infer<typeof createOfferSchema>) => Promise<void>;
  isLoading: boolean;
}

function OfferForm({ offer, onSubmit, isLoading }: OfferFormProps) {
  const [formData, setFormData] = useState({
    label: offer?.label || "",
    description: offer?.description || "",
    icon: offer?.icon || "shield",
    href: offer?.href || "",
    sortOrder: offer?.sortOrder || 0,
  });

  const icons = ["shield", "wrench", "zap", "truck", "refresh", "headset", "star"];

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        await onSubmit(formData);
      }}
      className="space-y-4 py-6"
    >
      <div>
        <label className="text-sm font-medium">Label</label>
        <Input
          value={formData.label}
          onChange={(e) => setFormData({ ...formData, label: e.target.value })}
          placeholder="e.g., Free Shipping"
          required
        />
      </div>

      <div>
        <label className="text-sm font-medium">Description</label>
        <Textarea
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="e.g., On orders over Rs. 2,000"
          required
        />
      </div>

      <div>
        <label className="text-sm font-medium">Icon</label>
        <Select value={formData.icon} onValueChange={(v) => setFormData({ ...formData, icon: v })}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {icons.map((icon) => (
              <SelectItem key={icon} value={icon}>
                {icon.charAt(0).toUpperCase() + icon.slice(1)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <label className="text-sm font-medium">URL (Optional)</label>
        <Input
          value={formData.href}
          onChange={(e) => setFormData({ ...formData, href: e.target.value })}
          placeholder="/shop?filter=free-shipping"
        />
      </div>

      <div>
        <label className="text-sm font-medium">Sort Order</label>
        <Input
          type="number"
          value={formData.sortOrder}
          onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) })}
          min="0"
        />
      </div>

      <Button type="submit" disabled={isLoading} className="w-full">
        {isLoading ? "Saving..." : "Save Offer"}
      </Button>
    </form>
  );
}

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/offers")({
  component: OffersAdmin,
});
