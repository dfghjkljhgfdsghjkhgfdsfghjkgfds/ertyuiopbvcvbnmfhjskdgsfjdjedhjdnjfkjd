import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";

/** Title band for product listing pages (shop, department, search, brand). */
export function ListingBanner({
  title,
  subtitle,
  className,
}: {
  title: string;
  subtitle?: string | undefined;
  className?: string;
}) {
  const { user } = useAuth();
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4",
        className,
      )}
    >
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {!user && (
        <Link
          to="/auth"
          search={{ tab: "register" }}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium text-primary hover:border-primary"
        >
          <Lock className="size-3.5" /> Register free to see wholesale prices
        </Link>
      )}
    </div>
  );
}
