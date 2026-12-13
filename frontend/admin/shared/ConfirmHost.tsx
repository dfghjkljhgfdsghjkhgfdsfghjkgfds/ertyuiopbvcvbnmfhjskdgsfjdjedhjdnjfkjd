/**
 * CONFIRM HOST — ADS Wholesaler Admin
 * ─────────────────────────────────────────────────────────────────────────────
 * One styled confirmation dialog for the whole admin panel, usable from any
 * event handler without wiring state:
 *
 *   if (!(await confirmAction({ title: "Delete product?", description: "…" }))) return;
 *
 * <ConfirmHost /> is mounted once in AdminLayout. Never use window.confirm().
 */

import * as React from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export type ConfirmOptions = {
  title: string;
  description?: React.ReactNode;
  /** Name of the thing being removed, shown in bold */
  itemName?: string | null | undefined;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "destructive" | "default";
};

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

let show: ((p: Pending) => void) | null = null;

/** Ask the admin to confirm. Resolves true when confirmed, false when cancelled. */
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    if (show) show({ ...options, resolve });
    // Host not mounted (shouldn't happen inside the admin) — fall back safely
    else resolve(typeof window !== "undefined" && window.confirm(options.title));
  });
}

/** Shortcut for the common "delete X?" case */
export function confirmDelete(what: string, itemName?: string | null, extra?: string) {
  return confirmAction({
    title: `Delete ${what}?`,
    itemName,
    description: extra ?? "This can't be undone.",
    confirmLabel: "Delete",
    variant: "destructive",
  });
}

export function ConfirmHost() {
  const [pending, setPending] = React.useState<Pending | null>(null);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    show = (p) => {
      setPending(p);
      setOpen(true);
    };
    return () => {
      show = null;
    };
  }, []);

  const finish = (ok: boolean) => {
    pending?.resolve(ok);
    setOpen(false);
  };

  const destructive = (pending?.variant ?? "destructive") === "destructive";
  const Icon = destructive ? Trash2 : AlertTriangle;

  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && finish(false)}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-start gap-4">
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-full",
                destructive ? "bg-destructive/10 text-destructive" : "bg-warning/15 text-warning",
              )}
            >
              <Icon className="size-5" />
            </span>
            <div className="min-w-0 space-y-1.5 text-left">
              <AlertDialogTitle>{pending?.title}</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="text-sm text-muted-foreground">
                  {pending?.itemName && (
                    <p className="mb-1 break-words font-semibold text-foreground">
                      “{pending.itemName}”
                    </p>
                  )}
                  {pending?.description}
                </div>
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => finish(false)}>
            {pending?.cancelLabel ?? "Cancel"}
          </AlertDialogCancel>
          <AlertDialogAction
            autoFocus
            onClick={() => finish(true)}
            className={cn(
              destructive && "bg-destructive text-destructive-foreground hover:bg-destructive/90",
            )}
          >
            {pending?.confirmLabel ?? "Confirm"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
