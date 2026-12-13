import { confirmLogout } from "@/lib/confirm-logout";
import * as React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  User,
  Settings,
  Heart,
  Bell,
  LogOut,
  ChevronDown,
  Loader2,
  Package,
  RotateCcw,
  XCircle,
  MessageSquareText,
} from "lucide-react";
import { openSellerChat } from "@/components/chat/chat-events";
import { useMutation } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import { logoutUser } from "@/lib/auth-server";

/**
 * PROFILE MENU — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Guest  → Sign In / Register links → /auth
 * Logged → Avatar initials + name + account links + logout
 */

type ProfileMenuProps = {
  className?: string;
  /** "bottomNav": mobile tab (avatar + "Profile"), menu opens upwards */
  variant?: "header" | "bottomNav";
  active?: boolean;
};

export function ProfileMenu({ className, variant = "header", active = false }: ProfileMenuProps) {
  const isTab = variant === "bottomNav";
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  // Close on outside click
  React.useEffect(() => {
    if (!open) return;
    function onOutside(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  // Close on Escape
  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const logoutMutation = useMutation({
    mutationFn: () => logoutUser(),
    onSuccess: () => {
      logout();
      setOpen(false);
      navigate({ to: "/" });
    },
  });

  const initials = user
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : null;

  return (
    <div ref={menuRef} className={cn("relative", className)}>
      {/* Trigger */}
      {isTab ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Profile and account"
          className="flex w-full flex-col items-center gap-0.5 px-1 py-2.5"
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt=""
              className={cn(
                "size-6 rounded-full object-cover",
                (open || active) && "ring-2 ring-primary",
              )}
            />
          ) : user ? (
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full text-[9px] font-bold",
                open || active
                  ? "bg-primary text-primary-foreground"
                  : "bg-primary/15 text-primary",
              )}
            >
              {initials}
            </span>
          ) : (
            <User
              className={cn(
                "size-5 transition-colors",
                open || active ? "text-primary" : "text-muted-foreground",
              )}
              strokeWidth={open || active ? 2.5 : 2}
            />
          )}
          <span
            className={cn(
              "text-[10px] transition-colors",
              open || active ? "font-bold text-primary" : "font-semibold text-muted-foreground",
            )}
          >
            Profile
          </span>
        </button>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Profile and account"
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-2.5 py-2 md:px-2.5 md:py-2",
            "text-sm font-semibold transition-all duration-150",
            !user
              ? "rounded-full bg-[#ffc619] px-3.5 text-[#1a1a1a] shadow-sm hover:bg-[#ffb800] hover:shadow-md md:px-4"
              : open
                ? "bg-accent text-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          {/* Icon / avatar */}
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className={cn(
                "size-8 md:size-7 shrink-0 rounded-full object-cover",
                open && "ring-2 ring-primary",
              )}
            />
          ) : (
            <span
              className={cn(
                "grid shrink-0 place-items-center rounded-full font-bold",
                user ? "size-9 text-sm md:size-10" : "size-8 text-xs md:size-7",
                user
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary border border-border text-muted-foreground",
                open && !user && "bg-primary/10 text-primary border-primary/20",
              )}
            >
              {initials ?? <User className="size-4 md:size-3.5" />}
            </span>
          )}

          {/* Label */}
          <span className="hidden lg:inline-block leading-tight">
            {user ? (
              <span className="block text-base font-bold capitalize leading-none text-foreground">
                {user.name.split(" ")[0]}
              </span>
            ) : (
              <span className="block text-sm font-bold leading-none">Sign in</span>
            )}
          </span>
          <ChevronDown
            className={cn(
              "hidden lg:block size-3.5 shrink-0 transition-transform duration-150",
              user ? "text-muted-foreground" : "text-[#1a1a1a]",
              open && "rotate-180",
            )}
          />
        </button>
      )}

      {/* Dropdown */}
      {open && (
        <div
          role="menu"
          aria-label="Account menu"
          className={cn(
            isTab
              ? "absolute bottom-full right-1 z-50 mb-3 max-h-[70dvh] overflow-y-auto"
              : "absolute right-0 top-full z-50 mt-2",
            "w-64 md:w-56 rounded-xl border border-border bg-card",
            "shadow-[var(--shadow-lg)] overflow-hidden py-1.5",
            "animate-in fade-in-0 zoom-in-95 duration-150",
          )}
        >
          {user ? (
            /* ── Authenticated ── */
            <>
              {/* User info */}
              <div className="px-4 pb-3 pt-2">
                <p className="text-sm font-bold text-foreground truncate">{user.name}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
              <div className="my-1 h-px bg-border" />

              <MenuLink
                to="/orders"
                icon={Package}
                label="My Orders"
                onClick={() => setOpen(false)}
              />
              <MenuLink
                to="/returns"
                icon={RotateCcw}
                label="My Returns"
                onClick={() => setOpen(false)}
              />
              <MenuLink
                to="/cancellations"
                icon={XCircle}
                label="My Cancellations"
                onClick={() => setOpen(false)}
              />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  openSellerChat({});
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-sm font-medium text-foreground transition-colors duration-100 hover:bg-accent md:py-2.5"
              >
                <MessageSquareText className="size-4 shrink-0 text-muted-foreground" />
                Messages
              </button>

              <MenuLink
                to="/pages"
                icon={Heart}
                label="My Wishlist"
                onClick={() => setOpen(false)}
              />
              <MenuLink
                to="/notifications"
                icon={Bell}
                label="Notifications"
                onClick={() => setOpen(false)}
              />
              <div className="my-1 h-px bg-border" />
              <MenuLink
                to="/settings"
                icon={User}
                label="Edit Profile"
                onClick={() => setOpen(false)}
              />
              <MenuLink
                to="/settings"
                icon={Settings}
                label="Account Settings"
                onClick={() => setOpen(false)}
              />
              <div className="my-1 h-px bg-border" />

              <button
                type="button"
                role="menuitem"
                disabled={logoutMutation.isPending}
                onClick={async () => {
                  setOpen(false);
                  if (await confirmLogout()) logoutMutation.mutate();
                }}
                className={cn(
                  "flex w-full items-center gap-3 px-4 py-3 md:py-2.5",
                  "text-sm font-medium text-destructive",
                  "hover:bg-destructive/10 active:bg-destructive/15 transition-colors",
                  logoutMutation.isPending && "opacity-60 pointer-events-none",
                )}
              >
                {logoutMutation.isPending ? (
                  <Loader2 className="size-4 shrink-0 animate-spin" />
                ) : (
                  <LogOut className="size-4 shrink-0" />
                )}
                {logoutMutation.isPending ? "Signing out…" : "Log out"}
              </button>
            </>
          ) : (
            /* ── Guest ── */
            <>
              <div className="px-4 pb-3 pt-2">
                <p className="mb-3 md:mb-2 text-xs text-muted-foreground">
                  Sign in to view your orders, wishlist and more.
                </p>
                <div className="flex gap-2">
                  <Link
                    to="/auth"
                    search={{ tab: "login" }}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex-1 rounded-lg border border-primary py-2 md:py-1.5 text-center",
                      "text-xs font-semibold text-primary hover:bg-primary/5 active:bg-primary/10 transition-colors",
                    )}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/auth"
                    search={{ tab: "register" }}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex-1 rounded-lg bg-primary py-2 md:py-1.5 text-center",
                      "text-xs font-semibold text-primary-foreground hover:bg-primary-hover active:opacity-90 transition-all",
                    )}
                  >
                    Register
                  </Link>
                </div>
              </div>

              <div className="my-1 h-px bg-border" />
              <MenuLink
                to="/orders"
                icon={Package}
                label="My Orders"
                onClick={() => setOpen(false)}
              />
              <MenuLink
                to="/pages"
                icon={Heart}
                label="My Wishlist"
                onClick={() => setOpen(false)}
              />
              <MenuLink
                to="/notifications"
                icon={Bell}
                label="Notifications"
                onClick={() => setOpen(false)}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MenuLink({
  to,
  icon: Icon,
  label,
  onClick,
}: {
  to: string;
  icon: React.ElementType;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link
      to={to as "/"}
      role="menuitem"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 px-4 py-3 md:py-2.5",
        "text-sm font-medium text-foreground",
        "hover:bg-accent active:bg-accent/80 transition-colors duration-100",
      )}
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      {label}
    </Link>
  );
}
