/**
 * ADMIN PAGE HEADER — LightMart Admin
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
    <div className={cn("flex items-start justify-between gap-4 mb-6", className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-extrabold text-foreground tracking-tight truncate">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
