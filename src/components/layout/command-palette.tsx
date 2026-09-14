"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Package, Search } from "lucide-react";
import { api } from "@/lib/api-client";
import { formatMoney, formatQuantity } from "@/lib/format";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  NAV_SECTIONS,
  QUICK_ACTIONS,
  canSeeNavItem,
} from "@/components/layout/nav-config";
import { useBranding, useSession } from "@/components/layout/session-context";
import type { ProductSearchResult } from "@/modules/products/types";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";

export function CommandPalette() {
  const { name: brandName } = useBranding();
  const router = useRouter();
  const { can, currencySymbol } = useSession();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const debounced = useDebouncedValue(term, 250);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const canSearchProducts = can("product.view");

  const products = useQuery({
    queryKey: ["command-products", debounced],
    queryFn: () =>
      api.get<{ rows: ProductSearchResult[] }>("/api/products/search", {
        q: debounced,
        pageSize: 6,
      }),
    enabled: open && canSearchProducts && debounced.trim().length >= 2,
  });

  const navItems = useMemo(
    () =>
      NAV_SECTIONS.flatMap((section) =>
        section.items
          .filter((item) => canSeeNavItem(item, can))
          .map((item) => ({ ...item, section: section.title })),
      ),
    [can],
  );

  const actions = QUICK_ACTIONS.filter((item) => canSeeNavItem(item, can));

  const go = (href: string) => {
    setOpen(false);
    setTerm("");
    router.push(href);
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-8 gap-2 px-2 text-muted-foreground md:w-56 md:justify-start md:px-3"
        onClick={() => setOpen(true)}
      >
        <Search className="size-4" />
        <span className="hidden md:inline">Search…</span>
        <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-mono text-[10px] md:inline">
          ⌘K
        </kbd>
      </Button>

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={`Search ${brandName}`}
        description="Jump to a page or find a product by name, SKU or barcode."
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search pages, products, SKU or barcode…"
            value={term}
            onValueChange={setTerm}
          />
          <CommandList>
            <CommandEmpty>
              {products.isFetching ? "Searching…" : "Nothing matched that search."}
            </CommandEmpty>

            {canSearchProducts && (products.data?.rows.length ?? 0) > 0 ? (
              <>
                <CommandGroup heading="Products">
                  {products.data?.rows.map((product) => (
                    <CommandItem
                      key={product.id}
                      value={product.id}
                      onSelect={() => go(`/dashboard/products/${product.id}`)}
                    >
                      <Package className="size-4" />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate">{product.name}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {product.sku} · {formatQuantity(product.stock)} in stock
                        </span>
                      </div>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {formatMoney(product.sellingPrice, currencySymbol)}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
                <CommandSeparator />
              </>
            ) : null}

            <CommandGroup heading="Go to">
              {navItems
                .filter((item) =>
                  term.trim()
                    ? item.title.toLowerCase().includes(term.trim().toLowerCase())
                    : true,
                )
                .map((item) => (
                  <CommandItem
                    key={item.href}
                    value={item.href}
                    onSelect={() => go(item.href)}
                  >
                    <item.icon className="size-4" />
                    <span>{item.title}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {item.section}
                    </span>
                  </CommandItem>
                ))}
            </CommandGroup>

            {actions.length > 0 ? (
              <>
                <CommandSeparator />
                <CommandGroup heading="Create">
                  {actions.map((action) => (
                    <CommandItem
                      key={action.href}
                      value={`create-${action.href}`}
                      onSelect={() => go(action.href)}
                    >
                      <action.icon className="size-4" />
                      <span>{action.title}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            ) : null}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
