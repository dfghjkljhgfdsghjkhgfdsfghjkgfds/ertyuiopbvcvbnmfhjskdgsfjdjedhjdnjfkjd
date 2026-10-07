/**
 * Human-readable names for permission strings, grouped by area (client-safe).
 * Canonical location: shared/constants/permission-labels.ts
 * Original: src/lib/admin/permission-labels.ts (shim re-exports from here)
 */

export const PERMISSION_GROUPS: { title: string; permissions: [string, string][] }[] = [
  {
    title: "Products",
    permissions: [
      ["products.view", "View products"],
      ["products.create", "Create products"],
      ["products.update", "Edit products"],
      ["products.delete", "Archive products"],
      ["products.publish", "Publish / unpublish"],
    ],
  },
  {
    title: "Categories & brands",
    permissions: [
      ["categories.view", "View categories"],
      ["categories.create", "Create categories"],
      ["categories.update", "Edit categories"],
      ["categories.delete", "Archive categories"],
      ["brands.view", "View brands"],
      ["brands.create", "Create brands"],
      ["brands.update", "Edit brands"],
      ["brands.delete", "Archive brands"],
    ],
  },
  {
    title: "Orders & customers",
    permissions: [
      ["orders.view", "View orders"],
      ["orders.update", "Update order status"],
      ["orders.cancel", "Cancel orders"],
      ["orders.refund", "Refund orders"],
      ["customers.view", "View users"],
      ["customers.update", "Activate / deactivate users"],
    ],
  },
  {
    title: "Inventory & media",
    permissions: [
      ["inventory.view", "View inventory"],
      ["inventory.update", "Adjust stock"],
      ["media.view", "View media"],
      ["media.upload", "Upload media"],
      ["media.delete", "Delete media"],
    ],
  },
  {
    title: "Marketing & content",
    permissions: [
      ["promos.view", "View promo codes"],
      ["promos.create", "Create promo codes"],
      ["promos.update", "Edit promo codes"],
      ["promos.delete", "Archive promo codes"],
      ["homepage.view", "View homepage content"],
      ["homepage.update", "Edit homepage content"],
      ["reviews.view", "View reviews"],
      ["reviews.moderate", "Approve / reject reviews"],
      ["reviews.delete", "Delete reviews"],
    ],
  },
  {
    title: "Shipping & policies",
    permissions: [
      ["shipping.view", "View delivery zones & charges"],
      ["shipping.manage", "Manage delivery zones, charges & address data"],
      ["policies.view", "View return policies"],
      ["policies.manage", "Manage return policies"],
    ],
  },
  {
    title: "Administration",
    permissions: [
      ["settings.view", "View store settings"],
      ["settings.update", "Change store settings"],
      ["admin_users.view", "View staff & roles"],
      ["admin_users.manage", "Manage staff & roles"],
      ["audit_logs.view", "View audit logs"],
    ],
  },
];

export const PERMISSION_LABELS: Record<string, string> = Object.fromEntries(
  PERMISSION_GROUPS.flatMap((g) => g.permissions),
);
