/**
 * ROLES & PERMISSIONS — ADS Wholesaler Admin (/admin/roles)
 * View and edit which permissions each staff role has.
 */

import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Lock, Save, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminErrorState, AdminTableSkeleton } from "@/components/admin/shared/AdminStates";
import { ROLE_LABELS } from "@/lib/admin/auth-types";
import { PERMISSION_GROUPS } from "@/lib/admin/permission-labels";
import { getRolesMatrix, saveRolePermissions } from "@/lib/admin/team-fn";

export const Route = createFileRoute("/admin/roles")({
  head: () => ({ meta: [{ title: "Roles & Permissions — ADS Wholesaler Admin" }] }),
  component: RolesPage,
});

function RolesPage() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => getRolesMatrix(),
  });
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const roles = data?.roles ?? [];
  const role = roles.find((r) => r.id === selectedId) ?? roles[0];

  const [draft, setDraft] = React.useState<Set<string>>(new Set());
  React.useEffect(() => {
    if (role) setDraft(new Set(role.permissions));
  }, [role?.id, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const locked = role?.name === "super_admin" || !data?.canManage;
  const dirty =
    !!role &&
    (draft.size !== role.permissions.length || role.permissions.some((p) => !draft.has(p)));

  const mutation = useMutation({
    mutationFn: () => saveRolePermissions({ data: { roleId: role!.id, permissions: [...draft] } }),
    onSuccess: () => {
      toast.success("Role permissions saved. Staff get the change on their next page load.");
      qc.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
    onError: (e: Error) => toast.error(e.message || "Failed to save."),
  });

  function toggle(p: string) {
    setDraft((d) => {
      const next = new Set(d);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  }

  function toggleGroup(perms: string[], on: boolean) {
    setDraft((d) => {
      const next = new Set(d);
      for (const p of perms) {
        if (on) next.add(p);
        else next.delete(p);
      }
      return next;
    });
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Roles & Permissions"
        description="Choose what each staff role can see and do."
      />
      {isError && <AdminErrorState onRetry={() => refetch()} />}
      {isLoading ? (
        <AdminTableSkeleton rows={6} cols={3} />
      ) : (
        role && (
          <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
            {/* Role list */}
            <div className="space-y-2">
              {roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={cn(
                    "w-full rounded-xl border p-3 text-left transition-colors",
                    r.id === role.id
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card hover:bg-accent",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {ROLE_LABELS[r.name] ?? r.name}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Users className="size-3" /> {r.members}
                    </span>
                  </div>
                  {r.description && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{r.description}</p>
                  )}
                  <p className="mt-1 text-[11px] font-medium text-primary">
                    {r.name === "super_admin" ? "All" : r.permissions.length} permissions
                  </p>
                </button>
              ))}
            </div>

            {/* Permission matrix */}
            <div className="rounded-xl border border-border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-primary" />
                  <h2 className="text-sm font-semibold">{ROLE_LABELS[role.name] ?? role.name}</h2>
                </div>
                {locked ? (
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Lock className="size-3" />
                    {role.name === "super_admin"
                      ? "Super admin always has full access"
                      : "You can view but not change roles"}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!dirty || mutation.isPending}
                    onClick={() => mutation.mutate()}
                    className="flex items-center gap-2 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
                  >
                    {mutation.isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    Save
                  </button>
                )}
              </div>
              <div className="grid gap-x-8 gap-y-5 p-5 md:grid-cols-2">
                {PERMISSION_GROUPS.map((group) => {
                  const keys = group.permissions.map(([k]) => k);
                  const all = keys.every((k) => role.name === "super_admin" || draft.has(k));
                  return (
                    <fieldset key={group.title} disabled={locked}>
                      <legend className="mb-2 flex w-full items-center justify-between text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {group.title}
                        {!locked && (
                          <button
                            type="button"
                            onClick={() => toggleGroup(keys, !all)}
                            className="text-[11px] font-medium normal-case tracking-normal text-primary hover:underline"
                          >
                            {all ? "Clear all" : "Select all"}
                          </button>
                        )}
                      </legend>
                      <div className="space-y-1.5">
                        {group.permissions.map(([key, label]) => (
                          <label
                            key={key}
                            className={cn(
                              "flex items-center gap-2 text-sm",
                              locked ? "cursor-default" : "cursor-pointer",
                            )}
                          >
                            <input
                              type="checkbox"
                              className="size-4 accent-primary"
                              checked={role.name === "super_admin" || draft.has(key)}
                              onChange={() => toggle(key)}
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
