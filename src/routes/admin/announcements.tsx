/**
 * ADMIN — FESTIVE ANNOUNCEMENTS MANAGEMENT
 * Manage top banner messages (e.g., "Dashain Special Offers — Shop Your Favorites")
 */

import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState, AdminErrorState } from "@/components/admin/shared/AdminStates";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Edit, Trash2, CheckCircle, Circle, Loader2 } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/shared/ConfirmDialog";

// ─── Types ───────────────────────────────────────────────────────────────────

type FestivalType = "dashain" | "chhath" | "general";

type Announcement = {
  id: string;
  message: string;
  festivalType: FestivalType;
  sortOrder: number;
  isActive: boolean;
};

type Result = { success: true } | { success: false; error: string };

// ─── Server Functions ────────────────────────────────────────────────────────

const listAnnouncements = createServerFn({ method: "GET" }).handler(
  async (): Promise<Announcement[]> => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "homepage.view");

    const { db } = await import("@/lib/db/client");
    const { festiveAnnouncements } = await import("@/lib/db/schema/homepage");
    const { isNull } = await import("drizzle-orm");

    const rows = await db
      .select()
      .from(festiveAnnouncements)
      .where(isNull(festiveAnnouncements.deletedAt))
      .orderBy(festiveAnnouncements.festivalType, festiveAnnouncements.sortOrder);

    return rows.map((r) => ({
      id: r.id,
      message: r.message,
      festivalType: r.festivalType,
      sortOrder: r.sortOrder,
      isActive: r.isActive,
    }));
  },
);

const announcementInput = z.object({
  message: z.string().trim().min(3, "Message is too short").max(200),
  festivalType: z.enum(["dashain", "chhath", "general"]),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

const saveAnnouncement = createServerFn({ method: "POST" })
  .validator(announcementInput.extend({ id: z.string().optional() }))
  .handler(async ({ data }): Promise<Result> => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "homepage.update");

    try {
      const { db } = await import("@/lib/db/client");
      const { festiveAnnouncements } = await import("@/lib/db/schema/homepage");
      const { eq } = await import("drizzle-orm");
      const now = new Date().toISOString();
      const values = {
        message: data.message,
        festivalType: data.festivalType,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        updatedAt: now,
      };

      if (data.id) {
        await db.update(festiveAnnouncements).set(values).where(eq(festiveAnnouncements.id, data.id));
      } else {
        await db.insert(festiveAnnouncements).values({
          id: `announce_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          ...values,
          createdAt: now,
        });
      }
      return { success: true };
    } catch (error) {
      console.error("Failed to save announcement:", error);
      return { success: false, error: "Failed to save announcement. Please try again." };
    }
  });

const setAnnouncementActive = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), isActive: z.boolean() }))
  .handler(async ({ data }): Promise<Result> => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "homepage.update");

    const { db } = await import("@/lib/db/client");
    const { festiveAnnouncements } = await import("@/lib/db/schema/homepage");
    const { eq } = await import("drizzle-orm");
    await db
      .update(festiveAnnouncements)
      .set({ isActive: data.isActive, updatedAt: new Date().toISOString() })
      .where(eq(festiveAnnouncements.id, data.id));
    return { success: true };
  });

const deleteAnnouncement = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }): Promise<Result> => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "homepage.update");

    const { db } = await import("@/lib/db/client");
    const { festiveAnnouncements } = await import("@/lib/db/schema/homepage");
    const { eq } = await import("drizzle-orm");
    const now = new Date().toISOString();
    await db
      .update(festiveAnnouncements)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(festiveAnnouncements.id, data.id));
    return { success: true };
  });

// ─── Component ───────────────────────────────────────────────────────────────

const GROUPS: { type: FestivalType; label: string }[] = [
  { type: "dashain", label: "🎊 Dashain" },
  { type: "chhath", label: "🌅 Chhath" },
  { type: "general", label: "📢 General" },
];

function AnnouncementsAdmin() {
  const queryClient = useQueryClient();
  // `undefined` = sheet closed, `null` = creating, object = editing
  const [editing, setEditing] = useState<Announcement | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<Announcement | null>(null);

  const {
    data: announcements = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["admin", "announcements"],
    queryFn: () => listAnnouncements(),
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", "announcements"] });
    // Storefront bar reads this key — refresh it so the change shows immediately.
    await queryClient.invalidateQueries({ queryKey: ["festive-announcements"] });
  };

  const saveMutation = useMutation({
    mutationFn: (data: z.input<typeof announcementInput> & { id?: string }) =>
      saveAnnouncement({ data }),
    onSuccess: async (res) => {
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      await refresh();
      toast.success(editing ? "Announcement updated!" : "Announcement created!");
      setEditing(undefined);
    },
    onError: (e: Error) => toast.error(e.message || "Failed to save announcement"),
  });

  const toggleMutation = useMutation({
    mutationFn: (data: { id: string; isActive: boolean }) => setAnnouncementActive({ data }),
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message || "Failed to update announcement"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAnnouncement({ data: { id } }),
    onSuccess: async () => {
      await refresh();
      setDeleting(null);
      toast.success("Announcement deleted!");
    },
    onError: (e: Error) => toast.error(e.message || "Failed to delete announcement"),
  });

  return (
    <>
      <AdminPageHeader
        title="Festive Announcements"
        description="Manage the scrolling messages in the top bar of the website. Active messages rotate in display order."
        action={
          <Button onClick={() => setEditing(null)}>
            <Plus className="mr-2 h-4 w-4" />
            New Announcement
          </Button>
        }
      />

      <div className="mx-auto max-w-7xl px-4 py-6">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <AdminErrorState onRetry={() => refetch()} />
        ) : announcements.length === 0 ? (
          <AdminEmptyState
            title="No announcements yet"
            description="Create your first announcement. Until then the website shows default festive messages."
            action={<Button onClick={() => setEditing(null)}>Create Announcement</Button>}
          />
        ) : (
          <div className="space-y-8">
            {GROUPS.map(({ type, label }) => {
              const items = announcements.filter((a) => a.festivalType === type);
              if (items.length === 0) return null;
              return (
                <div key={type}>
                  <h3 className="mb-4 text-lg font-semibold">{label}</h3>
                  <div className="grid gap-4">
                    {items.map((announcement) => (
                      <AnnouncementCard
                        key={announcement.id}
                        announcement={announcement}
                        onEdit={() => setEditing(announcement)}
                        onToggle={(isActive) =>
                          toggleMutation.mutate({ id: announcement.id, isActive })
                        }
                        onDelete={() => setDeleting(announcement)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete Announcement?"
        description="This announcement will be removed from the website."
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />

      <Sheet open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>{editing ? "Edit Announcement" : "Create New Announcement"}</SheetTitle>
          </SheetHeader>
          {editing !== undefined && (
            <AnnouncementForm
              key={editing?.id ?? "new"}
              announcement={editing}
              isLoading={saveMutation.isPending}
              onSubmit={(data) =>
                saveMutation.mutate(editing ? { ...data, id: editing.id } : data)
              }
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

// ─── Announcement Card ────────────────────────────────────────────────────────

interface AnnouncementCardProps {
  announcement: Announcement;
  onEdit: () => void;
  onToggle: (isActive: boolean) => void;
  onDelete: () => void;
}

function AnnouncementCard({ announcement, onEdit, onToggle, onDelete }: AnnouncementCardProps) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium break-words">{announcement.message}</p>
        <div className="mt-2 flex items-center gap-2">
          {announcement.isActive ? (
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
          <Badge variant="secondary">Order: {announcement.sortOrder}</Badge>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Switch
          checked={announcement.isActive}
          onCheckedChange={onToggle}
          aria-label={announcement.isActive ? "Deactivate" : "Activate"}
        />
        <Button size="sm" variant="outline" onClick={onEdit} aria-label="Edit">
          <Edit className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="destructive" onClick={onDelete} aria-label="Delete">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Announcement Form ────────────────────────────────────────────────────────

type FormData = {
  message: string;
  festivalType: FestivalType;
  sortOrder: number;
  isActive: boolean;
};

interface AnnouncementFormProps {
  announcement: Announcement | null;
  onSubmit: (data: FormData) => void;
  isLoading: boolean;
}

function AnnouncementForm({ announcement, onSubmit, isLoading }: AnnouncementFormProps) {
  const [formData, setFormData] = useState<FormData>({
    message: announcement?.message ?? "",
    festivalType: announcement?.festivalType ?? "general",
    sortOrder: announcement?.sortOrder ?? 0,
    isActive: announcement?.isActive ?? true,
  });

  useEffect(() => {
    if (announcement) {
      setFormData({
        message: announcement.message,
        festivalType: announcement.festivalType,
        sortOrder: announcement.sortOrder,
        isActive: announcement.isActive,
      });
    }
  }, [announcement]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ ...formData, message: formData.message.trim() });
      }}
      className="space-y-5 px-4 py-6"
    >
      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="announcement-message">
          Message
        </label>
        <Textarea
          id="announcement-message"
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          placeholder="e.g., 🎊 Dashain Special Offers — Shop Your Favorites"
          required
          minLength={3}
          maxLength={200}
          rows={3}
        />
        <p className="text-xs text-muted-foreground">{formData.message.length}/200 characters</p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">Festival</label>
        <Select
          value={formData.festivalType}
          onValueChange={(v) => setFormData({ ...formData, festivalType: v as FestivalType })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="general">📢 General</SelectItem>
            <SelectItem value="dashain">🎊 Dashain</SelectItem>
            <SelectItem value="chhath">🌅 Chhath</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="announcement-order">
          Display Order
        </label>
        <Input
          id="announcement-order"
          type="number"
          value={formData.sortOrder}
          onChange={(e) =>
            setFormData({ ...formData, sortOrder: Math.max(0, parseInt(e.target.value) || 0) })
          }
          min={0}
        />
        <p className="text-xs text-muted-foreground">
          Lower numbers appear first. Messages rotate in order.
        </p>
      </div>

      <label className="flex items-center justify-between rounded-lg border border-border p-3">
        <span>
          <span className="block text-sm font-medium">Active</span>
          <span className="block text-xs text-muted-foreground">
            Only active messages are shown on the website.
          </span>
        </span>
        <Switch
          checked={formData.isActive}
          onCheckedChange={(v) => setFormData({ ...formData, isActive: v })}
        />
      </label>

      <Button type="submit" disabled={isLoading} className="w-full">
        {isLoading ? "Saving..." : "Save Announcement"}
      </Button>
    </form>
  );
}

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/announcements")({
  component: AnnouncementsAdmin,
});
