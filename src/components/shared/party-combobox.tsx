"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Truck, UserRound } from "lucide-react";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface PartyOption {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
}

interface PartyComboboxProps {
  kind: "vendor" | "customer";
  value: string | null;
  onChange: (value: string | null) => void;
  allowClear?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export function PartyCombobox({
  kind,
  value,
  onChange,
  allowClear = true,
  placeholder,
  disabled,
  className,
  id,
}: PartyComboboxProps) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const debounced = useDebouncedValue(term, 250);

  const endpoint = kind === "vendor" ? "/api/vendors" : "/api/customers";
  const Icon = kind === "vendor" ? Truck : UserRound;

  const query = useQuery({
    queryKey: [`${kind}-search`, debounced],
    queryFn: () =>
      api.get<{ rows: PartyOption[] }>(endpoint, { mode: "search", q: debounced }),
    enabled: open,
    placeholderData: (previous) => previous,
  });

  const selectedQuery = useQuery({
    queryKey: [`${kind}-selected`, value],
    queryFn: () => api.get<{ rows: PartyOption[] }>(endpoint, { mode: "search" }),
    enabled: Boolean(value),
  });

  const rows = query.data?.rows ?? [];
  const selected =
    rows.find((row) => row.id === value) ??
    selectedQuery.data?.rows.find((row) => row.id === value);

  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn("w-full justify-between font-normal", className)}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Icon className="size-4 shrink-0 text-muted-foreground" />
            <span className={cn("truncate", !selected && "text-muted-foreground")}>
              {selected
                ? selected.company
                  ? `${selected.name} · ${selected.company}`
                  : selected.name
                : (placeholder ?? `Select a ${kind}`)}
            </span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(28rem,calc(100vw-2rem))] p-0">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={`Search ${kind}s…`}
            value={term}
            onValueChange={setTerm}
          />
          <CommandList>
            <CommandEmpty>
              {query.isFetching ? "Searching…" : `No ${kind} matched that search.`}
            </CommandEmpty>
            <CommandGroup>
              {allowClear ? (
                <CommandItem
                  value="__none__"
                  onSelect={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                >
                  <span className="text-muted-foreground">
                    {kind === "customer" ? "Walk-in customer" : `No ${kind}`}
                  </span>
                  {value === null ? <Check className="ml-auto size-4" /> : null}
                </CommandItem>
              ) : null}
              {rows.map((row) => (
                <CommandItem
                  key={row.id}
                  value={row.id}
                  onSelect={() => {
                    onChange(row.id);
                    setOpen(false);
                  }}
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate">{row.name}</span>
                    {row.company || row.phone ? (
                      <span className="truncate text-xs text-muted-foreground">
                        {[row.company, row.phone].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                  </div>
                  {value === row.id ? <Check className="ml-auto size-4" /> : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
