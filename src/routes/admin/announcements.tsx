/**
 * ADMIN — FESTIVE ANNOUNCEMENTS MANAGEMENT
 * Manage top banner messages (e.g., "Dashain Special Offers — Shop Your Favorites")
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
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Edit, Trash2, CheckCircle, Circle } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/shared/ConfirmDialog";

// ─── Types ───────────────────────────────────────────────────────────────────

type Announcement = {
  id: string;
  message: string;
  festivalType: "dashain" | "chhath" | "general";
  sortOrder: number;
  isActive: boolean;
};

// ─── Server Functions ────────────────────────────────────────────────────────

const listAnnouncements = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { db } = await import("@/lib/db/client");
    const { festiveAnnouncements } = await import("@/lib/db/schema/homepage");
    const { isNull } = await import("drizzle-orm");

    const announcements = await db
      .select()
      .from(festiveAnnouncements)
      .where(isNull(festiveAnnouncements.deletedAt))
      .orderBy(festiveAnnouncements.festivalType, festiveAnnouncements.sortOrder);

    return announcements as Announcement[];
  } catch (error) {
    // Table might not exist yet — return empty array
    console.error("Failed to load announcements:", error);
    return [];
  }
});

const createAnnouncementSchema = z.object({
  message: z.string().min(10).max(200),
  festivalType: z.enum(["dashain", "chhath", "general"]),
  sortOrder: z.number().default(0),
});

const createAnnouncement = createServerFn({ method: "POST" })
  .validator(createAnnouncementSchema)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const { db } = await import("@/lib/db/client");
      const { festiveAnnouncements } = await import("@/lib/db/schema/homepage");

      const id = `announce_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      const now = new Date().toISOString();

      await db.insert(festiveAnnouncements).values({
        id,
        message: data.message,
        festivalType: data.festivalType,
        sortOrder: data.sortOrder,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      return { success: true };
    } catch (error) {
      console.error("Failed to create announcement:", error);
      return { success: false, error: "Failed to create announcement. Please try again." };
    }
  });

const updateAnnouncementSchema = z.object({
  id: z.string(),
  message: z.string().min(10).max(200),
  festivalType: z.enum(["dashain", "chhath", "general"]),
  isActive: z.boolean(),
  sortOrder: z.number(),
});

const updateAnnouncement = createServerFn({ method: "POST" })
  .validator(updateAnnouncementSchema)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const { db } = await import("@/lib/db/client");
      const { festiveAnnouncements } = await import("@/lib/db/schema/homepage");
      const { eq } = await import("drizzle-orm");

      const now = new Date().toISOString();

      await db
        .update(festiveAnnouncements)
        .set({
          message: data.message,
          festivalType: data.festivalType,
          isActive: data.isActive,
          sortOrder: data.sortOrder,
          updatedAt: now,
        })
        .where(eq(festiveAnnouncements.id, data.id));

      return { success: true };
    } catch (error) {
      console.error("Failed to update announcement:", error);
      return { success: false, error: "Failed to update announcement. Please try again." };
    }
  });

const deleteAnnouncementSchema = z.object({ id: z.string() });

const deleteAnnouncement = createServerFn({ method: "POST" })
  .validator(deleteAnnouncementSchema)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const { db } = await import("@/lib/db/client");
      const { festiveAnnouncements } = await import("@/lib/db/schema/homepage");
      const { eq } = await import("drizzle-orm");

      const now = new Date().toISOString();

      await db
        .update(festiveAnnouncements)
        .set({
          deletedAt: now,
          updatedAt: now,
        })
        .where(eq(festiveAnnouncements.id, data.id));

      return { success: true };
    } catch (error) {
      console.error("Failed to delete announcement:", error);
      return { success: false, error: "Failed to delete announcement. Please try again." };
    }
  });

// ─── Component ───────────────────────────────────────────────────────────────

function AnnouncementsAdmin() {
  const queryClient = useQueryClient();
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);

  const { data: announcements = [], isLoading, error } = useQuery({
    queryKey: ["announcements"],
    queryFn: () => listAnnouncements(),
  });

  const createMutation = useMutation({
    mutationFn: createAnnouncement,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Announcement created!");
      setEditingAnnouncement(null);
    },
    onError: () => {
      toast.error("Failed to create announcement");
    },
  });

  const updateMutation = useMutation({
    mutationFn: updateAnnouncement,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Announcement updated!");
      setEditingAnnouncement(null);
    },
    onError: () => {
      toast.error("Failed to update announcement");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAnnouncement,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Announcement deleted!");
    },
    onError: () => {
      toast.error("Failed to delete announcement");
    },
  });

  if (isLoading) return <AdminPageHeader title="Festive Announcements" />;
  if (error) return <AdminErrorState title="Failed to load announcements" />;

  const dashainAnnouncements = announcements.filter((a) => a.festivalType === "dashain");
  const chhathAnnouncements = announcements.filter((a) => a.festivalType === "chhath");

  return (
    <>
      <AdminPageHeader
        title="Festive Announcements"
        description="Manage top banner messages for festivals (Dashain, Chhath, etc.)"
      />

      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-6 flex justify-end">
          <Sheet>
            <SheetTrigger asChild>
              <Button onClick={() => setEditingAnnouncement(null)}>
                <Plus className="mr-2 h-4 w-4" />
                New Announcement
              </Button>
            </SheetTrigger>
            <SheetContent className="w-full max-w-2xl">
              <SheetHeader>
                <SheetTitle>
                  {editingAnnouncement ? "Edit Announcement" : "Create New Announcement"}
                </SheetTitle>
              </SheetHeader>
              <AnnouncementForm
                announcement={editingAnnouncement}
                onSubmit={async (data) => {
                  if (editingAnnouncement) {
                    await updateMutation.mutateAsync({
                      ...data,
                      id: editingAnnouncement.id,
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

        {announcements.length === 0 ? (
          <AdminEmptyState
            title="No announcements yet"
            description="Create your first festive announcement"
            action={
              <Sheet>
                <SheetTrigger asChild>
                  <Button>Create Announcement</Button>
                </SheetTrigger>
                <SheetContent className="w-full max-w-2xl">
                  <SheetHeader>
                    <SheetTitle>Create New Announcement</SheetTitle>
                  </SheetHeader>
                  <AnnouncementForm
                    announcement={null}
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
          <div className="space-y-8">
            {/* Dashain Section */}
            {dashainAnnouncements.length > 0 && (
              <div>
                <h3 className="mb-4 text-lg font-semibold">🎊 Dashain</h3>
                <div className="grid gap-4">
                  {dashainAnnouncements.map((announcement) => (
                    <AnnouncementCard
                      key={announcement.id}
                      announcement={announcement}
                      onEdit={setEditingAnnouncement}
                      onDelete={(id) => deleteMutation.mutate({ id })}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Chhath Section */}
            {chhathAnnouncements.length > 0 && (
              <div>
                <h3 className="mb-4 text-lg font-semibold">🌅 Chhath</h3>
                <div className="grid gap-4">
                  {chhathAnnouncements.map((announcement) => (
                    <AnnouncementCard
                      key={announcement.id}
                      announcement={announcement}
                      onEdit={setEditingAnnouncement}
                      onDelete={(id) => deleteMutation.mutate({ id })}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

// ─── Announcement Card ────────────────────────────────────────────────────────

interface AnnouncementCardProps {
  announcement: Announcement;
  onEdit: (announcement: Announcement) => void;
  onDelete: (id: string) => void;
}

function AnnouncementCard({ announcement, onEdit, onDelete }: AnnouncementCardProps) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-card p-4">
      <div className="flex-1">
        <p className="text-sm font-medium">{announcement.message}</p>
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

      <div className="flex gap-2">
        <Sheet>
          <SheetTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onEdit(announcement)}
            >
              <Edit className="h-4 w-4" />
            </Button>
          </SheetTrigger>
          <SheetContent className="w-full max-w-2xl">
            <SheetHeader>
              <SheetTitle>Edit Announcement</SheetTitle>
            </SheetHeader>
            <AnnouncementForm
              announcement={announcement}
              onSubmit={async (data) => {
                await updateAnnouncement.mutateAsync({
                  ...data,
                  id: announcement.id,
                });
              }}
              isLoading={false}
            />
          </SheetContent>
        </Sheet>

        <ConfirmDialog
          title="Delete Announcement?"
          description="This announcement will be permanently removed."
          onConfirm={() => onDelete(announcement.id)}
          trigger={
            <Button size="sm" variant="destructive">
              <Trash2 className="h-4 w-4" />
            </Button>
          }
        />
      </div>
    </div>
  );
}

// ─── Announcement Form ────────────────────────────────────────────────────────

interface AnnouncementFormProps {
  announcement: Announcement | null;
  onSubmit: (data: z.infer<typeof createAnnouncementSchema>) => Promise<void>;
  isLoading: boolean;
}

function AnnouncementForm({ announcement, onSubmit, isLoading }: AnnouncementFormProps) {
  const [formData, setFormData] = useState({
    message: announcement?.message || "",
    festivalType: announcement?.festivalType || "dashain" as const,
    sortOrder: announcement?.sortOrder || 0,
  });

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        await onSubmit(formData);
      }}
      className="space-y-4 py-6"
    >
      <div>
        <label className="text-sm font-medium">Message</label>
        <Textarea
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          placeholder="e.g., 🎊 Dashain Special Offers — Shop Your Favorites"
          required
          minLength={10}
          maxLength={200}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {formData.message.length}/200 characters
        </p>
      </div>

      <div>
        <label className="text-sm font-medium">Festival</label>
        <Select value={formData.festivalType} onValueChange={(v) => setFormData({ ...formData, festivalType: v as any })}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="dashain">🎊 Dashain</SelectItem>
            <SelectItem value="chhath">🌅 Chhath</SelectItem>
            <SelectItem value="general">📢 General</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <label className="text-sm font-medium">Display Order</label>
        <Input
          type="number"
          value={formData.sortOrder}
          onChange={(e) =>
            setFormData({ ...formData, sortOrder: parseInt(e.target.value) })
          }
          min="0"
          help="Lower numbers appear first. Messages rotate in order."
        />
      </div>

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
