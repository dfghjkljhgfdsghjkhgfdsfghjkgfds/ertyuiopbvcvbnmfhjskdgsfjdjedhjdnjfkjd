/**
 * "Log out?" confirmation used by every logout button (storefront + admin).
 * Uses the styled dialog from ConfirmHost (mounted in the storefront root and
 * in AdminLayout).
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";

export function confirmLogout(where: "store" | "admin" = "store"): Promise<boolean> {
  return confirmAction({
    title: "Log out?",
    description:
      where === "admin"
        ? "You'll need to sign in again to use the admin panel."
        : "You'll need to sign in again to see your orders, wishlist and messages.",
    confirmLabel: "Log out",
    cancelLabel: "Stay signed in",
    variant: "destructive",
  });
}
