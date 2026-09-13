"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Filter, PackageSearch, Search, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/format";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useIsMobile } from "@/hooks/use-mobile";
import type { PublicProduct } from "@/modules/products/types";
import type { PublicCategoryNode } from "@/modules/public/service";
import { PublicProductCard } from "@/modules/public/components/product-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";

interface CatalogResponse {
  rows: PublicProduct[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

interface PublicBrand {
  id: string;
  name: string;
  slug: string;
  productCount: number;
}

const DEFAULTS = {
  q: "",
  category: "",
  brand: "",
  availability: "all",
  minPrice: "",
  maxPrice: "",
  sort: "newest",
  page: 1,
  pageSize: 24,
};

interface PublicCatalogProps {
  categories: PublicCategoryNode[];
  brands: PublicBrand[];
  bounds: { min: string; max: string } | null;
  currencySymbol: string;
  showPrices: boolean;
}

export function PublicCatalog({
  categories,
  brands,
  bounds,
  currencySymbol,
  showPrices,
}: PublicCatalogProps) {
  const isMobile = useIsMobile();
  const { state, setState, reset } = useUrlState(DEFAULTS);

  const [term, setTerm] = useState(state.q);
  const debounced = useDebouncedValue(term, 350);
  const [minPrice, setMinPrice] = useState(state.minPrice);
  const [maxPrice, setMaxPrice] = useState(state.maxPrice);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const query = useQuery({
    queryKey: ["public-products", state, showPrices],
    queryFn: () =>
      api.get<CatalogResponse>("/api/public/products", {
        q: state.q || undefined,
        category: state.category || undefined,
        brand: state.brand || undefined,
        availability: state.availability,
        minPrice: state.minPrice || undefined,
        maxPrice: state.maxPrice || undefined,
        sort: state.sort,
        page: state.page,
        pageSize: state.pageSize,
      }),
    placeholderData: (previous) => previous,
  });

  const hasFilters =
    Boolean(state.q) ||
    Boolean(state.category) ||
    Boolean(state.brand) ||
    state.availability !== "all" ||
    (showPrices && (Boolean(state.minPrice) || Boolean(state.maxPrice)));

  // A stale price sort in the URL would leave the trigger blank once the price
  // options are gone, so fall back to the default the server will actually use.
  const sort = showPrices || !state.sort.startsWith("price_") ? state.sort : "newest";

  const filters = (
    <div className="space-y-5">
      <section className="space-y-2">
        <p className="text-sm font-medium">Categories</p>
        <div className="space-y-0.5">
          <button
            type="button"
            className={cn(
              "block w-full rounded px-2 py-1 text-left text-sm hover:bg-muted",
              !state.category && "bg-muted font-medium",
            )}
            onClick={() => setState({ category: "" })}
          >
            All categories
          </button>
          <CategoryFilterTree
            categories={categories}
            selected={state.category}
            onSelect={(slug) => {
              setState({ category: slug });
              setFiltersOpen(false);
            }}
          />
        </div>
      </section>

      <Separator />

      <section className="space-y-2">
        <p className="text-sm font-medium">Brand</p>
        <Select
          value={state.brand || "all"}
          onValueChange={(value) => setState({ brand: value === "all" ? "" : value })}
        >
          <SelectTrigger size="sm">
            <SelectValue placeholder="All brands" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All brands</SelectItem>
            {brands.map((brand) => (
              <SelectItem key={brand.id} value={brand.slug}>
                {brand.name} ({brand.productCount})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </section>

      <Separator />

      <section className="space-y-2">
        <p className="text-sm font-medium">Availability</p>
        <RadioGroup
          value={state.availability}
          onValueChange={(value) => setState({ availability: value })}
          className="gap-1.5"
        >
          <div className="flex items-center gap-2">
            <RadioGroupItem value="all" id="availability-all" />
            <Label htmlFor="availability-all" className="font-normal">
              Everything
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="in_stock" id="availability-in-stock" />
            <Label htmlFor="availability-in-stock" className="font-normal">
              In stock only
            </Label>
          </div>
        </RadioGroup>
      </section>

      {showPrices && bounds ? (
        <>
          <Separator />

          <section className="space-y-2">
            <p className="text-sm font-medium">Price</p>
            <p className="text-xs text-muted-foreground">
              Catalog range: {currencySymbol} {formatNumber(bounds.min)} –{" "}
              {currencySymbol} {formatNumber(bounds.max)}
            </p>
            <div className="flex items-center gap-2">
              <Input
                className="h-8"
                type="number"
                inputMode="decimal"
                placeholder="Min"
                value={minPrice}
                onChange={(event) => setMinPrice(event.target.value)}
                aria-label="Minimum price"
              />
              <span className="text-muted-foreground">–</span>
              <Input
                className="h-8"
                type="number"
                inputMode="decimal"
                placeholder="Max"
                value={maxPrice}
                onChange={(event) => setMaxPrice(event.target.value)}
                aria-label="Maximum price"
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              className="w-full"
              onClick={() => {
                setState({ minPrice, maxPrice });
                setFiltersOpen(false);
              }}
            >
              Apply price
            </Button>
          </section>
        </>
      ) : null}

      {hasFilters ? (
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={() => {
            setTerm("");
            setMinPrice("");
            setMaxPrice("");
            reset();
            setFiltersOpen(false);
          }}
        >
          <X className="size-3.5" />
          Clear all filters
        </Button>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
      <aside className="hidden w-56 shrink-0 lg:block">
        <div className="sticky top-20">
          <ScrollArea className="h-[calc(100svh-6rem)] pr-3">{filters}</ScrollArea>
        </div>
      </aside>

      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-9 pl-8"
              placeholder="Search the catalog…"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              aria-label="Search the catalog"
            />
          </div>

          {isMobile ? (
            <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="h-9">
                  <Filter className="size-4" />
                  Filters
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="h-[85svh] p-0">
                <SheetHeader className="border-b">
                  <SheetTitle>Filters</SheetTitle>
                </SheetHeader>
                <ScrollArea className="h-[calc(85svh-4rem)]">
                  <div className="p-4">{filters}</div>
                </ScrollArea>
              </SheetContent>
            </Sheet>
          ) : null}

          <Select value={sort} onValueChange={(value) => setState({ sort: value })}>
            <SelectTrigger size="sm" className="h-9 w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              {showPrices ? (
                <>
                  <SelectItem value="price_asc">Price: low to high</SelectItem>
                  <SelectItem value="price_desc">Price: high to low</SelectItem>
                </>
              ) : null}
              <SelectItem value="name">Name A–Z</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {query.error ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : query.isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="aspect-[3/4] w-full" />
            ))}
          </div>
        ) : query.data?.rows.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="No products found"
            description="Try a different search term or clear the filters."
            className="rounded-lg border"
            action={
              hasFilters ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTerm("");
                    setMinPrice("");
                    setMaxPrice("");
                    reset();
                  }}
                >
                  Clear filters
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {query.data?.rows.map((product) => (
                <PublicProductCard
                  key={product.id}
                  product={product}
                  currencySymbol={currencySymbol}
                />
              ))}
            </div>

            <DataTablePagination
              page={state.page}
              pageSize={state.pageSize}
              pageCount={query.data?.pageCount ?? 1}
              total={query.data?.total ?? 0}
              onPageChange={(page) => setState({ page }, { resetPage: false })}
            />
          </>
        )}
      </div>
    </div>
  );
}

function CategoryFilterTree({
  categories,
  selected,
  onSelect,
  depth = 0,
}: {
  categories: PublicCategoryNode[];
  selected: string;
  onSelect: (slug: string) => void;
  depth?: number;
}) {
  return (
    <>
      {categories.map((category) => (
        <div key={category.id}>
          <button
            type="button"
            className={cn(
              "flex w-full items-center justify-between rounded px-2 py-1 text-left text-sm hover:bg-muted",
              selected === category.slug && "bg-muted font-medium",
            )}
            style={{ paddingLeft: `${8 + depth * 12}px` }}
            onClick={() => onSelect(category.slug)}
          >
            <span className="truncate">{category.name}</span>
            <span className="text-xs text-muted-foreground">{category.productCount}</span>
          </button>
          {category.children.length > 0 ? (
            <CategoryFilterTree
              categories={category.children}
              selected={selected}
              onSelect={onSelect}
              depth={depth + 1}
            />
          ) : null}
        </div>
      ))}
    </>
  );
}
