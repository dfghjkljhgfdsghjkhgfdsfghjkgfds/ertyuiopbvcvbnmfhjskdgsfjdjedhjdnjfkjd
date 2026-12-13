/**
 * MEDIA PICKER — ADS Wholesaler Admin
 * Reusable component used by every image field in the admin panel.
 * Supports: pick from library, upload new, clear.
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Upload, Image as ImageIcon, X, Check, Search, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { listMedia, uploadMedia } from "@/lib/admin/media-fn";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

type MediaFile = {
  id: string;
  url: string;
  originalName: string;
  mimeType: string;
  altText: string | null;
};

type MediaPickerProps = {
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  label?: string | undefined;
  accept?: string | undefined;
  className?: string | undefined;
};

export function MediaPicker({ value, onChange, label, className }: MediaPickerProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {label && <span className="text-sm font-semibold text-foreground">{label}</span>}

      {/* Current image preview */}
      {value ? (
        <div className="relative group w-32 h-32">
          <img
            src={imgUrl(value, 400)}
            alt="Selected"
            className="w-full h-full object-cover rounded-lg border border-border bg-muted/30"
          />
          <div className="absolute inset-0 rounded-lg bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="rounded-md bg-card px-2 py-1 text-xs font-semibold text-foreground hover:bg-accent"
              title="Change image"
            >
              Change
            </button>
            <button
              type="button"
              onClick={async () => {
                if (
                  await confirmAction({
                    title: "Remove this image?",
                    description:
                      "The image is unlinked here (it stays in the media library). Save to apply.",
                    confirmLabel: "Remove image",
                  })
                )
                  onChange(null);
              }}
              className="rounded-md bg-destructive px-2 py-1 text-xs font-semibold text-destructive-foreground"
              title="Remove image"
            >
              <X className="size-3" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "flex h-32 w-32 items-center justify-center gap-2 rounded-lg",
            "border-2 border-dashed border-border bg-muted/20",
            "text-xs font-medium text-muted-foreground",
            "hover:border-primary/50 hover:bg-primary/5 hover:text-primary transition-colors flex-col",
          )}
        >
          <ImageIcon className="size-5" />
          <span>Add image</span>
        </button>
      )}

      <MediaLibraryModal
        open={open}
        onClose={() => setOpen(false)}
        onSelect={(url) => {
          onChange(url);
          setOpen(false);
        }}
      />
    </div>
  );
}

// ─── Library Modal ────────────────────────────────────────────────────────────

function MediaLibraryModal({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
}) {
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [uploading, setUploading] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin", "media", "picker", page, search],
    queryFn: () => listMedia({ data: { page, limit: 24, search: search || undefined } }),
    enabled: open,
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const base64 = await fileToBase64(file);
      return uploadMedia({ data: { filename: file.name, mimeType: file.type, base64 } });
    },
    onSuccess: () => refetch(),
  });

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadMutation.mutateAsync(file);
    e.target.value = "";
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[70vh] w-[95vw] sm:w-full flex flex-col gap-0 p-0">
        <DialogHeader className="px-4 py-3 border-b border-border shrink-0">
          <DialogTitle className="text-sm font-semibold">Select Image</DialogTitle>
        </DialogHeader>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 px-4 py-2.5 border-b border-border shrink-0">
          <div className="flex-1 w-full relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <input
              type="search"
              placeholder="Search files…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-border bg-background pl-8 pr-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploadMutation.isPending}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {uploadMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Upload className="size-3.5" />
            )}
            Upload
          </button>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            accept="image/*"
            onChange={handleFileChange}
          />
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="aspect-square rounded-lg" />
              ))}
            </div>
          ) : !data || data.rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-sm text-muted-foreground gap-2">
              <ImageIcon className="size-8 opacity-40" />
              {search ? "No files match your search." : "No files uploaded yet."}
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {data.rows.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onSelect(file.url)}
                  className="relative aspect-square rounded-lg border-2 border-transparent hover:border-primary overflow-hidden group transition-colors"
                  title={file.originalName}
                >
                  <img
                    src={imgUrl(file.url, 200)}
                    alt={file.altText ?? file.originalName}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Check className="size-5 text-white" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Pagination */}
        {data && data.total > 24 && (
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-border shrink-0">
            <span className="text-xs text-muted-foreground">{data.total} files</span>
            <div className="flex gap-1.5">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-md border border-border px-2.5 py-1 text-xs disabled:opacity-40 hover:bg-accent transition-colors"
              >
                Prev
              </button>
              <button
                disabled={page * 24 >= data.total}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-md border border-border px-2.5 py-1 text-xs disabled:opacity-40 hover:bg-accent transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
