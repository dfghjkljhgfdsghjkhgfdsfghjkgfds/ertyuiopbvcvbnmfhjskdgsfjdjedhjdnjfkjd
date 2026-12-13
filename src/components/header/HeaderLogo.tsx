import { Link } from "@tanstack/react-router";
import { useStoreConfig, useStoreLogo } from "@/providers/StoreProvider";
import { cn } from "@/lib/utils";

/**
 * HEADER LOGO — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders the brand logo image + store name as a home link.
 * Store name and logo are read from StoreConfig — zero hard-coding.
 *
 * Props:
 *   compact — hides the text name, shows logo only (used on mobile)
 */

type HeaderLogoProps = {
  compact?: boolean;
  className?: string;
};

export function HeaderLogo({ compact = false, className }: HeaderLogoProps) {
  const { name } = useStoreConfig();
  const logo = useStoreLogo();

  return (
    <Link
      to="/"
      aria-label={`${name} — go to homepage`}
      className={cn(
        "group flex shrink-0 items-center gap-2 md:gap-2.5 outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-lg",
        className,
      )}
    >
      {/* Logo image */}
      <img
        src={logo}
        alt="" /* decorative — link label covers it */
        aria-hidden="true"
        className={cn(
          "object-contain transition-all duration-150",
          "group-hover:opacity-85 active:scale-95",
          "h-11 w-auto md:h-14",
        )}
      />
    </Link>
  );
}
