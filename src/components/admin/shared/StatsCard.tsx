/**
 * STATS CARD — LightMart Admin
 * KPI card for dashboard metrics. Always sourced from real DB data.
 */

import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type Trend = "up" | "down" | "neutral";

type StatsCardProps = {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string | undefined;
  trend?: Trend | undefined;
  trendLabel?: string | undefined;
  colorClass?: string | undefined;
  isLoading?: boolean | undefined;
};

export function StatsCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  trendLabel,
  colorClass = "text-primary",
  isLoading = false,
}: StatsCardProps) {
  if (isLoading) return <StatsCardSkeleton />;

  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground leading-tight">{title}</p>
        <div
          className={cn(
            "size-8 rounded-lg bg-current/10 flex items-center justify-center shrink-0",
            colorClass,
          )}
        >
          <Icon className={cn("size-4", colorClass)} />
        </div>
      </div>

      <div>
        <p className="text-2xl font-extrabold text-foreground tabular-nums leading-none">{value}</p>
        {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      </div>

      {trend && trendLabel && (
        <div className="flex items-center gap-1">
          {trend === "up" && <TrendingUp className="size-3.5 text-success" />}
          {trend === "down" && <TrendingDown className="size-3.5 text-destructive" />}
          {trend === "neutral" && <Minus className="size-3.5 text-muted-foreground" />}
          <span
            className={cn(
              "text-xs font-semibold",
              trend === "up" && "text-success",
              trend === "down" && "text-destructive",
              trend === "neutral" && "text-muted-foreground",
            )}
          >
            {trendLabel}
          </span>
        </div>
      )}
    </div>
  );
}

function StatsCardSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="size-8 rounded-lg" />
      </div>
      <div>
        <Skeleton className="h-7 w-20" />
        <Skeleton className="mt-1 h-3 w-32" />
      </div>
    </div>
  );
}
