"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Loader2, Package, ScanLine } from "lucide-react";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { formatMoney, formatQuantity } from "@/lib/format";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSession } from "@/components/layout/session-context";
import type { ProductSearchResult } from "@/modules/products/types";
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
import { Badge } from "@/components/ui/badge";

interface ProductComboboxProps {
  value?: string | null;
  onSelect: (product: ProductSearchResult) => void;
  placeholder?: string;
  /** Clears the selection display after a pick — used by line-item entry. */
  resetOnSelect?: boolean;
  disabled?: boolean;
  className?: string;
  includeInactive?: boolean;
  autoFocus?: boolean;
  /** Shows and searches stock at this branch instead of the overall total. */
  branchId?: string;
}

export function ProductCombobox({
  value,
  onSelect,
  placeholder = "Search product, SKU or barcode…",
  resetOnSelect = false,
  disabled = false,
  className,
  includeInactive = false,
  autoFocus = false,
  branchId,
}: ProductComboboxProps) {
  const { currencySymbol } = useSession();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [picked, setPicked] = useState<ProductSearchResult | null>(null);
  const debounced = useDebouncedValue(term, 250);

  // Barcode scanners type fast and finish with Enter; this tracks that cadence.
  const lastKeyAt = useRef(0);
  const [scanning, setScanning] = useState(false);

  const results = useQuery({
    queryKey: ["product-search", debounced, includeInactive, branchId],
    queryFn: () =>
      api.get<{ rows: ProductSearchResult[] }>("/api/products/search", {
        q: debounced,
        pageSize: 20,
        includeInactive: includeInactive ? "true" : "false",
        ...(branchId ? { branchId } : {}),
      }),
    enabled: open,
    placeholderData: (previous) => previous,
  });

  const rows = results.data?.rows ?? [];

  // Display value is derived: the last pick if it still matches, else whatever
  // the current result set knows about the controlled id.
  const selected = value
    ? ((picked?.id === value ? picked : null) ??
      rows.find((row) => row.id === value) ??
      null)
    : resetOnSelect
      ? null
      : picked;

  const choose = (product: ProductSearchResult) => {
    onSelect(product);
    if (resetOnSelect) {
      setPicked(null);
      setTerm("");
    } else {
      setPicked(product);
    }
    setOpen(false);
  };

  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn("w-full justify-between font-normal", className)}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Package className="size-4 shrink-0 text-muted-foreground" />
            <span className={cn("truncate", !selected && "text-muted-foreground")}>
              {selected ? selected.name : placeholder}
            </span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[min(32rem,calc(100vw-2rem))] p-0"
        onOpenAutoFocus={(event) => {
          if (!autoFocus) return;
          event.preventDefault();
        }}
      >
        <Command shouldFilter={false}>
          <div className="relative">
            <CommandInput
              placeholder={placeholder}
              value={term}
              onValueChange={setTerm}
              onKeyDown={(event) => {
                const now = Date.now();
                const gap = now - lastKeyAt.current;
                lastKeyAt.current = now;

                if (event.key.length === 1 && gap < 35) setScanning(true);

                if (event.key === "Enter" && scanning) {
                  // Scanner finished: take an exact SKU/barcode hit immediately.
                  const exact = rows.find(
                    (row) =>
                      row.barcode === term.trim() ||
                      row.sku.toLowerCase() === term.trim().toLowerCase(),
                  );
                  setScanning(false);
                  if (exact) {
                    event.preventDefault();
                    choose(exact);
                  }
                }
              }}
            />
            {scanning ? (
              <ScanLine className="absolute right-9 top-1/2 size-4 -translate-y-1/2 text-primary" />
            ) : null}
            {results.isFetching ? (
              <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            ) : null}
          </div>

          <CommandList className="max-h-[320px]">
            <CommandEmpty>
              {results.isFetching
                ? "Searching…"
                : term
                  ? "No product matched that search."
                  : "Start typing to search products."}
            </CommandEmpty>

            {rows.length > 0 ? (
              <CommandGroup>
                {rows.map((product) => {
                  const stock = Number(product.stock);
                  return (
                    <CommandItem
                      key={product.id}
                      value={product.id}
                      onSelect={() => choose(product)}
                      className="items-start gap-3 py-2"
                    >
                      <Package className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate font-medium">{product.name}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          SKU: {product.sku}
                          {product.barcode ? ` · ${product.barcode}` : ""}
                          {product.brand ? ` · ${product.brand}` : ""}
                        </span>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-sm tabular-nums">
                          {formatMoney(product.sellingPrice, currencySymbol)}
                        </span>
                        <Badge
                          variant={
                            stock <= 0
                              ? "destructive"
                              : stock < 5
                                ? "warning"
                                : "secondary"
                          }
                          className="text-[10px]"
                        >
                          {formatQuantity(product.stock)} in stock
                        </Badge>
                      </div>
                      {value === product.id ? (
                        <Check className="ml-1 size-4 shrink-0" />
                      ) : null}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
