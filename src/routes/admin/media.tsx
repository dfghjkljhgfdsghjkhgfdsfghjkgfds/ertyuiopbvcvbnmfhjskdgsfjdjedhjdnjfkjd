/**
 * MEDIA LIBRARY — ADS Wholesaler Admin (/admin/media)
 */

import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Upload, Trash2, Copy, Search, Loader2, Image as ImageIcon, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { listMedia, uploadMedia, deleteMedia, updateMediaAlt } from "@/lib/admin/media-fn";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState, AdminErrorState } from "@/components/admin/shared/AdminStates";
import { ConfirmDialog } from "@/components/admin/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

const searchSchema = z.object({ page: z.coerce.number().default(1), q: z.string().optional() });

export const Route = createFileRoute("/admin/media")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Media Library — ADS Wholesaler Admin" }] }),
  component: MediaPage,
});

function MediaPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();

  const [searchVal, setSearchVal] = React.useState(search.q ?? "");
  const [page, setPage] = React.useState(search.page ?? 1);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [editAlt, setEditAlt] = React.useState<{ id: string; alt: string } | null>(null);
  const [copied, setCopied] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const LIMIT = 24;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "media", page, searchVal],
    queryFn: () => listMedia({ data: { page, limit: LIMIT, search: searchVal || undefined } }),
    staleTime: 30_000,
  });

  const uploadMutation = useMutation({
    mutationFn: async (files: FileList) => {
      const results = [];
      for (const file of Array.from(files)) {
        const base64 = await fileToBase64(file);
        results.push(
          await uploadMedia({ data: { filename: file.name, mimeType: file.type, base64 } }),
        );
      }
      return results;
    },
    onSuccess: (results) => {
      const failed = results.filter((r) => !r.success);
      if (failed.length) toast.error(`${failed.length} file(s) failed to upload.`);
      else toast.success(`${results.length} file(s) uploaded.`);
      qc.invalidateQueries({ queryKey: ["admin", "media"] });
    },
    onError: () => toast.error("Upload failed."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteMedia({ data: { id } }),
    onSuccess: () => {
      toast.success("File deleted.");
      setDeleteId(null);
      qc.invalidateQueries({ queryKey: ["admin", "media"] });
    },
  });

  const altMutation = useMutation({
    mutationFn: ({ id, altText }: { id: string; altText: string }) =>
      updateMediaAlt({ data: { id, altText } }),
    onSuccess: () => {
      toast.success("Alt text saved.");
      setEditAlt(null);
      qc.invalidateQueries({ queryKey: ["admin", "media"] });
    },
  });

  function copyUrl(url: string) {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(url);
      setTimeout(() => setCopied(null), 2000);
    });
  }

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.length) {
      await uploadMutation.mutateAsync(e.target.files);
      e.target.value = "";
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    if (e.dataTransfer.files.length) {
      uploadMutation.mutate(e.dataTransfer.files);
    }
  }

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Media Library"
        description={`${data?.total ?? 0} files`}
        action={
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploadMutation.isPending}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60 transition-colors"
          >
            {uploadMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Upload className="size-4" />
            )}
            Upload files
          </button>
        }
      />

      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        className="rounded-xl border-2 border-dashed border-border bg-muted/20 p-8 text-center text-sm text-muted-foreground hover:border-primary/40 transition-colors cursor-pointer"
        onClick={() => fileRef.current?.click()}
      >
        <Upload className="mx-auto size-8 mb-2 opacity-40" />
        Drag &amp; drop images here, or click to browse
        <br />
        <span className="text-xs">SVG, PNG, JPG, WEBP, AVIF, GIF · Max 10 MB each</span>
      </div>
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={handleFiles}
      />

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
        <input
          type="search"
          placeholder="Search by filename…"
          value={searchVal}
          onChange={(e) => {
            setSearchVal(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-xl" />
          ))}
        </div>
      ) : !data || data.rows.length === 0 ? (
        <AdminEmptyState
          title="No media files"
          description="Upload images to get started."
          icon={ImageIcon}
        />
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {data.rows.map((file) => (
            <div
              key={file.id}
              className="group relative aspect-square rounded-xl border border-border bg-muted/20 overflow-hidden"
            >
              <img
                src={imgUrl(file.url, 240)}
                alt={file.altText ?? file.originalName}
                className="h-full w-full object-cover"
                loading="lazy"
              />

              {/* Overlay actions */}
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-2">
                <button
                  type="button"
                  onClick={() => copyUrl(file.url)}
                  className="w-full rounded-md bg-card/90 py-1 text-xs font-medium text-foreground hover:bg-card flex items-center justify-center gap-1"
                  title="Copy URL"
                >
                  {copied === file.url ? <Check className="size-3" /> : <Copy className="size-3" />}
                  {copied === file.url ? "Copied" : "Copy URL"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditAlt({ id: file.id, alt: file.altText ?? "" })}
                  className="w-full rounded-md bg-card/90 py-1 text-xs font-medium text-foreground hover:bg-card"
                >
                  Edit alt
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteId(file.id)}
                  className="w-full rounded-md bg-destructive/90 py-1 text-xs font-semibold text-destructive-foreground hover:bg-destructive flex items-center justify-center gap-1"
                >
                  <Trash2 className="size-3" /> Delete
                </button>
              </div>

              {/* Mime badge */}
              <div className="absolute top-1 left-1">
                <Badge variant="outline" className="text-[9px] px-1 py-0 bg-card/80 border-0">
                  {file.mimeType.split("/")[1]?.toUpperCase()}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {page} of {totalPages} · {data?.total} files
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40 transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= totalPages}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete file"
        description="This file will be removed from the media library. Any pages using this image will show a broken image."
        confirmLabel="Delete"
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        isPending={deleteMutation.isPending}
      />

      {/* Alt text edit */}
      {editAlt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-80 rounded-xl border border-border bg-card p-5 shadow-lg space-y-4">
            <p className="font-semibold text-foreground text-sm">Edit alt text</p>
            <input
              type="text"
              value={editAlt.alt}
              onChange={(e) => setEditAlt({ ...editAlt, alt: e.target.value })}
              placeholder="Describe this image…"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setEditAlt(null)}
                className="rounded-lg border border-border px-4 py-1.5 text-sm hover:bg-accent"
              >
                Cancel
              </button>
              <button
                disabled={altMutation.isPending}
                onClick={() => altMutation.mutate({ id: editAlt.id, altText: editAlt.alt })}
                className="rounded-lg bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "");
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
