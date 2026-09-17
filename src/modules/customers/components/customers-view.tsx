"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { MoreHorizontal, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { formatMoney } from "@/lib/format";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSession } from "@/components/layout/session-context";
import type { CustomerListItem } from "@/modules/customers/service";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { MobileCard } from "@/components/shared/mobile-card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PartyFormDialog } from "@/components/shared/party-form-dialog";
import { Badge } from "@/components/ui/badge";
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

interface CustomersResponse {
  rows: CustomerListItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

const DEFAULTS = {
  q: "",
  status: "all",
  balance: "all",
  sort: "name",
  direction: "asc",
  page: 1,
  pageSize: 25,
};

export function CustomersView() {
  const queryClient = useQueryClient();
  const { can, currencySymbol } = useSession();
  const { state, setState } = useUrlState(DEFAULTS);

  const [term, setTerm] = useState(state.q);
  const debounced = useDebouncedValue(term, 350);
  const [editing, setEditing] = useState<CustomerListItem | "new" | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CustomerListItem | null>(null);

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const query = useQuery({
    queryKey: ["customers", state],
    queryFn: () =>
      api.get<CustomersResponse>("/api/customers", {
        q: state.q || undefined,
        status: state.status,
        balance: state.balance,
        sort: state.sort,
        direction: state.direction,
        page: state.page,
        pageSize: state.pageSize,
      }),
    placeholderData: (previous) => previous,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/customers/${id}`),
    onSuccess: () => {
      toast.success("Customer deleted");
      setPendingDelete(null);
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const columns = useMemo<ColumnDef<CustomerListItem, unknown>[]>(
    () => [
      {
        id: "name",
        accessorKey: "name",
        header: "Customer",
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col">
            <Link
              href={`/dashboard/customers/${row.original.id}`}
              className="truncate font-medium hover:underline"
            >
              {row.original.name}
            </Link>
            {row.original.company ? (
              <span className="truncate text-xs text-muted-foreground">
                {row.original.company}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        id: "contact",
        enableSorting: false,
        header: "Contact",
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col text-xs">
            <span>{row.original.phone ?? "—"}</span>
            <span className="truncate text-muted-foreground">
              {row.original.email ?? ""}
            </span>
          </div>
        ),
      },
      {
        id: "saleCount",
        enableSorting: false,
        header: "Sales",
        meta: { align: "right" },
        cell: ({ row }) => <span className="tabular-nums">{row.original.saleCount}</span>,
      },
      {
        id: "total",
        accessorKey: "totalSold",
        header: "Total sold",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatMoney(row.original.totalSold, currencySymbol)}
          </span>
        ),
      },
      {
        id: "totalPaid",
        enableSorting: false,
        header: "Received",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="tabular-nums text-muted-foreground">
            {formatMoney(row.original.totalPaid, currencySymbol)}
          </span>
        ),
      },
      {
        id: "outstanding",
        accessorKey: "outstanding",
        header: "Outstanding",
        meta: { align: "right" },
        cell: ({ row }) => {
          const amount = Number(row.original.outstanding);
          return (
            <span
              className={
                amount > 0 ? "font-medium tabular-nums text-amber-500" : "tabular-nums"
              }
            >
              {formatMoney(row.original.outstanding, currencySymbol)}
            </span>
          );
        },
      },
      {
        id: "status",
        enableSorting: false,
        header: "Status",
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? "success" : "outline"}>
            {row.original.isActive ? "Active" : "Inactive"}
          </Badge>
        ),
      },
      {
        id: "actions",
        enableSorting: false,
        meta: { align: "right", width: "48px" },
        header: "",
        cell: ({ row }) =>
          can("customer.manage") ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-7">
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">Actions for {row.original.name}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setEditing(row.original)}>
                  <Pencil className="size-4" />
                  Edit
                </DropdownMenuItem>
                {can("customer.delete") ? (
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setPendingDelete(row.original)}
                  >
                    <Trash2 className="size-4" />
                    Delete
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null,
      },
    ],
    [can, currencySymbol],
  );

  const sorting: SortingState = [{ id: state.sort, desc: state.direction === "desc" }];

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <PageHeader
        title="Customers"
        description="Who you sell to, what they have bought and what they still owe."
        actions={
          can("customer.manage") ? (
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus className="size-4" />
              New customer
            </Button>
          ) : null
        }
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
        sorting={sorting}
        onSortingChange={(updater) => {
          const next = typeof updater === "function" ? updater(sorting) : updater;
          const first = next[0];
          setState({
            sort: first?.id ?? DEFAULTS.sort,
            direction: first?.desc ? "desc" : "asc",
          });
        }}
        page={state.page}
        pageSize={state.pageSize}
        pageCount={query.data?.pageCount ?? 1}
        total={query.data?.total ?? 0}
        onPageChange={(page) => setState({ page }, { resetPage: false })}
        onPageSizeChange={(pageSize) => setState({ pageSize })}
        renderMobileRow={(customer) => (
          <MobileCard
            href={`/dashboard/customers/${customer.id}`}
            title={customer.name}
            subtitle={customer.company ?? customer.phone ?? customer.email ?? undefined}
            amount={formatMoney(customer.outstanding, currencySymbol)}
            amountCaption="outstanding"
            badges={
              <>
                <Badge variant={customer.isActive ? "success" : "outline"}>
                  {customer.isActive ? "Active" : "Inactive"}
                </Badge>
                <Badge variant="secondary">
                  {customer.saleCount} sale{customer.saleCount === 1 ? "" : "s"}
                </Badge>
              </>
            }
            fields={[
              { label: "Sold", value: formatMoney(customer.totalSold, currencySymbol) },
              {
                label: "Received",
                value: formatMoney(customer.totalPaid, currencySymbol),
              },
            ]}
          />
        )}
        emptyState={
          <EmptyState
            icon={Users}
            title="No customers yet"
            description="Add customers to track their purchases, invoices and balances."
            action={
              can("customer.manage") ? (
                <Button size="sm" onClick={() => setEditing("new")}>
                  <Plus className="size-4" />
                  New customer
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
                placeholder="Search name, company, phone…"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
              />
            </div>
            <Select
              value={state.balance}
              onValueChange={(value) => setState({ balance: value })}
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[150px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any balance</SelectItem>
                <SelectItem value="outstanding">Outstanding</SelectItem>
                <SelectItem value="settled">Settled</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={state.status}
              onValueChange={(value) => setState({ status: value })}
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[120px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
      />

      <PartyFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        party={editing && editing !== "new" ? editing : null}
        endpoint="/api/customers"
        kind="customer"
        onSaved={() => queryClient.invalidateQueries({ queryKey: ["customers"] })}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.name}"?`}
        description="Customers with sales or payment history cannot be deleted — deactivate them instead."
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
      />
    </div>
  );
}
