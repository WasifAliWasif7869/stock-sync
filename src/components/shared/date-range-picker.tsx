"use client";

import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { CalendarIcon } from "lucide-react";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";

export type RangePreset =
  "today" | "week" | "month" | "last_month" | "quarter" | "year" | "custom";

export interface ResolvedRange {
  preset: RangePreset;
  from: Date;
  to: Date;
}

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());
const endOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

export function resolvePreset(
  preset: RangePreset,
  now = new Date(),
): { from: Date; to: Date } {
  switch (preset) {
    case "today":
      return { from: startOfDay(now), to: endOfDay(now) };
    case "week": {
      const day = (now.getDay() + 6) % 7; // Monday-first
      const monday = new Date(now);
      monday.setDate(now.getDate() - day);
      return { from: startOfDay(monday), to: endOfDay(now) };
    }
    case "last_month": {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      return { from: startOfDay(first), to: endOfDay(last) };
    }
    case "quarter": {
      const quarter = Math.floor(now.getMonth() / 3);
      return {
        from: startOfDay(new Date(now.getFullYear(), quarter * 3, 1)),
        to: endOfDay(now),
      };
    }
    case "year":
      return { from: startOfDay(new Date(now.getFullYear(), 0, 1)), to: endOfDay(now) };
    case "month":
    default:
      return {
        from: startOfDay(new Date(now.getFullYear(), now.getMonth(), 1)),
        to: endOfDay(now),
      };
  }
}

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "quarter", label: "This quarter" },
  { value: "year", label: "This year" },
];

interface DateRangePickerProps {
  value: ResolvedRange;
  onChange: (value: ResolvedRange) => void;
  align?: "start" | "end";
  className?: string;
}

export function DateRangePicker({
  value,
  onChange,
  align = "end",
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>({
    from: value.from,
    to: value.to,
  });

  const label = useMemo(() => {
    const preset = PRESETS.find((entry) => entry.value === value.preset);
    if (preset) return preset.label;
    return `${formatDate(value.from)} – ${formatDate(value.to)}`;
  }, [value]);

  const applyPreset = (preset: RangePreset) => {
    const resolved = resolvePreset(preset);
    setDraft({ from: resolved.from, to: resolved.to });
    onChange({ preset, ...resolved });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className={className}>
          <CalendarIcon className="size-3.5" />
          <span className="truncate">{label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align={align}
        className="flex w-[min(20rem,calc(100vw-2rem))] flex-col p-0 sm:w-auto sm:flex-row"
      >
        <div className="flex shrink-0 flex-row gap-1 overflow-x-auto p-2 sm:flex-col sm:overflow-visible">
          {PRESETS.map((preset) => (
            <Button
              key={preset.value}
              variant={value.preset === preset.value ? "secondary" : "ghost"}
              size="sm"
              className="justify-start whitespace-nowrap"
              onClick={() => applyPreset(preset.value)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
        <Separator orientation="vertical" className="hidden sm:block" />
        <div className="flex min-w-0 flex-col">
          <Calendar
            className="w-full sm:w-fit"
            mode="range"
            defaultMonth={value.from}
            selected={draft}
            onSelect={setDraft}
            numberOfMonths={1}
            disabled={{ after: new Date() }}
            autoFocus
          />
          <div className="flex items-center justify-between gap-2 border-t p-2">
            <span className="min-w-0 truncate px-1 text-xs text-muted-foreground">
              {draft?.from ? formatDate(draft.from) : "Start"} –{" "}
              {draft?.to ? formatDate(draft.to) : "End"}
            </span>
            <Button
              size="sm"
              className="shrink-0"
              disabled={!draft?.from || !draft?.to}
              onClick={() => {
                if (!draft?.from || !draft?.to) return;
                onChange({
                  preset: "custom",
                  from: startOfDay(draft.from),
                  to: endOfDay(draft.to),
                });
                setOpen(false);
              }}
            >
              Apply
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
