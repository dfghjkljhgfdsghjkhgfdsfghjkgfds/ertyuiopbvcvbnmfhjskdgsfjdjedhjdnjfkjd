-- Migration 0001: Update admin roles/permissions schema for RBAC v2
-- Drops old admin_permissions table, recreates with flat permission string column.
-- Adds user_permission_grants for per-user overrides.

-- Step 1: Drop old admin_permissions table (had resource+canView/canCreate/canEdit/canDelete)
DROP TABLE IF EXISTS admin_permissions;

-- Step 2: Recreate admin_permissions with flat permission strings
CREATE TABLE IF NOT EXISTS `admin_permissions` (
  `id` text PRIMARY KEY NOT NULL,
  `role_id` text NOT NULL REFERENCES `admin_roles`(`id`) ON DELETE CASCADE,
  `permission` text NOT NULL,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS `idx_permissions_role` ON `admin_permissions` (`role_id`);
CREATE UNIQUE INDEX IF NOT EXISTS `idx_permissions_role_perm` ON `admin_permissions` (`role_id`, `permission`);

-- Step 3: Add user_permission_grants table for per-user overrides
CREATE TABLE IF NOT EXISTS `user_permission_grants` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `permission` text NOT NULL,
  `granted` integer NOT NULL DEFAULT true,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS `idx_user_grants_user` ON `user_permission_grants` (`user_id`);
CREATE UNIQUE INDEX IF NOT EXISTS `idx_user_grants_user_perm` ON `user_permission_grants` (`user_id`, `permission`);

-- Step 4: Clear old role data so seed re-inserts with new schema
DELETE FROM admin_roles;
