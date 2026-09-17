"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { Plus, Search, Store } from "lucide-react";
import { api } from "@/lib/api-client";
import { formatCompactMoney, formatDate, formatMoney } from "@/lib/format";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSession } from "@/components/layout/session-context";
import { PartyCombobox } from "@/components/shared/party-combobox";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { MobileCard } from "@/components/shared/mobile-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SaleRow {
  id: string;
  number: string;
  date: string;
  status: "DRAFT" | "COMPLETED" | "CANCELLED";
  total: string;
  paidAmount: string;
  dueAmount: string;
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
  grossProfit: string | null;
  customer: { id: string; name: string; company: string | null } | null;
  invoice: { id: string; number: string } | null;
  itemCount: number;
}

interface SalesResponse {
  rows: SaleRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  summary: {
    total: string;
    paid: string;
    due: string;
    cogs: string | null;
    grossProfit: string | null;
  };
  canSeeProfit: boolean;
}

const DEFAULTS = {
  q: "",
  customerId: "",
  status: "all",
  paymentStatus: "all",
  sort: "date",
  direction: "desc",
  page: 1,
  pageSize: 25,
};

const PAYMENT_VARIANT = {
  PAID: "success",
  PARTIAL: "warning",
  UNPAID: "destructive",
} as const;

const STATUS_VARIANT = {
  COMPLETED: "success",
  DRAFT: "outline",
  CANCELLED: "secondary",
} as const;

export function SalesView() {
  const { can, currencySymbol } = useSession();
  const { state, setState } = useUrlState(DEFAULTS);
  const [term, setTerm] = useState(state.q);
  const debounced = useDebouncedValue(term, 350);

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const query = useQuery({
    queryKey: ["sales", state],
    queryFn: () =>
      api.get<SalesResponse>("/api/sales", {
        q: state.q || undefined,
        customerId: state.customerId || undefined,
        status: state.status,
        paymentStatus: state.paymentStatus,
        sort: state.sort,
        direction: state.direction,
        page: state.page,
        pageSize: state.pageSize,
      }),
    placeholderData: (previous) => previous,
  });

  const canSeeProfit = query.data?.canSeeProfit ?? false;

  const columns = useMemo<ColumnDef<SaleRow, unknown>[]>(() => {
    const base: ColumnDef<SaleRow, unknown>[] = [
      {
        id: "number",
        accessorKey: "number",
        header: "Number",
        cell: ({ row }) => (
          <Link
            href={`/dashboard/sales/${row.original.id}`}
            className="font-mono text-xs font-medium hover:underline"
          >
            {row.original.number}
          </Link>
        ),
      },
      {
        id: "date",
        accessorKey: "date",
        header: "Date",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {formatDate(row.original.date)}
          </span>
        ),
      },
      {
        id: "customer",
        enableSorting: false,
        header: "Customer",
        cell: ({ row }) =>
          row.original.customer ? (
            <div className="flex min-w-0 flex-col">
              <Link
                href={`/dashboard/customers/${row.original.customer.id}`}
                className="truncate font-medium hover:underline"
              >
                {row.original.customer.name}
              </Link>
              {row.original.customer.company ? (
                <span className="truncate text-xs text-muted-foreground">
                  {row.original.customer.company}
                </span>
              ) : null}
            </div>
          ) : (
            <span className="text-muted-foreground">Walk-in</span>
          ),
      },
      {
        id: "items",
        enableSorting: false,
        header: "Items",
        meta: { align: "right" },
        cell: ({ row }) => <span className="tabular-nums">{row.original.itemCount}</span>,
      },
      {
        id: "total",
        accessorKey: "total",
        header: "Total",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {formatMoney(row.original.total, currencySymbol)}
          </span>
        ),
      },
    ];

    if (canSeeProfit) {
      base.push({
        id: "grossProfit",
        accessorKey: "grossProfit",
        header: "Gross profit",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="tabular-nums text-emerald-500">
            {formatMoney(row.original.grossProfit ?? 0, currencySymbol)}
          </span>
        ),
      });
    }

    base.push(
      {
        id: "dueAmount",
        accessorKey: "dueAmount",
        header: "Due",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span
            className={
              Number(row.original.dueAmount) > 0
                ? "tabular-nums text-amber-500"
                : "tabular-nums text-muted-foreground"
            }
          >
            {formatMoney(row.original.dueAmount, currencySymbol)}
          </span>
        ),
      },
      {
        id: "paymentStatus",
        enableSorting: false,
        header: "Payment",
        cell: ({ row }) => (
          <Badge variant={PAYMENT_VARIANT[row.original.paymentStatus]}>
            {row.original.paymentStatus.toLowerCase()}
          </Badge>
        ),
      },
      {
        id: "status",
        enableSorting: false,
        header: "Status",
        cell: ({ row }) => (
          <Badge variant={STATUS_VARIANT[row.original.status]}>
            {row.original.status.toLowerCase()}
          </Badge>
        ),
      },
      {
        id: "invoice",
        enableSorting: false,
        header: "Invoice",
        cell: ({ row }) =>
          row.original.invoice ? (
            <Link
              href={`/dashboard/invoices/${row.original.invoice.id}`}
              className="font-mono text-xs hover:underline"
            >
              {row.original.invoice.number}
            </Link>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
    );

    return base;
  }, [canSeeProfit, currencySymbol]);

  const sorting: SortingState = [{ id: state.sort, desc: state.direction === "desc" }];
  const summary = query.data?.summary;

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <PageHeader
        title="Sales"
        description="Everything you have sold, with what was collected and the profit it made."
        actions={
          can("sale.create") ? (
            <Button size="sm" asChild>
              <Link href="/dashboard/sales/new">
                <Plus className="size-4" />
                New sale
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Revenue"
          value={formatCompactMoney(summary?.total ?? 0, currencySymbol)}
          loading={query.isLoading}
        />
        <StatCard
          label="Collected"
          value={formatCompactMoney(summary?.paid ?? 0, currencySymbol)}
          loading={query.isLoading}
        />
        <StatCard
          label="Receivable"
          value={formatCompactMoney(summary?.due ?? 0, currencySymbol)}
          loading={query.isLoading}
        />
        {canSeeProfit ? (
          <StatCard
            label="Gross profit"
            value={formatCompactMoney(summary?.grossProfit ?? 0, currencySymbol)}
            loading={query.isLoading}
          />
        ) : null}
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
        renderMobileRow={(sale) => (
          <MobileCard
            href={`/dashboard/sales/${sale.id}`}
            title={sale.customer?.name ?? "Walk-in customer"}
            subtitle={`${sale.number} · ${formatDate(sale.date)}`}
            amount={formatMoney(sale.total, currencySymbol)}
            amountCaption={
              Number(sale.dueAmount) > 0
                ? `due ${formatMoney(sale.dueAmount, currencySymbol)}`
                : undefined
            }
            badges={
              <>
                <Badge variant={PAYMENT_VARIANT[sale.paymentStatus]}>
                  {sale.paymentStatus.toLowerCase()}
                </Badge>
                {sale.status !== "COMPLETED" ? (
                  <Badge variant={STATUS_VARIANT[sale.status]}>
                    {sale.status.toLowerCase()}
                  </Badge>
                ) : null}
                <Badge variant="outline">
                  {sale.itemCount} item{sale.itemCount === 1 ? "" : "s"}
                </Badge>
                {canSeeProfit && sale.grossProfit ? (
                  <Badge variant="success">
                    +{formatMoney(sale.grossProfit, currencySymbol)}
                  </Badge>
                ) : null}
              </>
            }
          />
        )}
        emptyState={
          <EmptyState
            icon={Store}
            title="No sales yet"
            description="Record your first sale to start tracking revenue, stock and profit."
            action={
              can("sale.create") ? (
                <Button size="sm" asChild>
                  <Link href="/dashboard/sales/new">
                    <Plus className="size-4" />
                    New sale
                  </Link>
                </Button>
              ) : null
            }
          />
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:min-w-[200px] sm:flex-1">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-9 pl-8 sm:h-8"
                placeholder="Search number, customer, notes…"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
              />
            </div>
            <div className="w-full sm:w-[220px]">
              <PartyCombobox
                kind="customer"
                value={state.customerId || null}
                onChange={(value) => setState({ customerId: value ?? "" })}
                placeholder="All customers"
                className="h-9 sm:h-8"
              />
            </div>
            <Select
              value={state.paymentStatus}
              onValueChange={(value) => setState({ paymentStatus: value })}
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[140px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any payment</SelectItem>
                <SelectItem value="PAID">Paid</SelectItem>
                <SelectItem value="PARTIAL">Partial</SelectItem>
                <SelectItem value="UNPAID">Unpaid</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={state.status}
              onValueChange={(value) => setState({ status: value })}
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[130px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any status</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
      />
    </div>
  );
}
