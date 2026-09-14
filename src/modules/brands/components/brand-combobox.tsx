"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Tags } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBrands } from "@/modules/brands/api";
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

interface BrandComboboxProps {
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export function BrandCombobox({
  value,
  onChange,
  placeholder = "Select a brand",
  disabled,
  className,
  id,
}: BrandComboboxProps) {
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useBrands();
  const brands = data?.rows ?? [];
  const selected = brands.find((brand) => brand.id === value);

  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled || isLoading}
          className={cn("w-full justify-between font-normal", className)}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Tags className="size-4 shrink-0 text-muted-foreground" />
            <span className={cn("truncate", !selected && "text-muted-foreground")}>
              {selected ? selected.name : placeholder}
            </span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <Command>
          <CommandInput placeholder="Search brands…" />
          <CommandList>
            <CommandEmpty>No brand found.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="__none__"
                onSelect={() => {
                  onChange(null);
                  setOpen(false);
                }}
              >
                <span className="min-w-0 flex-1 truncate text-muted-foreground">
                  No brand
                </span>
                <span className="w-10 shrink-0" aria-hidden />
                <Check
                  className={cn(
                    "size-4 shrink-0",
                    value === null ? "opacity-100" : "opacity-0",
                  )}
                />
              </CommandItem>
              {brands.map((brand) => (
                <CommandItem
                  key={brand.id}
                  value={brand.name}
                  onSelect={() => {
                    onChange(brand.id);
                    setOpen(false);
                  }}
                >
                  <span className="min-w-0 flex-1 truncate">{brand.name}</span>
                  <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                    {brand.productCount}
                  </span>
                  <Check
                    className={cn(
                      "size-4 shrink-0",
                      value === brand.id ? "opacity-100" : "opacity-0",
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
