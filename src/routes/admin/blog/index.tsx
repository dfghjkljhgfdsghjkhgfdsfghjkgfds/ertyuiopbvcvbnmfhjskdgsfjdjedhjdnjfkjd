/**
 * BLOG POSTS LIST — Battery Mandu Admin (/admin/blog)
 * Search, filter by status, publish / unpublish, delete.
 */

import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { imgUrl } from "@/lib/image-url";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import {
  adminDeleteBlogPost,
  adminListBlogPosts,
  adminSetBlogStatus,
} from "@/lib/admin/blog-fn";
import { BLOG_LAYOUT_OPTIONS } from "@/lib/blog";

export const Route = createFileRoute("/admin/blog/")({
  head: () => ({ meta: [{ title: "Blog — Admin" }] }),
  component: BlogListPage,
});

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "published", label: "Published" },
  { id: "draft", label: "Drafts" },
] as const;

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function BlogListPage() {
  const qc = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState<"all" | "draft" | "published">("all");

  React.useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "blog", status, q],
    queryFn: () => adminListBlogPosts({ data: { status, search: q || undefined } }),
  });

  const setStatusMut = useMutation({
    mutationFn: (v: { id: string; status: "draft" | "published" }) =>
      adminSetBlogStatus({ data: v }),
    onSuccess: (_r, v) => {
      toast.success(v.status === "published" ? "Post published" : "Moved to drafts");
      void qc.invalidateQueries({ queryKey: ["admin", "blog"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminDeleteBlogPost({ data: { id } }),
    onSuccess: () => {
      toast.success("Post deleted");
      void qc.invalidateQueries({ queryKey: ["admin", "blog"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const posts = data ?? [];
  const publishedCount = posts.filter((p) => p.status === "published").length;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Blog"
        description="Write buying guides, tips and reviews. Every published post is added to Google's sitemap automatically."
        action={
          <Link
            to="/admin/blog/$id"
            params={{ id: "new" }}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" /> New post
          </Link>
        }
      />

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatus(t.id)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                status === t.id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="relative block sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or URL…"
            className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
      </div>

      {isError ? (
        <AdminErrorState onRetry={() => void refetch()} />
      ) : isLoading ? (
        <AdminTableSkeleton />
      ) : posts.length === 0 ? (
        <AdminEmptyState
          icon={FileText}
          title={q || status !== "all" ? "No posts match" : "No blog posts yet"}
          description="Guides like “Best inverter for home in Nepal” bring free visitors from Google. Write your first one."
        />
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {posts.length} post{posts.length === 1 ? "" : "s"} · {publishedCount} published
          </p>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {posts.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-3 sm:gap-4">
                <div className="size-14 shrink-0 overflow-hidden rounded-lg bg-muted sm:h-16 sm:w-24">
                  {p.coverImage ? (
                    <img
                      src={imgUrl(p.coverImage, 200)}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="grid size-full place-items-center text-muted-foreground">
                      <FileText className="size-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/admin/blog/$id"
                      params={{ id: p.id }}
                      className="truncate font-semibold text-foreground hover:text-primary"
                    >
                      {p.title}
                    </Link>
                    {p.isFeatured && (
                      <Star className="size-3.5 fill-amber-400 text-amber-400" aria-label="Featured" />
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">/blog/{p.slug}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-semibold",
                        p.status === "published"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
                      )}
                    >
                      {p.status === "published" ? "Published" : "Draft"}
                    </span>
                    <span>{p.category}</span>
                    <span>
                      {BLOG_LAYOUT_OPTIONS.find((l) => l.id === p.layout)?.label ?? p.layout}
                    </span>
                    <span>{p.status === "published" ? fmtDate(p.publishedAt) : `Edited ${fmtDate(p.updatedAt)}`}</span>
                    <span>{p.views} views</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {p.status === "published" && (
                    <a
                      href={`/blog/${p.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      title="View on site"
                      className="hidden rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground sm:inline-flex"
                    >
                      <ExternalLink className="size-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    title={p.status === "published" ? "Unpublish" : "Publish"}
                    disabled={setStatusMut.isPending}
                    onClick={() =>
                      setStatusMut.mutate({
                        id: p.id,
                        status: p.status === "published" ? "draft" : "published",
                      })
                    }
                    className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {setStatusMut.isPending && setStatusMut.variables?.id === p.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : p.status === "published" ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                  <Link
                    to="/admin/blog/$id"
                    params={{ id: p.id }}
                    title="Edit"
                    className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="size-4" />
                  </Link>
                  <button
                    type="button"
                    title="Delete"
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: "Delete this post?",
                        itemName: p.title,
                        description: "It disappears from the blog and from Google's sitemap.",
                        confirmLabel: "Delete",
                        variant: "destructive",
                      });
                      if (ok) deleteMut.mutate(p.id);
                    }}
                    className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
