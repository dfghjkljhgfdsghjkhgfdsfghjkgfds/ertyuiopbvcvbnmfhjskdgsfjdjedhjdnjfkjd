/**
 * ADMIN PAGE HEADER — ADS Wholesaler Admin
 * Consistent heading + description + action slot for every admin page.
 */

import { cn } from "@/lib/utils";

type AdminPageHeaderProps = {
  title: string;
  description?: string | undefined;
  action?: React.ReactNode | undefined;
  className?: string | undefined;
};

export function AdminPageHeader({ title, description, action, className }: AdminPageHeaderProps) {
  return (
    // Phones: title on top, actions below (full width). sm+: side by side.
    <div
      className={cn(
        "mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-extrabold text-foreground tracking-tight truncate">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="min-w-0 max-w-full sm:max-w-[65%] sm:shrink-0">{action}</div>}
    </div>
  );
}
