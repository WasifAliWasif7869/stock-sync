"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useBranchFilter } from "@/components/layout/branch-context";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import {
  Boxes,
  PiggyBank,
  Search,
  SlidersHorizontal,
  Store,
  Warehouse,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatCompactMoney, formatMoney, formatQuantity } from "@/lib/format";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSession } from "@/components/layout/session-context";
import type { InventoryRow } from "@/modules/inventory/service";
import { StockAdjustDialog } from "@/modules/inventory/components/stock-adjust-dialog";
import { StockBadge } from "@/modules/products/components/stock-badge";
import { CategoryCombobox } from "@/modules/categories/components/category-combobox";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { MobileCard } from "@/components/shared/mobile-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface InventoryResponse {
  rows: InventoryRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  summary: {
    totalUnits: string;
    costValue: string;
    sellingValue: string;
    potentialProfit: string;
  };
  valuationHidden?: boolean;
}

const DEFAULTS = {
  q: "",
  categoryId: "",
  stock: "all",
  sort: "stockValue",
  direction: "desc",
  page: 1,
  pageSize: 25,
};

export function InventoryView() {
  const searchParams = useSearchParams();
  const { can, currencySymbol } = useSession();
  const { state, setState } = useUrlState(DEFAULTS);

  const [term, setTerm] = useState(state.q);
  const debounced = useDebouncedValue(term, 350);
  const [adjusting, setAdjusting] = useState(searchParams.get("adjust") === "1");

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const branchId = useBranchFilter();

  const query = useQuery({
    queryKey: ["inventory", state, branchId],
    queryFn: () =>
      api.get<InventoryResponse>("/api/inventory", {
        q: state.q || undefined,
        branchId,
        categoryId: state.categoryId || undefined,
        stock: state.stock,
        sort: state.sort,
        direction: state.direction,
        page: state.page,
        pageSize: state.pageSize,
      }),
    placeholderData: (previous) => previous,
  });

  const showValue = can("inventory.valuation") && !query.data?.valuationHidden;

  const columns = useMemo<ColumnDef<InventoryRow, unknown>[]>(() => {
    const base: ColumnDef<InventoryRow, unknown>[] = [
      {
        id: "name",
        accessorKey: "name",
        header: "Product",
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col">
            <Link
              href={`/dashboard/products/${row.original.id}`}
              className="truncate font-medium hover:underline"
            >
              {row.original.name}
            </Link>
            <span className="truncate text-xs text-muted-foreground">
              {row.original.category ?? "Uncategorised"}
            </span>
          </div>
        ),
      },
      {
        id: "sku",
        accessorKey: "sku",
        header: "SKU",
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.sku}</span>,
      },
      {
        id: "stock",
        accessorKey: "stock",
        header: "Stock",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatQuantity(row.original.stock)}{" "}
            <span className="text-xs text-muted-foreground">
              {row.original.unit.toLowerCase()}
            </span>
          </span>
        ),
      },
      {
        id: "stockStatus",
        enableSorting: false,
        header: "Status",
        cell: ({ row }) => <StockBadge status={row.original.stockStatus} />,
      },
    ];

    if (showValue) {
      base.push(
        {
          id: "purchaseCost",
          enableSorting: false,
          header: "Unit cost",
          meta: { align: "right" },
          cell: ({ row }) => (
            <span className="tabular-nums text-muted-foreground">
              {formatMoney(row.original.purchaseCost, currencySymbol)}
            </span>
          ),
        },
        {
          id: "stockValue",
          accessorKey: "stockValue",
          header: "Stock value",
          meta: { align: "right" },
          cell: ({ row }) => (
            <span className="font-medium tabular-nums">
              {formatMoney(row.original.stockValue, currencySymbol)}
            </span>
          ),
        },
        {
          id: "sellingValue",
          accessorKey: "sellingValue",
          header: "Selling value",
          meta: { align: "right" },
          cell: ({ row }) => (
            <span className="tabular-nums">
              {formatMoney(row.original.sellingValue, currencySymbol)}
            </span>
          ),
        },
        {
          id: "potentialProfit",
          accessorKey: "potentialProfit",
          header: "Potential profit",
          meta: { align: "right" },
          cell: ({ row }) => (
            <span className="tabular-nums text-emerald-500">
              {formatMoney(row.original.potentialProfit, currencySymbol)}
            </span>
          ),
        },
      );
    }

    return base;
  }, [showValue, currencySymbol]);

  const sorting: SortingState = [{ id: state.sort, desc: state.direction === "desc" }];
  const summary = query.data?.summary;

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <PageHeader
        title="Inventory"
        description="Quantities on hand with what they cost you and what they could earn."
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/inventory/movements">View movements</Link>
            </Button>
            {can("inventory.adjust") ? (
              <Button size="sm" onClick={() => setAdjusting(true)}>
                <SlidersHorizontal className="size-4" />
                Adjust stock
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Units in stock"
          value={formatQuantity(summary?.totalUnits ?? 0)}
          icon={Warehouse}
          loading={query.isLoading}
        />
        <StatCard
          label="Inventory cost value"
          value={
            showValue ? formatCompactMoney(summary?.costValue ?? 0, currencySymbol) : "—"
          }
          icon={Boxes}
          loading={query.isLoading}
        />
        <StatCard
          label="Potential selling value"
          value={
            showValue
              ? formatCompactMoney(summary?.sellingValue ?? 0, currencySymbol)
              : "—"
          }
          icon={Store}
          loading={query.isLoading}
        />
        <StatCard
          label="Potential profit"
          value={
            showValue
              ? formatCompactMoney(summary?.potentialProfit ?? 0, currencySymbol)
              : "—"
          }
          icon={PiggyBank}
          loading={query.isLoading}
        />
      </div>

      <DataTable
        fillHeight
        columns={columns}
        data={query.data?.rows ?? []}
        getRowId={(row) => row.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        sorting={sorting}
        onSortingChange={(updater) => {
          const next = typeof updater === "function" ? updater(sorting) : updater;
          const first = next[0];
          setState({
            sort: first?.id ?? DEFAULTS.sort,
            direction: first?.desc === false ? "asc" : "desc",
          });
        }}
        page={state.page}
        pageSize={state.pageSize}
        pageCount={query.data?.pageCount ?? 1}
        total={query.data?.total ?? 0}
        onPageChange={(page) => setState({ page }, { resetPage: false })}
        onPageSizeChange={(pageSize) => setState({ pageSize })}
        renderMobileRow={(row) => (
          <MobileCard
            href={`/dashboard/products/${row.id}`}
            title={row.name}
            subtitle={`${row.sku}${row.category ? ` · ${row.category}` : ""}`}
            amount={`${formatQuantity(row.stock)} ${row.unit.toLowerCase()}`}
            amountCaption={`min ${formatQuantity(row.minStock)}`}
            badges={<StockBadge status={row.stockStatus} />}
            fields={
              showValue
                ? [
                    {
                      label: "Stock value",
                      value: formatMoney(row.stockValue, currencySymbol),
                    },
                    {
                      label: "Potential profit",
                      value: (
                        <span className="text-emerald-500">
                          {formatMoney(row.potentialProfit, currencySymbol)}
                        </span>
                      ),
                    },
                  ]
                : undefined
            }
          />
        )}
        emptyState={
          <EmptyState
            icon={Warehouse}
            title="Nothing in stock here"
            description="Adjust the filters, or record a purchase to bring stock in."
          />
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:min-w-[200px] sm:flex-1">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-9 pl-8 sm:h-8"
                placeholder="Search product or SKU…"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
              />
            </div>

            <div className="min-w-[calc(50%-0.25rem)] flex-1 sm:w-[220px] sm:min-w-0 sm:flex-none">
              <CategoryCombobox
                value={state.categoryId || null}
                onChange={(value) => setState({ categoryId: value ?? "" })}
                placeholder="All categories"
                className="h-9 sm:h-8"
              />
            </div>

            <Select
              value={state.stock}
              onValueChange={(value) => setState({ stock: value })}
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[140px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any stock level</SelectItem>
                <SelectItem value="in_stock">In stock</SelectItem>
                <SelectItem value="low_stock">Low stock</SelectItem>
                <SelectItem value="out_of_stock">Out of stock</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
      />

      <StockAdjustDialog open={adjusting} onOpenChange={setAdjusting} />
    </div>
  );
}
