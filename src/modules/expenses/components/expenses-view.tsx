"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { PaymentMethod } from "@prisma/client";
import { MoreHorizontal, Pencil, Plus, Receipt, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { formatCompactMoney, formatDate, formatMoney } from "@/lib/format";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSession } from "@/components/layout/session-context";
import {
  ExpenseFormDialog,
  type ExpenseRecord,
} from "@/modules/expenses/components/expense-form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { MobileCard } from "@/components/shared/mobile-card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

interface ExpenseRow extends ExpenseRecord {
  number: string;
  attachmentUrl: string | null;
  createdBy: { name: string } | null;
}

interface ExpensesResponse {
  rows: ExpenseRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  summary: {
    total: string;
    byCategory: {
      categoryId: string | null;
      name: string;
      color: string | null;
      amount: string;
    }[];
  };
}

const DEFAULTS = {
  q: "",
  categoryId: "",
  method: "all",
  sort: "date",
  direction: "desc",
  page: 1,
  pageSize: 25,
};

export function ExpensesView() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { can, currencySymbol } = useSession();
  const { state, setState } = useUrlState(DEFAULTS);

  const [term, setTerm] = useState(state.q);
  const debounced = useDebouncedValue(term, 350);
  const [editing, setEditing] = useState<ExpenseRow | "new" | null>(
    searchParams.get("new") === "1" ? "new" : null,
  );
  const [pendingDelete, setPendingDelete] = useState<ExpenseRow | null>(null);

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const categories = useQuery({
    queryKey: ["expense-categories"],
    queryFn: () =>
      api.get<{ rows: { id: string; name: string }[] }>("/api/expense-categories"),
    staleTime: 60_000,
  });

  const query = useQuery({
    queryKey: ["expenses", state],
    queryFn: () =>
      api.get<ExpensesResponse>("/api/expenses", {
        q: state.q || undefined,
        categoryId: state.categoryId || undefined,
        method: state.method,
        sort: state.sort,
        direction: state.direction,
        page: state.page,
        pageSize: state.pageSize,
      }),
    placeholderData: (previous) => previous,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/expenses/${id}`),
    onSuccess: () => {
      toast.success("Expense deleted");
      setPendingDelete(null);
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const columns = useMemo<ColumnDef<ExpenseRow, unknown>[]>(
    () => [
      {
        id: "title",
        accessorKey: "title",
        header: "Expense",
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{row.original.title}</span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {row.original.number}
            </span>
          </div>
        ),
      },
      {
        id: "category",
        enableSorting: false,
        header: "Category",
        cell: ({ row }) =>
          row.original.category ? (
            <Badge variant="outline" className="gap-1.5">
              {row.original.category.color ? (
                <span
                  className="size-2 rounded-full"
                  style={{ background: row.original.category.color }}
                />
              ) : null}
              {row.original.category.name}
            </Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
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
        id: "method",
        enableSorting: false,
        header: "Paid with",
        cell: ({ row }) => (
          <span className="capitalize">{row.original.method.toLowerCase()}</span>
        ),
      },
      {
        id: "reference",
        enableSorting: false,
        header: "Reference",
        cell: ({ row }) => (
          <span className="max-w-40 truncate text-muted-foreground">
            {row.original.reference ?? "—"}
          </span>
        ),
      },
      {
        id: "amount",
        accessorKey: "amount",
        header: "Amount",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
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
          can("expense.manage") ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-7">
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">Actions for {row.original.title}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setEditing(row.original)}>
                  <Pencil className="size-4" />
                  Edit
                </DropdownMenuItem>
                {can("expense.delete") ? (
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
  const summary = query.data?.summary;

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <PageHeader
        title="Expenses"
        description="Running costs that sit between gross profit and net profit."
        actions={
          can("expense.manage") ? (
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus className="size-4" />
              Record expense
            </Button>
          ) : null
        }
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="gap-0 py-4">
          <CardContent className="px-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Total in view
            </p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums">
              {formatCompactMoney(summary?.total ?? 0, currencySymbol)}
            </p>
          </CardContent>
        </Card>

        <Card className="gap-0 py-4 lg:col-span-2">
          <CardHeader className="px-4 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              By category
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 px-4">
            {(summary?.byCategory ?? []).slice(0, 8).map((entry) => (
              <Badge
                key={entry.categoryId ?? "none"}
                variant="outline"
                className="h-6 gap-1.5"
              >
                {entry.color ? (
                  <span
                    className="size-2 rounded-full"
                    style={{ background: entry.color }}
                  />
                ) : null}
                {entry.name}
                <span className="font-medium tabular-nums">
                  {formatCompactMoney(entry.amount, currencySymbol)}
                </span>
              </Badge>
            ))}
            {(summary?.byCategory.length ?? 0) === 0 ? (
              <span className="text-sm text-muted-foreground">No expenses in view.</span>
            ) : null}
          </CardContent>
        </Card>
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
        renderMobileRow={(expense) => (
          <MobileCard
            title={expense.title}
            subtitle={`${expense.number} · ${formatDate(expense.date)}`}
            amount={formatMoney(expense.amount, currencySymbol)}
            badges={
              <>
                {expense.category ? (
                  <Badge variant="outline" className="gap-1.5">
                    {expense.category.color ? (
                      <span
                        className="size-2 rounded-full"
                        style={{ background: expense.category.color }}
                      />
                    ) : null}
                    {expense.category.name}
                  </Badge>
                ) : null}
                <Badge variant="secondary" className="capitalize">
                  {expense.method.toLowerCase()}
                </Badge>
              </>
            }
            actions={
              can("expense.manage") ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  onClick={() => setEditing(expense)}
                >
                  <Pencil className="size-4" />
                  <span className="sr-only">Edit {expense.title}</span>
                </Button>
              ) : undefined
            }
          />
        )}
        emptyState={
          <EmptyState
            icon={Receipt}
            title="No expenses recorded"
            description="Rent, salaries, utilities and anything else you spend to run the business."
            action={
              can("expense.manage") ? (
                <Button size="sm" onClick={() => setEditing("new")}>
                  <Plus className="size-4" />
                  Record expense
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
                placeholder="Search title, reference…"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
              />
            </div>
            <Select
              value={state.categoryId || "all"}
              onValueChange={(value) =>
                setState({ categoryId: value === "all" ? "" : value })
              }
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[160px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {(categories.data?.rows ?? []).map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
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

      <ExpenseFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        expense={editing && editing !== "new" ? editing : null}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ["expenses"] })}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.title}"?`}
        description="This removes the expense from your profit calculations."
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
      />
    </div>
  );
}
