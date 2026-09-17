"use client";

import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type Row,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTablePagination } from "@/components/shared/data-table-pagination";

export interface MobileRowHelpers {
  selected: boolean;
  onSelectedChange?: (selected: boolean) => void;
}

export interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  getRowId: (row: TData) => string;

  isLoading?: boolean;
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;

  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;

  columnVisibility?: VisibilityState;
  onColumnVisibilityChange?: OnChangeFn<VisibilityState>;

  rowSelection?: RowSelectionState;
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
  enableRowSelection?: boolean;

  page?: number;
  pageSize?: number;
  pageCount?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;

  onRowClick?: (row: TData) => void;
  /**
   * Rendered instead of a table row below the `md` breakpoint. Without it the
   * table simply scrolls horizontally, as before.
   */
  renderMobileRow?: (row: TData, helpers: MobileRowHelpers) => React.ReactNode;
  emptyState?: React.ReactNode;
  toolbar?: React.ReactNode;
  className?: string;
  stickyHeader?: boolean;
  /**
   * Fill the parent's height and scroll rows internally, pinning the pagination.
   * Only from `md` up — on a phone the rows flow into the page scroll instead,
   * so the list is not squeezed into whatever the header and stats leave over.
   */
  fillHeight?: boolean;
}

export function DataTable<TData>({
  columns,
  data,
  getRowId,
  isLoading = false,
  isFetching = false,
  error,
  onRetry,
  sorting = [],
  onSortingChange,
  columnVisibility,
  onColumnVisibilityChange,
  rowSelection = {},
  onRowSelectionChange,
  enableRowSelection = false,
  page = 1,
  pageSize = 25,
  pageCount = 1,
  total = 0,
  onPageChange,
  onPageSizeChange,
  onRowClick,
  renderMobileRow,
  emptyState,
  toolbar,
  className,
  stickyHeader = true,
  fillHeight = false,
}: DataTableProps<TData>) {
  const isMobile = useIsMobile();
  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: { sorting, rowSelection, columnVisibility: columnVisibility ?? {} },
    onSortingChange,
    onRowSelectionChange,
    onColumnVisibilityChange,
    enableRowSelection,
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    pageCount,
    getCoreRowModel: getCoreRowModel(),
  });

  const columnCount = table.getVisibleLeafColumns().length || columns.length;

  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        fillHeight && "md:min-h-0 md:flex-1",
        className,
      )}
    >
      {toolbar}

      {error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : isMobile && renderMobileRow ? (
        <div className="relative overflow-hidden rounded-md border">
          {isLoading ? (
            <div className="divide-y">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={`m-skeleton-${index}`} className="space-y-2 px-3 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                  <Skeleton className="h-3 w-24" />
                </div>
              ))}
            </div>
          ) : table.getRowModel().rows.length === 0 ? (
            (emptyState ?? (
              <EmptyState
                icon={Inbox}
                title="Nothing here yet"
                description="No records match the current filters."
              />
            ))
          ) : (
            <div className="divide-y">
              {table.getRowModel().rows.map((row: Row<TData>) => (
                <div
                  key={row.id}
                  data-state={row.getIsSelected() ? "selected" : undefined}
                >
                  {renderMobileRow(row.original, {
                    selected: row.getIsSelected(),
                    onSelectedChange: enableRowSelection
                      ? (selected) => row.toggleSelected(selected)
                      : undefined,
                  })}
                </div>
              ))}
            </div>
          )}

          {isFetching && !isLoading ? (
            <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden">
              <div className="h-full w-1/3 animate-[shimmer_1.2s_infinite] bg-primary/70" />
            </div>
          ) : null}
        </div>
      ) : (
        <div
          className={cn(
            "relative overflow-hidden rounded-md border",
            fillHeight && "md:flex md:min-h-0 md:flex-1 md:flex-col",
          )}
        >
          <Table
            containerClassName={cn(fillHeight && "md:min-h-0 md:flex-1 md:overflow-auto")}
          >
            <TableHeader
              className={cn(
                "bg-muted/40",
                stickyHeader && "sticky top-0 z-10 backdrop-blur",
              )}
            >
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-transparent">
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sortDirection = header.column.getIsSorted();
                    const meta = header.column.columnDef.meta as
                      { align?: "left" | "right" | "center"; width?: string } | undefined;

                    return (
                      <TableHead
                        key={header.id}
                        style={meta?.width ? { width: meta.width } : undefined}
                        className={cn(
                          "h-9 whitespace-nowrap text-xs font-medium",
                          stickyHeader && "sticky top-0 z-10 bg-muted",
                          meta?.align === "right" && "text-right",
                          meta?.align === "center" && "text-center",
                        )}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            className={cn(
                              "inline-flex items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                              meta?.align === "right" && "flex-row-reverse",
                            )}
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                            {sortDirection === "asc" ? (
                              <ArrowUp className="size-3" />
                            ) : sortDirection === "desc" ? (
                              <ArrowDown className="size-3" />
                            ) : (
                              <ChevronsUpDown className="size-3 opacity-40" />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>

            <TableBody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, rowIndex) => (
                  <TableRow key={`skeleton-${rowIndex}`} className="hover:bg-transparent">
                    {Array.from({ length: columnCount }).map((__, cellIndex) => (
                      <TableCell key={`skeleton-cell-${cellIndex}`} className="py-2.5">
                        <Skeleton className="h-4 w-full max-w-32" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : table.getRowModel().rows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={columnCount} className="p-0">
                    {emptyState ?? (
                      <EmptyState
                        icon={Inbox}
                        title="Nothing here yet"
                        description="No records match the current filters."
                      />
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map((row: Row<TData>) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() ? "selected" : undefined}
                    className={cn(onRowClick && "cursor-pointer")}
                    onClick={
                      onRowClick
                        ? (event) => {
                            const target = event.target as HTMLElement;
                            // Don't navigate when the click was on a control.
                            if (
                              target.closest(
                                "button,a,input,[role=checkbox],[role=menuitem]",
                              )
                            ) {
                              return;
                            }
                            onRowClick(row.original);
                          }
                        : undefined
                    }
                  >
                    {row.getVisibleCells().map((cell) => {
                      const meta = cell.column.columnDef.meta as
                        { align?: "left" | "right" | "center" } | undefined;
                      return (
                        <TableCell
                          key={cell.id}
                          className={cn(
                            "py-2",
                            meta?.align === "right" && "text-right",
                            meta?.align === "center" && "text-center",
                          )}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {isFetching && !isLoading ? (
            <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden">
              <div className="h-full w-1/3 animate-[shimmer_1.2s_infinite] bg-primary/70" />
            </div>
          ) : null}
        </div>
      )}

      {onPageChange ? (
        <DataTablePagination
          page={page}
          pageSize={pageSize}
          pageCount={pageCount}
          total={total}
          selectedCount={enableRowSelection ? Object.keys(rowSelection).length : 0}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
        />
      ) : null}
    </div>
  );
}
