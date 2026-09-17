import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  delta?: number | null;
  deltaLabel?: string;
  /** Inverts the good/bad colouring — used for costs and payables. */
  invertDelta?: boolean;
  loading?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  delta,
  deltaLabel,
  invertDelta = false,
  loading = false,
  className,
}: StatCardProps) {
  const positive = (delta ?? 0) >= 0;
  const good = invertDelta ? !positive : positive;
  const showMeta =
    (!loading && delta !== null && delta !== undefined) ||
    Boolean(deltaLabel) ||
    Boolean(hint);

  return (
    <Card className={cn("gap-0 py-3 sm:py-4", className)}>
      <CardContent className="px-3 sm:px-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] font-medium uppercase leading-tight tracking-wide text-muted-foreground sm:text-xs">
            {label}
          </p>
          {Icon ? (
            <Icon className="size-3.5 shrink-0 text-muted-foreground sm:size-4" />
          ) : null}
        </div>

        {loading ? (
          <Skeleton className="mt-2 h-6 w-24 sm:h-7 sm:w-28" />
        ) : (
          <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight sm:mt-1.5 sm:text-2xl">
            {value}
          </p>
        )}

        {showMeta ? (
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            {loading || delta === null || delta === undefined ? null : (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 font-medium tabular-nums",
                  good ? "text-emerald-500" : "text-red-500",
                )}
              >
                {positive ? (
                  <ArrowUpRight className="size-3" />
                ) : (
                  <ArrowDownRight className="size-3" />
                )}
                {Math.abs(delta).toFixed(1)}%
              </span>
            )}
            {deltaLabel ? <span>{deltaLabel}</span> : null}
            {hint ? <span>{hint}</span> : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
