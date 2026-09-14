"use client";

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, FolderTree } from "lucide-react";
import { cn } from "@/lib/utils";
import { flattenCategories, useCategoryTree } from "@/modules/categories/api";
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

interface CategoryComboboxProps {
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  allowClear?: boolean;
  /** Hides a subtree — used so a category cannot be moved inside itself. */
  excludeSubtreeOf?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export function CategoryCombobox({
  value,
  onChange,
  placeholder = "Select a category",
  allowClear = true,
  excludeSubtreeOf,
  disabled,
  className,
  id,
}: CategoryComboboxProps) {
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useCategoryTree();

  const options = useMemo(() => {
    const flat = flattenCategories(data?.tree ?? []);
    if (!excludeSubtreeOf) return flat;
    const root = flat.find((entry) => entry.id === excludeSubtreeOf);
    if (!root) return flat;
    return flat.filter((entry) => !entry.path.startsWith(root.path));
  }, [data, excludeSubtreeOf]);

  const selected = options.find((option) => option.id === value);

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
            <FolderTree className="size-4 shrink-0 text-muted-foreground" />
            <span className={cn("truncate", !selected && "text-muted-foreground")}>
              {selected ? selected.trail : placeholder}
            </span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(28rem,calc(100vw-2rem))] p-0">
        <Command>
          <CommandInput placeholder="Search categories…" />
          <CommandList>
            <CommandEmpty>No category found.</CommandEmpty>
            <CommandGroup>
              {allowClear ? (
                <CommandItem
                  value="__none__"
                  onSelect={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                >
                  <span className="text-muted-foreground">No category</span>
                  {value === null ? <Check className="ml-auto size-4" /> : null}
                </CommandItem>
              ) : null}
              {options.map((option) => (
                <CommandItem
                  key={option.id}
                  value={`${option.trail} ${option.slug}`}
                  onSelect={() => {
                    onChange(option.id);
                    setOpen(false);
                  }}
                >
                  <span className="truncate">{option.label}</span>
                  {!option.isActive ? (
                    <span className="ml-2 text-xs text-muted-foreground">inactive</span>
                  ) : null}
                  {value === option.id ? <Check className="ml-auto size-4" /> : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
