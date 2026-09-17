"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useBranchFilter } from "@/components/layout/branch-context";
import type { ColumnDef } from "@tanstack/react-table";
import type { StockMovementType } from "@prisma/client";
import { ArrowLeftRight, Search } from "lucide-react";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { formatDateTime, formatMoney, formatQuantity, toNumber } from "@/lib/format";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSession } from "@/components/layout/session-context";
import {
  MOVEMENT_TYPE_LABELS,
  MovementTypeBadge,
} from "@/modules/inventory/components/movement-type-badge";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { MobileCard } from "@/components/shared/mobile-card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface MovementRow {
  id: string;
  quantity: string;
  balanceAfter: string;
  unitCost: string | null;
  type: StockMovementType;
  referenceType: string | null;
  referenceId: string | null;
  reason: string | null;
  createdAt: string;
  product: { id: string; name: string; sku: string; unit: string };
  user: { id: string; name: string } | null;
}

interface MovementsResponse {
  rows: MovementRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

const DEFAULTS = {
  q: "",
  type: "all",
  productId: "",
  page: 1,
  pageSize: 25,
};

const REFERENCE_LINKS: Record<string, string> = {
  PURCHASE: "/dashboard/purchases",
  SALE: "/dashboard/sales",
};

export function MovementsView() {
  const { can, currencySymbol } = useSession();
  const { state, setState } = useUrlState(DEFAULTS);
  const [term, setTerm] = useState(state.q);
  const debounced = useDebouncedValue(term, 350);

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const branchId = useBranchFilter();

  const query = useQuery({
    queryKey: ["movements", state, branchId],
    queryFn: () =>
      api.get<MovementsResponse>("/api/inventory/movements", {
        q: state.q || undefined,
        branchId,
        type: state.type,
        productId: state.productId || undefined,
        page: state.page,
        pageSize: state.pageSize,
      }),
    placeholderData: (previous) => previous,
  });

  const columns = useMemo<ColumnDef<MovementRow, unknown>[]>(
    () => [
      {
        id: "createdAt",
        enableSorting: false,
        header: "When",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {formatDateTime(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "product",
        enableSorting: false,
        header: "Product",
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col">
            <Link
              href={`/dashboard/products/${row.original.product.id}`}
              className="truncate font-medium hover:underline"
            >
              {row.original.product.name}
            </Link>
            <span className="font-mono text-[11px] text-muted-foreground">
              {row.original.product.sku}
            </span>
          </div>
        ),
      },
      {
        id: "type",
        enableSorting: false,
        header: "Type",
        cell: ({ row }) => <MovementTypeBadge type={row.original.type} />,
      },
      {
        id: "quantity",
        enableSorting: false,
        header: "Change",
        meta: { align: "right" },
        cell: ({ row }) => {
          const amount = toNumber(row.original.quantity);
          return (
            <span
              className={cn(
                "font-medium tabular-nums",
                amount >= 0 ? "text-emerald-500" : "text-red-500",
              )}
            >
              {amount >= 0 ? "+" : ""}
              {formatQuantity(row.original.quantity)}
            </span>
          );
        },
      },
      {
        id: "balanceAfter",
        enableSorting: false,
        header: "Balance",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatQuantity(row.original.balanceAfter)}
          </span>
        ),
      },
      ...(can("product.cost")
        ? [
            {
              id: "unitCost",
              enableSorting: false,
              header: "Unit cost",
              meta: { align: "right" },
              cell: ({ row }) => (
                <span className="tabular-nums text-muted-foreground">
                  {row.original.unitCost
                    ? formatMoney(row.original.unitCost, currencySymbol)
                    : "—"}
                </span>
              ),
            } satisfies ColumnDef<MovementRow, unknown>,
          ]
        : []),
      {
        id: "reason",
        enableSorting: false,
        header: "Reference",
        cell: ({ row }) => {
          const base = row.original.referenceType
            ? REFERENCE_LINKS[row.original.referenceType]
            : undefined;
          return (
            <div className="flex min-w-0 flex-col">
              {base && row.original.referenceId ? (
                <Link
                  href={`${base}/${row.original.referenceId}`}
                  className="truncate text-sm hover:underline"
                >
                  {row.original.reason ?? row.original.referenceType}
                </Link>
              ) : (
                <span className="truncate text-sm">{row.original.reason ?? "—"}</span>
              )}
              {row.original.user ? (
                <span className="truncate text-xs text-muted-foreground">
                  {row.original.user.name}
                </span>
              ) : null}
            </div>
          );
        },
      },
    ],
    [can, currencySymbol],
  );

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <PageHeader
        title="Stock movements"
        description="An immutable trail of every quantity change, with who made it and why."
      />

      <DataTable
        fillHeight
        columns={columns}
        data={query.data?.rows ?? []}
        getRowId={(row) => row.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        page={state.page}
        pageSize={state.pageSize}
        pageCount={query.data?.pageCount ?? 1}
        total={query.data?.total ?? 0}
        onPageChange={(page) => setState({ page }, { resetPage: false })}
        onPageSizeChange={(pageSize) => setState({ pageSize })}
        renderMobileRow={(movement) => {
          const amount = toNumber(movement.quantity);
          return (
            <MobileCard
              href={`/dashboard/products/${movement.product.id}`}
              title={movement.product.name}
              subtitle={`${movement.product.sku} · ${formatDateTime(movement.createdAt)}`}
              amount={
                <span className={amount >= 0 ? "text-emerald-500" : "text-red-500"}>
                  {amount >= 0 ? "+" : ""}
                  {formatQuantity(movement.quantity)}
                </span>
              }
              amountCaption={`balance ${formatQuantity(movement.balanceAfter)}`}
              badges={
                <>
                  <MovementTypeBadge type={movement.type} />
                  {movement.reason ? (
                    <span className="truncate text-xs text-muted-foreground">
                      {movement.reason}
                    </span>
                  ) : null}
                </>
              }
            />
          );
        }}
        emptyState={
          <EmptyState
            icon={ArrowLeftRight}
            title="No stock movements"
            description="Movements appear as soon as you record a purchase, sale or adjustment."
          />
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:min-w-[200px] sm:flex-1">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-9 pl-8 sm:h-8"
                placeholder="Search product, SKU or reason…"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
              />
            </div>
            <Select
              value={state.type}
              onValueChange={(value) => setState({ type: value })}
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[170px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All movement types</SelectItem>
                {Object.entries(MOVEMENT_TYPE_LABELS).map(([type, label]) => (
                  <SelectItem key={type} value={type}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />
    </div>
  );
}
