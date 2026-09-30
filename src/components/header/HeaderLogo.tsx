import { Link } from "@tanstack/react-router";
import logo from "@/assets/logo.png";
import { useStoreConfig } from "@/providers/StoreProvider";
import { cn } from "@/lib/utils";

/**
 * HEADER LOGO — LightMart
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
        alt=""                          /* decorative — link label covers it */
        aria-hidden="true"
        width={40}
        height={40}
        className={cn(
          "object-contain transition-all duration-150",
          "group-hover:opacity-85 active:scale-95",
          compact ? "size-8 md:size-8" : "size-9 md:size-10",
        )}
      />

      {/* Store name — hidden in compact mode */}
      {!compact && (
        <span
          className={cn(
            "select-none font-extrabold tracking-tight text-foreground",
            "transition-colors duration-150 group-hover:text-primary",
            "text-lg md:text-xl leading-none",
          )}
        >
          {name}
        </span>
      )}
    </Link>
  );
}
