"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { PaymentMethod } from "@prisma/client";
import {
  ArrowDownLeft,
  ArrowUpRight,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { formatCompactMoney, formatDate, formatMoney } from "@/lib/format";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSession } from "@/components/layout/session-context";
import { PaymentFormDialog } from "@/modules/payments/components/payment-form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { MobileCard } from "@/components/shared/mobile-card";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface PaymentRow {
  id: string;
  number: string;
  direction: "INCOMING" | "OUTGOING";
  amount: string;
  method: PaymentMethod;
  reference: string | null;
  date: string;
  notes: string | null;
  customer: { id: string; name: string } | null;
  vendor: { id: string; name: string } | null;
  sale: { id: string; number: string } | null;
  purchase: { id: string; number: string } | null;
  createdBy: { name: string } | null;
}

interface PaymentsResponse {
  rows: PaymentRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  summary: { received: string; paid: string; net: string };
}

const DEFAULTS = {
  q: "",
  direction: "all",
  method: "all",
  sort: "date",
  direction_sort: "desc",
  page: 1,
  pageSize: 25,
};

export function PaymentsView() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { can, currencySymbol } = useSession();
  const { state, setState } = useUrlState(DEFAULTS);

  const [term, setTerm] = useState(state.q);
  const debounced = useDebouncedValue(term, 350);
  const [creating, setCreating] = useState(searchParams.get("new") === "1");
  const [pendingDelete, setPendingDelete] = useState<PaymentRow | null>(null);

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const query = useQuery({
    queryKey: ["payments", state],
    queryFn: () =>
      api.get<PaymentsResponse>("/api/payments", {
        q: state.q || undefined,
        direction: state.direction,
        method: state.method,
        sort: state.sort,
        direction_sort: state.direction_sort,
        page: state.page,
        pageSize: state.pageSize,
      }),
    placeholderData: (previous) => previous,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/payments/${id}`),
    onSuccess: () => {
      toast.success("Payment deleted and balances re-synced");
      setPendingDelete(null);
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["sales"] });
      queryClient.invalidateQueries({ queryKey: ["purchases"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const columns = useMemo<ColumnDef<PaymentRow, unknown>[]>(
    () => [
      {
        id: "number",
        accessorKey: "number",
        header: "Number",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded",
                row.original.direction === "INCOMING"
                  ? "bg-emerald-500/10 text-emerald-500"
                  : "bg-red-500/10 text-red-500",
              )}
            >
              {row.original.direction === "INCOMING" ? (
                <ArrowDownLeft className="size-3.5" />
              ) : (
                <ArrowUpRight className="size-3.5" />
              )}
            </span>
            <span className="font-mono text-xs">{row.original.number}</span>
          </div>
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
        id: "party",
        enableSorting: false,
        header: "Party",
        cell: ({ row }) => {
          const party = row.original.customer ?? row.original.vendor;
          const href = row.original.customer
            ? `/dashboard/customers/${row.original.customer.id}`
            : row.original.vendor
              ? `/dashboard/vendors/${row.original.vendor.id}`
              : null;
          if (!party) return <span className="text-muted-foreground">Walk-in</span>;
          return href ? (
            <Link href={href} className="truncate font-medium hover:underline">
              {party.name}
            </Link>
          ) : (
            <span>{party.name}</span>
          );
        },
      },
      {
        id: "against",
        enableSorting: false,
        header: "Against",
        cell: ({ row }) => {
          const doc = row.original.sale ?? row.original.purchase;
          const href = row.original.sale
            ? `/dashboard/sales/${row.original.sale.id}`
            : row.original.purchase
              ? `/dashboard/purchases/${row.original.purchase.id}`
              : null;
          if (!doc) {
            return (
              <span className="truncate text-xs text-muted-foreground">
                {row.original.reference ?? "—"}
              </span>
            );
          }
          return (
            <Link href={href!} className="font-mono text-xs hover:underline">
              {doc.number}
            </Link>
          );
        },
      },
      {
        id: "method",
        enableSorting: false,
        header: "Method",
        cell: ({ row }) => (
          <span className="capitalize">{row.original.method.toLowerCase()}</span>
        ),
      },
      {
        id: "amount",
        accessorKey: "amount",
        header: "Amount",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span
            className={cn(
              "font-medium tabular-nums",
              row.original.direction === "INCOMING" ? "text-emerald-500" : "text-red-500",
            )}
          >
            {row.original.direction === "INCOMING" ? "+" : "−"}
            {formatMoney(row.original.amount, currencySymbol)}
          </span>
        ),
      },
      {
        id: "actions",
        enableSorting: false,
        meta: { align: "right", width: "48px" },
        header: "",
        cell: ({ row }) =>
          can("payment.delete") ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-7">
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">Actions for {row.original.number}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setPendingDelete(row.original)}
                >
                  <Trash2 className="size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null,
      },
    ],
    [can, currencySymbol],
  );

  const sorting: SortingState = [
    { id: state.sort, desc: state.direction_sort === "desc" },
  ];
  const summary = query.data?.summary;

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <PageHeader
        title="Payments"
        description="Money in from customers and money out to vendors."
        actions={
          can("payment.create") ? (
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus className="size-4" />
              Record payment
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Received"
          value={formatCompactMoney(summary?.received ?? 0, currencySymbol)}
          icon={ArrowDownLeft}
          loading={query.isLoading}
        />
        <StatCard
          label="Paid out"
          value={formatCompactMoney(summary?.paid ?? 0, currencySymbol)}
          icon={ArrowUpRight}
          loading={query.isLoading}
        />
        <StatCard
          label="Net cash movement"
          value={formatCompactMoney(summary?.net ?? 0, currencySymbol)}
          icon={Wallet}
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
            direction_sort: first?.desc === false ? "asc" : "desc",
          });
        }}
        page={state.page}
        pageSize={state.pageSize}
        pageCount={query.data?.pageCount ?? 1}
        total={query.data?.total ?? 0}
        onPageChange={(page) => setState({ page }, { resetPage: false })}
        onPageSizeChange={(pageSize) => setState({ pageSize })}
        renderMobileRow={(payment) => {
          const incoming = payment.direction === "INCOMING";
          const doc = payment.sale ?? payment.purchase;
          return (
            <MobileCard
              title={payment.customer?.name ?? payment.vendor?.name ?? "Walk-in / cash"}
              subtitle={`${payment.number} · ${formatDate(payment.date)}`}
              leading={
                <span
                  className={cn(
                    "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md",
                    incoming
                      ? "bg-emerald-500/10 text-emerald-500"
                      : "bg-red-500/10 text-red-500",
                  )}
                >
                  {incoming ? (
                    <ArrowDownLeft className="size-4" />
                  ) : (
                    <ArrowUpRight className="size-4" />
                  )}
                </span>
              }
              amount={
                <span className={incoming ? "text-emerald-500" : "text-red-500"}>
                  {incoming ? "+" : "−"}
                  {formatMoney(payment.amount, currencySymbol)}
                </span>
              }
              badges={
                <>
                  <Badge variant="outline" className="capitalize">
                    {payment.method.toLowerCase()}
                  </Badge>
                  {doc ? <Badge variant="secondary">{doc.number}</Badge> : null}
                </>
              }
              actions={
                can("payment.delete") ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    onClick={() => setPendingDelete(payment)}
                  >
                    <Trash2 className="size-4" />
                    <span className="sr-only">Delete payment {payment.number}</span>
                  </Button>
                ) : undefined
              }
            />
          );
        }}
        emptyState={
          <EmptyState
            icon={Wallet}
            title="No payments recorded"
            description="Payments appear here as soon as you settle a sale or a purchase."
            action={
              can("payment.create") ? (
                <Button size="sm" onClick={() => setCreating(true)}>
                  <Plus className="size-4" />
                  Record payment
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
                placeholder="Search number, reference, party…"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
              />
            </div>
            <Select
              value={state.direction}
              onValueChange={(value) => setState({ direction: value })}
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[140px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All directions</SelectItem>
                <SelectItem value="INCOMING">Money in</SelectItem>
                <SelectItem value="OUTGOING">Money out</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={state.method}
              onValueChange={(value) => setState({ method: value })}
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[130px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any method</SelectItem>
                {Object.values(PaymentMethod).map((method) => (
                  <SelectItem key={method} value={method}>
                    {method.charAt(0) + method.slice(1).toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <PaymentFormDialog open={creating} onOpenChange={setCreating} />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete payment ${pendingDelete?.number}?`}
        description="The related sale, purchase and invoice balances are recalculated afterwards."
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
      />
    </div>
  );
}
