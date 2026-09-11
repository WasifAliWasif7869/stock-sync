"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";

export interface MobileCardField {
  label: string;
  value: React.ReactNode;
}

interface MobileCardProps {
  href?: string;
  onClick?: () => void;
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Right-aligned headline value, usually money. */
  amount?: React.ReactNode;
  amountCaption?: React.ReactNode;
  badges?: React.ReactNode;
  fields?: MobileCardField[];
  actions?: React.ReactNode;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  selectLabel?: string;
}

/**
 * One record rendered as a stacked card. Tables become unreadable on a phone, so
 * every list falls back to these below the `md` breakpoint.
 */
export function MobileCard({
  href,
  onClick,
  leading,
  title,
  subtitle,
  amount,
  amountCaption,
  badges,
  fields,
  actions,
  selected,
  onSelectedChange,
  selectLabel,
}: MobileCardProps) {
  const interactive = Boolean(href || onClick);

  const header = (
    <div className="flex min-w-0 flex-1 items-start gap-3">
      {leading}
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 text-sm font-medium leading-snug">{title}</div>
        {subtitle ? (
          <div className="truncate text-xs text-muted-foreground">{subtitle}</div>
        ) : null}
      </div>
      {amount !== undefined ? (
        <div className="shrink-0 text-right">
          <div className="text-sm font-semibold tabular-nums">{amount}</div>
          {amountCaption ? (
            <div className="text-[11px] text-muted-foreground">{amountCaption}</div>
          ) : null}
        </div>
      ) : null}
      {interactive && !actions ? (
        <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      ) : null}
    </div>
  );

  return (
    <div className="flex items-start gap-2 px-3 py-3">
      {onSelectedChange ? (
        <Checkbox
          className="mt-1 shrink-0"
          checked={selected}
          onCheckedChange={(value) => onSelectedChange(Boolean(value))}
          aria-label={selectLabel ?? "Select row"}
        />
      ) : null}

      <div className="min-w-0 flex-1 space-y-2">
        {href ? (
          <Link href={href} className="flex items-start gap-3">
            {header}
          </Link>
        ) : onClick ? (
          <button
            type="button"
            onClick={onClick}
            className="flex w-full items-start gap-3 text-left"
          >
            {header}
          </button>
        ) : (
          header
        )}

        {badges ? (
          <div className="flex flex-wrap items-center gap-1.5">{badges}</div>
        ) : null}

        {fields && fields.length > 0 ? (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
            {fields.map((field) => (
              <div key={field.label} className="min-w-0">
                <dt className="truncate text-[11px] uppercase tracking-wide text-muted-foreground">
                  {field.label}
                </dt>
                <dd className={cn("truncate text-sm tabular-nums")}>{field.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>

      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  );
}
