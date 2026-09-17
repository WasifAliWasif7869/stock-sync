"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowRight, ArrowLeftRight, Plus } from "lucide-react";
import { formatDate, formatQuantity } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import { useBranchFilter } from "@/components/layout/branch-context";
import { useTransfers, type TransferDto } from "@/modules/transfers/api";
import { TransferFormDialog } from "@/modules/transfers/components/transfer-form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { MobileCard } from "@/components/shared/mobile-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function TransfersView() {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const branchId = useBranchFilter();

  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const query = useTransfers({ branchId, page, pageSize });
  const canTransfer = can("inventory.transfer");

  const columns = useMemo<ColumnDef<TransferDto, unknown>[]>(
    () => [
      {
        id: "number",
        header: "Transfer",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">{row.original.number}</span>
        ),
      },
      {
        id: "route",
        header: "Route",
        cell: ({ row }) => (
          <span className="flex items-center gap-2 text-sm">
            <span className="truncate">{row.original.fromBranch.name}</span>
            <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{row.original.toBranch.name}</span>
          </span>
        ),
      },
      {
        id: "items",
        header: "Products",
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm">
              {row.original.items
                .map((item) => `${item.product.name} × ${formatQuantity(item.quantity)}`)
                .join(", ")}
            </span>
            {row.original.notes ? (
              <span className="truncate text-xs text-muted-foreground">
                {row.original.notes}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        id: "lines",
        header: "Lines",
        meta: { align: "right" },
        cell: ({ row }) => <Badge variant="secondary">{row.original.items.length}</Badge>,
      },
      {
        id: "date",
        header: "Date",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {formatDate(row.original.date)}
          </span>
        ),
      },
      {
        id: "by",
        header: "By",
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.createdBy?.name ?? "—"}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <PageHeader
        title="Stock transfers"
        description="Move stock between branches. Both sides are recorded in one step."
        actions={
          canTransfer ? (
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus className="size-4" />
              New transfer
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
        page={page}
        pageSize={pageSize}
        pageCount={query.data?.pageCount ?? 1}
        total={query.data?.total ?? 0}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        emptyState={
          <EmptyState
            icon={ArrowLeftRight}
            title="No transfers yet"
            description="Move stock from one branch to another and it will be listed here."
            action={
              canTransfer ? (
                <Button size="sm" onClick={() => setCreating(true)}>
                  <Plus className="size-4" />
                  New transfer
                </Button>
              ) : null
            }
          />
        }
        renderMobileRow={(row) => (
          <MobileCard
            title={`${row.fromBranch.name} → ${row.toBranch.name}`}
            subtitle={`${row.number} · ${formatDate(row.date)}`}
            amount={`${row.items.length}`}
            amountCaption={row.items.length === 1 ? "line" : "lines"}
            fields={row.items.slice(0, 3).map((item) => ({
              label: item.product.name,
              value: formatQuantity(item.quantity),
            }))}
          />
        )}
      />

      {creating ? (
        <TransferFormDialog
          open
          onOpenChange={setCreating}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ["transfers"] });
            queryClient.invalidateQueries({ queryKey: ["products"] });
            queryClient.invalidateQueries({ queryKey: ["inventory"] });
          }}
        />
      ) : null}
    </div>
  );
}
