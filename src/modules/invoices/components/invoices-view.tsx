"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import type { InvoiceStatus } from "@prisma/client";
import { FileText, Search } from "lucide-react";
import { api } from "@/lib/api-client";
import { formatCompactMoney, formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSession } from "@/components/layout/session-context";
import { InvoiceStatusBadge } from "@/modules/invoices/components/invoice-status-badge";
import { PartyCombobox } from "@/components/shared/party-combobox";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { MobileCard } from "@/components/shared/mobile-card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface InvoiceRow {
  id: string;
  number: string;
  issueDate: string;
  dueDate: string | null;
  status: InvoiceStatus;
  total: string;
  paidAmount: string;
  dueAmount: string;
  isOverdue: boolean;
  customer: { id: string; name: string; company: string | null } | null;
  sale: { id: string; number: string } | null;
}

interface InvoicesResponse {
  rows: InvoiceRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  summary: { total: string; paid: string; due: string };
}

const DEFAULTS = {
  q: "",
  customerId: "",
  status: "all",
  sort: "issueDate",
  direction: "desc",
  page: 1,
  pageSize: 25,
};

export function InvoicesView() {
  const { currencySymbol } = useSession();
  const { state, setState } = useUrlState(DEFAULTS);
  const [term, setTerm] = useState(state.q);
  const debounced = useDebouncedValue(term, 350);

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const query = useQuery({
    queryKey: ["invoices", state],
    queryFn: () =>
      api.get<InvoicesResponse>("/api/invoices", {
        q: state.q || undefined,
        customerId: state.customerId || undefined,
        status: state.status,
        sort: state.sort,
        direction: state.direction,
        page: state.page,
        pageSize: state.pageSize,
      }),
    placeholderData: (previous) => previous,
  });

  const columns = useMemo<ColumnDef<InvoiceRow, unknown>[]>(
    () => [
      {
        id: "number",
        accessorKey: "number",
        header: "Invoice",
        cell: ({ row }) => (
          <Link
            href={`/dashboard/invoices/${row.original.id}`}
            className="font-mono text-xs font-medium hover:underline"
          >
            {row.original.number}
          </Link>
        ),
      },
      {
        id: "customer",
        enableSorting: false,
        header: "Customer",
        cell: ({ row }) =>
          row.original.customer ? (
            <Link
              href={`/dashboard/customers/${row.original.customer.id}`}
              className="truncate font-medium hover:underline"
            >
              {row.original.customer.name}
            </Link>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "issueDate",
        accessorKey: "issueDate",
        header: "Issued",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {formatDate(row.original.issueDate)}
          </span>
        ),
      },
      {
        id: "dueDate",
        accessorKey: "dueDate",
        header: "Due",
        cell: ({ row }) => (
          <span
            className={cn(
              "whitespace-nowrap",
              row.original.isOverdue
                ? "font-medium text-destructive"
                : "text-muted-foreground",
            )}
          >
            {formatDate(row.original.dueDate)}
          </span>
        ),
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
      {
        id: "dueAmount",
        accessorKey: "dueAmount",
        header: "Balance",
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
        id: "status",
        enableSorting: false,
        header: "Status",
        cell: ({ row }) => <InvoiceStatusBadge status={row.original.status} />,
      },
      {
        id: "sale",
        enableSorting: false,
        header: "Sale",
        cell: ({ row }) =>
          row.original.sale ? (
            <Link
              href={`/dashboard/sales/${row.original.sale.id}`}
              className="font-mono text-xs hover:underline"
            >
              {row.original.sale.number}
            </Link>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
    ],
    [currencySymbol],
  );

  const sorting: SortingState = [{ id: state.sort, desc: state.direction === "desc" }];
  const summary = query.data?.summary;

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <PageHeader
        title="Invoices"
        description="Printable invoices raised against sales, with what is still outstanding."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Invoiced"
          value={formatCompactMoney(summary?.total ?? 0, currencySymbol)}
          loading={query.isLoading}
        />
        <StatCard
          label="Collected"
          value={formatCompactMoney(summary?.paid ?? 0, currencySymbol)}
          loading={query.isLoading}
        />
        <StatCard
          label="Outstanding"
          value={formatCompactMoney(summary?.due ?? 0, currencySymbol)}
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
        renderMobileRow={(invoice) => (
          <MobileCard
            href={`/dashboard/invoices/${invoice.id}`}
            title={invoice.customer?.name ?? "Walk-in customer"}
            subtitle={`${invoice.number} · issued ${formatDate(invoice.issueDate)}`}
            amount={formatMoney(invoice.total, currencySymbol)}
            amountCaption={
              Number(invoice.dueAmount) > 0
                ? `balance ${formatMoney(invoice.dueAmount, currencySymbol)}`
                : undefined
            }
            badges={
              <>
                <InvoiceStatusBadge status={invoice.status} />
                {invoice.dueDate ? (
                  <Badge variant={invoice.isOverdue ? "destructive" : "outline"}>
                    due {formatDate(invoice.dueDate)}
                  </Badge>
                ) : null}
              </>
            }
          />
        )}
        emptyState={
          <EmptyState
            icon={FileText}
            title="No invoices yet"
            description="Invoices are created automatically when you record a sale for a customer."
          />
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:min-w-[200px] sm:flex-1">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-9 pl-8 sm:h-8"
                placeholder="Search invoice or customer…"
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
              value={state.status}
              onValueChange={(value) => setState({ status: value })}
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[140px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any status</SelectItem>
                <SelectItem value="SENT">Sent</SelectItem>
                <SelectItem value="PARTIAL">Partial</SelectItem>
                <SelectItem value="PAID">Paid</SelectItem>
                <SelectItem value="OVERDUE">Overdue</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
      />
    </div>
  );
}
