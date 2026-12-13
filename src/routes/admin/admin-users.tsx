/**
 * ADMIN USERS — ADS Wholesaler Admin (/admin/admin-users)
 * Staff accounts: add, promote a customer, change role, deactivate,
 * reset password, and per-person permission overrides.
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, KeyRound, Loader2, Plus, ShieldCheck, UserCog, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ROLE_LABELS } from "@/lib/admin/auth-types";
import { PERMISSION_GROUPS } from "@/lib/admin/permission-labels";
import {
  createStaff,
  listStaff,
  promoteCustomer,
  resetStaffPassword,
  setStaffPermissionOverride,
  updateStaff,
  type StaffRole,
} from "@/lib/admin/team-fn";

export const Route = createFileRoute("/admin/admin-users")({
  head: () => ({ meta: [{ title: "Admin Users — ADS Wholesaler Admin" }] }),
  component: AdminUsersPage,
});

const ROLE_OPTIONS: StaffRole[] = [
  "super_admin",
  "admin",
  "catalog_manager",
  "order_manager",
  "content_manager",
  "customer_support",
];

type StaffList = Awaited<ReturnType<typeof listStaff>>;
type Staff = StaffList["staff"][number];

function AdminUsersPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "staff"],
    queryFn: () => listStaff(),
  });
  const [adding, setAdding] = React.useState<"new" | "promote" | null>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const editing = data?.staff.find((s) => s.id === editingId) ?? null;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Admin Users"
        description={`${data?.staff.length ?? 0} staff accounts`}
        action={
          data?.canManage && (
            <div className="flex gap-2">
              <button
                onClick={() => setAdding("promote")}
                className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                <UserCog className="size-4" /> Promote customer
              </button>
              <button
                onClick={() => setAdding("new")}
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                <Plus className="size-4" /> Add staff
              </button>
            </div>
          )
        }
      />

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="hidden grid-cols-[2fr_1.2fr_1fr_1fr_90px] gap-3 border-b border-border bg-muted/40 px-4 py-2.5 md:grid">
          {["Staff member", "Role", "Last login", "Status", ""].map((h) => (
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
            <AdminTableSkeleton rows={4} cols={4} />
          </div>
        ) : !data || data.staff.length === 0 ? (
          <AdminEmptyState
            title="No staff yet"
            description="Add your first team member."
            icon={UserCog}
          />
        ) : (
          <div className="divide-y divide-border">
            {data.staff.map((s) => (
              <div
                key={s.id}
                className="grid grid-cols-1 gap-2 px-4 py-3 md:grid-cols-[2fr_1.2fr_1fr_1fr_90px] md:items-center md:gap-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {s.name}
                    {s.id === data.currentAdminId && (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        (you)
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{s.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className="text-[11px]">
                    {ROLE_LABELS[s.role] ?? s.role}
                  </Badge>
                  {s.overrides.length > 0 && (
                    <span className="text-[11px] text-primary">
                      +{s.overrides.length} overrides
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {s.lastLoginAt ? new Date(s.lastLoginAt).toLocaleString() : "Never"}
                </p>
                <div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px]",
                      s.isActive
                        ? "border-success/20 bg-success/10 text-success"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {s.isActive ? "Active" : "Deactivated"}
                  </Badge>
                </div>
                <div className="md:text-right">
                  {data.canManage && (
                    <button
                      onClick={() => setEditingId(s.id)}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                    >
                      Manage
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AddStaffSheet
        mode={adding}
        isSuperAdmin={!!data?.isSuperAdmin}
        onClose={() => setAdding(null)}
      />
      <ManageStaffSheet
        staff={editing}
        isSelf={editing?.id === data?.currentAdminId}
        isSuperAdmin={!!data?.isSuperAdmin}
        onClose={() => setEditingId(null)}
      />
    </div>
  );
}

// ─── Add / promote ────────────────────────────────────────────────────────────

function AddStaffSheet({
  mode,
  isSuperAdmin,
  onClose,
}: {
  mode: "new" | "promote" | null;
  isSuperAdmin: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = React.useState({
    name: "",
    email: "",
    password: "",
    role: "catalog_manager" as StaffRole,
  });
  React.useEffect(() => {
    if (mode) setForm({ name: "", email: "", password: "", role: "catalog_manager" });
  }, [mode]);

  const mutation = useMutation({
    mutationFn: () =>
      mode === "promote"
        ? promoteCustomer({ data: { email: form.email, role: form.role } })
        : createStaff({ data: form }),
    onSuccess: () => {
      toast.success(mode === "promote" ? "Customer promoted to staff." : "Staff account created.");
      qc.invalidateQueries({ queryKey: ["admin", "staff"] });
      qc.invalidateQueries({ queryKey: ["admin", "roles"] });
      onClose();
    },
    onError: (e: Error) => toast.error(readError(e)),
  });

  return (
    <Sheet open={mode !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="mb-5">
          <SheetTitle>{mode === "promote" ? "Promote a customer" : "Add staff member"}</SheetTitle>
        </SheetHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="space-y-4"
        >
          {mode === "promote" && (
            <p className="text-sm text-muted-foreground">
              Give an existing customer account access to the admin panel. They sign in at
              /admin/login with their current password.
            </p>
          )}
          {mode === "new" && (
            <TextField
              label="Full name"
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
            />
          )}
          <TextField
            label="Email"
            type="email"
            value={form.email}
            onChange={(v) => setForm({ ...form, email: v })}
          />
          {mode === "new" && (
            <TextField
              label="Temporary password"
              type="password"
              value={form.password}
              onChange={(v) => setForm({ ...form, password: v })}
              help="8+ characters with an uppercase letter and a number. Share it securely; they can change it later."
            />
          )}
          <RoleSelect
            value={form.role}
            isSuperAdmin={isSuperAdmin}
            onChange={(role) => setForm({ ...form, role })}
          />
          <button
            type="submit"
            disabled={mutation.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
          >
            {mutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <UserPlus className="size-4" />
            )}
            {mode === "promote" ? "Promote" : "Create account"}
          </button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

// ─── Manage existing staff ────────────────────────────────────────────────────

function ManageStaffSheet({
  staff,
  isSelf,
  isSuperAdmin,
  onClose,
}: {
  staff: Staff | null;
  isSelf: boolean;
  isSuperAdmin: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [role, setRole] = React.useState<StaffRole>("admin");
  const [password, setPassword] = React.useState("");
  React.useEffect(() => {
    if (staff) {
      setRole(staff.role as StaffRole);
      setPassword("");
    }
  }, [staff?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "staff"] });
  const onError = (e: Error) => toast.error(readError(e));

  const update = useMutation({
    mutationFn: (patch: { role?: StaffRole | "customer"; isActive?: boolean }) =>
      updateStaff({ data: { id: staff!.id, ...patch } }),
    onSuccess: (_, patch) => {
      toast.success(patch.role === "customer" ? "Staff access removed." : "Saved.");
      refresh();
      qc.invalidateQueries({ queryKey: ["admin", "roles"] });
      if (patch.role === "customer") onClose();
    },
    onError,
  });
  const reset = useMutation({
    mutationFn: () => resetStaffPassword({ data: { id: staff!.id, password } }),
    onSuccess: () => {
      toast.success("Password reset. They've been signed out everywhere.");
      setPassword("");
    },
    onError,
  });
  const override = useMutation({
    mutationFn: (v: { permission: string; mode: "inherit" | "grant" | "deny" }) =>
      setStaffPermissionOverride({ data: { userId: staff!.id, ...v } }),
    onSuccess: refresh,
    onError,
  });

  if (!staff) return <Sheet open={false} />;

  const overrideOf = (p: string) => staff.overrides.find((o) => o.permission === p);

  return (
    <Sheet open onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="mb-5">
          <SheetTitle>{staff.name}</SheetTitle>
          <p className="text-sm text-muted-foreground">{staff.email}</p>
        </SheetHeader>

        <div className="space-y-6">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">Role</h3>
            <RoleSelect
              value={role}
              isSuperAdmin={isSuperAdmin}
              disabled={isSelf}
              onChange={setRole}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isSelf || role === staff.role || update.isPending}
                onClick={() => update.mutate({ role })}
                className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                Save role
              </button>
              <button
                type="button"
                disabled={isSelf || update.isPending}
                onClick={() => update.mutate({ isActive: !staff.isActive })}
                className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
              >
                {staff.isActive ? "Deactivate account" : "Reactivate account"}
              </button>
              <button
                type="button"
                disabled={isSelf || update.isPending}
                onClick={async () => {
                  if (
                    await confirmAction({
                      title: "Remove admin access?",
                      itemName: staff.name,
                      description:
                        "They keep a normal customer account but can no longer open the admin panel.",
                      confirmLabel: "Remove access",
                    })
                  ) {
                    update.mutate({ role: "customer" });
                  }
                }}
                className="rounded-lg border border-destructive/40 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                Remove staff access
              </button>
            </div>
            {isSelf && (
              <p className="text-xs text-muted-foreground">
                You can't change your own role or status.
              </p>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <KeyRound className="size-4" /> Reset password
            </h3>
            <div className="flex gap-2">
              <PasswordInput
                value={password}
                onChange={setPassword}
                placeholder="New password"
                className="flex-1"
              />
              <button
                type="button"
                disabled={password.length < 8 || reset.isPending}
                onClick={() => reset.mutate()}
                className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
              >
                Reset
              </button>
            </div>
          </section>

          {!isSelf && staff.role !== "super_admin" && (
            <section className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="size-4" /> Permission overrides
              </h3>
              <p className="text-xs text-muted-foreground">
                “Role default” follows the Roles page. Allow or Block changes it for this person
                only.
              </p>
              {PERMISSION_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.title}
                  </p>
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {group.permissions.map(([key, label]) => {
                      const o = overrideOf(key);
                      const mode = o ? (o.granted ? "grant" : "deny") : "inherit";
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-2 px-3 py-1.5"
                        >
                          <span className="text-sm">{label}</span>
                          <select
                            value={mode}
                            disabled={override.isPending}
                            onChange={(e) =>
                              override.mutate({
                                permission: key,
                                mode: e.target.value as "inherit" | "grant" | "deny",
                              })
                            }
                            className={cn(
                              "rounded-md border border-border bg-background px-2 py-1 text-xs",
                              mode === "grant" && "border-success/40 text-success",
                              mode === "deny" && "border-destructive/40 text-destructive",
                            )}
                          >
                            <option value="inherit">Role default</option>
                            <option value="grant">Allow</option>
                            <option value="deny">Block</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Small helpers ────────────────────────────────────────────────────────────

function RoleSelect({
  value,
  onChange,
  isSuperAdmin,
  disabled,
}: {
  value: StaffRole;
  onChange: (r: StaffRole) => void;
  isSuperAdmin: boolean;
  disabled?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">Role</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as StaffRole)}
        className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
      >
        {ROLE_OPTIONS.filter((r) => isSuperAdmin || r !== "super_admin" || r === value).map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </select>
    </label>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
  help,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  help?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      {type === "password" ? (
        <PasswordInput value={value} onChange={onChange} required />
      ) : (
        <input
          type={type}
          value={value}
          required
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      )}
      {help && <span className="text-xs text-muted-foreground">{help}</span>}
    </label>
  );
}

/** Password box with a show / hide (eye) button. */
function PasswordInput({
  value,
  onChange,
  placeholder,
  required,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}) {
  const [show, setShow] = React.useState(false);
  return (
    <div className={cn("relative", className)}>
      <input
        type={show ? "text" : "password"}
        value={value}
        required={required}
        placeholder={placeholder}
        autoComplete="new-password"
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-border bg-background py-2 pl-3 pr-10 text-sm outline-none focus:ring-2 focus:ring-ring"
      />
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          setShow((v) => !v);
        }}
        className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        aria-label={show ? "Hide password" : "Show password"}
        title={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

/** Zod validation errors from server functions arrive as a JSON array string. */
function readError(e: Error): string {
  try {
    const parsed = JSON.parse(e.message) as { message?: string }[];
    if (Array.isArray(parsed) && parsed[0]?.message) return parsed[0].message;
  } catch {
    // not JSON
  }
  return e.message || "Something went wrong.";
}
