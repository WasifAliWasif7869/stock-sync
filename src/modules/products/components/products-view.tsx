"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  RowSelectionState,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table";
import { Package, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { decodeFilter } from "@/lib/filters/url";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSession } from "@/components/layout/session-context";
import { useProducts } from "@/modules/products/api";
import type { ProductListItem } from "@/modules/products/types";
import {
  PRODUCT_COLUMN_LABELS,
  buildProductColumns,
} from "@/modules/products/components/product-columns";
import { ProductBulkBar } from "@/modules/products/components/product-bulk-bar";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ColumnVisibilityMenu } from "@/components/shared/column-visibility-menu";
import { FilterPanel } from "@/components/filters/filter-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DEFAULTS = {
  q: "",
  page: 1,
  pageSize: 25,
  sort: "updatedAt",
  direction: "desc",
  status: "active",
  visibility: "all",
  stock: "all",
  categoryId: "",
  brandId: "",
  filter: "",
};

export function ProductsView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can, currencySymbol } = useSession();
  const { state, setState, reset } = useUrlState(DEFAULTS);

  const [searchTerm, setSearchTerm] = useState(state.q);
  const debouncedTerm = useDebouncedValue(searchTerm, 350);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [pendingArchive, setPendingArchive] = useState<ProductListItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProductListItem | null>(null);

  // Keep the URL in step with the debounced search box, without fighting
  // navigations that change `q` from elsewhere (reset button, links).
  const lastPushedTerm = useRef(state.q);
  useEffect(() => {
    if (debouncedTerm === state.q) {
      lastPushedTerm.current = debouncedTerm;
      return;
    }
    if (debouncedTerm === lastPushedTerm.current) return;
    lastPushedTerm.current = debouncedTerm;
    setState({ q: debouncedTerm }, { replace: true });
  }, [debouncedTerm, state.q, setState]);

  useEffect(() => {
    if (state.q !== lastPushedTerm.current) {
      lastPushedTerm.current = state.q;
      setSearchTerm(state.q);
    }
  }, [state.q]);

  const query = useProducts({
    q: state.q || undefined,
    page: state.page,
    pageSize: state.pageSize,
    sort: state.sort,
    direction: state.direction,
    status: state.status,
    visibility: state.visibility,
    stock: state.stock,
    categoryId: state.categoryId || undefined,
    brandId: state.brandId || undefined,
    filter: state.filter || undefined,
  });

  const canSeeCost = query.data?.canSeeCost ?? can("product.cost");
  const canUpdate = can("product.update");
  const canDelete = can("product.delete");

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["products"] });

  const toggleVisibility = useMutation({
    mutationFn: (product: ProductListItem) =>
      api.patch(`/api/products/${product.id}`, { isPublic: !product.isPublic }),
    onSuccess: () => {
      toast.success("Visibility updated");
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const archive = useMutation({
    mutationFn: (product: ProductListItem) =>
      product.isArchived
        ? api.patch(`/api/products/${product.id}`, { isActive: true })
        : api.delete(`/api/products/${product.id}`),
    onSuccess: () => {
      toast.success("Product updated");
      setPendingArchive(null);
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (product: ProductListItem) =>
      api.delete(`/api/products/${product.id}?hard=true`),
    onSuccess: () => {
      toast.success("Product deleted");
      setPendingDelete(null);
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const columns = useMemo(
    () =>
      buildProductColumns({
        canSeeCost,
        canUpdate,
        canDelete,
        currencySymbol,
        onToggleVisibility: (product) => toggleVisibility.mutate(product),
        onArchive: setPendingArchive,
        onDelete: setPendingDelete,
        onDuplicate: (product) =>
          router.push(`/dashboard/products/new?duplicateFrom=${product.id}`),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canSeeCost, canUpdate, canDelete, currencySymbol],
  );

  const sorting: SortingState = [{ id: state.sort, desc: state.direction === "desc" }];

  const activeFilter = decodeFilter(state.filter || null);
  const selectedIds = Object.keys(rowSelection).filter((id) => rowSelection[id]);
  const hasQuickFilters =
    state.status !== DEFAULTS.status ||
    state.visibility !== DEFAULTS.visibility ||
    state.stock !== DEFAULTS.stock ||
    Boolean(state.categoryId) ||
    Boolean(state.brandId) ||
    Boolean(state.q) ||
    Boolean(state.filter);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Products"
        description="Everything you buy, hold and sell. Filter, bulk-edit and publish to the public catalog."
        actions={
          can("product.create") ? (
            <Button size="sm" asChild>
              <Link href="/dashboard/products/new">
                <Plus className="size-4" />
                New product
              </Link>
            </Button>
          ) : null
        }
      />

      <DataTable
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
        columnVisibility={columnVisibility}
        onColumnVisibilityChange={(updater) =>
          setColumnVisibility(
            typeof updater === "function" ? updater(columnVisibility) : updater,
          )
        }
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
        enableRowSelection={can("product.bulk")}
        page={state.page}
        pageSize={state.pageSize}
        pageCount={query.data?.pageCount ?? 1}
        total={query.data?.total ?? 0}
        onPageChange={(page) => setState({ page }, { resetPage: false })}
        onPageSizeChange={(pageSize) => setState({ pageSize })}
        emptyState={
          <EmptyState
            icon={Package}
            title={
              hasQuickFilters ? "No products match these filters" : "No products yet"
            }
            description={
              hasQuickFilters
                ? "Try widening the filters or clearing the search."
                : "Add your first product to start tracking stock, sales and margins."
            }
            action={
              hasQuickFilters ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchTerm("");
                    reset();
                  }}
                >
                  <X className="size-3.5" />
                  Clear filters
                </Button>
              ) : can("product.create") ? (
                <Button size="sm" asChild>
                  <Link href="/dashboard/products/new">
                    <Plus className="size-4" />
                    New product
                  </Link>
                </Button>
              ) : null
            }
          />
        }
        toolbar={
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-8 pl-8"
                  placeholder="Search name, SKU, barcode…"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>

              <FilterPanel
                module="products"
                fieldsEndpoint="/api/products/filter-fields"
                value={activeFilter}
                onApply={(_filter, encoded) => setState({ filter: encoded ?? "" })}
              />

              <Select
                value={state.stock}
                onValueChange={(value) => setState({ stock: value })}
              >
                <SelectTrigger size="sm" className="h-8 w-[130px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any stock</SelectItem>
                  <SelectItem value="in_stock">In stock</SelectItem>
                  <SelectItem value="low_stock">Low stock</SelectItem>
                  <SelectItem value="out_of_stock">Out of stock</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={state.status}
                onValueChange={(value) => setState({ status: value })}
              >
                <SelectTrigger size="sm" className="h-8 w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                  <SelectItem value="all">All statuses</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={state.visibility}
                onValueChange={(value) => setState({ visibility: value })}
              >
                <SelectTrigger size="sm" className="h-8 w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any visibility</SelectItem>
                  <SelectItem value="public">Public</SelectItem>
                  <SelectItem value="private">Private</SelectItem>
                </SelectContent>
              </Select>

              <ColumnVisibilityMenu
                columns={PRODUCT_COLUMN_LABELS.filter(
                  (column) => canSeeCost || column.id !== "purchaseCost",
                )}
                value={columnVisibility}
                onChange={setColumnVisibility}
              />

              {hasQuickFilters ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8"
                  onClick={() => {
                    setSearchTerm("");
                    reset();
                  }}
                >
                  <X className="size-3.5" />
                  Reset
                </Button>
              ) : null}
            </div>

            {selectedIds.length > 0 ? (
              <ProductBulkBar
                ids={selectedIds}
                onDone={() => {
                  setRowSelection({});
                  invalidate();
                }}
                onClear={() => setRowSelection({})}
              />
            ) : null}
          </div>
        }
      />

      <ConfirmDialog
        open={Boolean(pendingArchive)}
        onOpenChange={(open) => !open && setPendingArchive(null)}
        title={
          pendingArchive?.isArchived
            ? `Restore "${pendingArchive.name}"?`
            : `Archive "${pendingArchive?.name}"?`
        }
        description={
          pendingArchive?.isArchived
            ? "The product becomes active again and can be sold."
            : "Archiving hides the product from sales, purchases and the public catalog. Its history is kept."
        }
        confirmLabel={pendingArchive?.isArchived ? "Restore" : "Archive"}
        loading={archive.isPending}
        onConfirm={() => pendingArchive && archive.mutate(pendingArchive)}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Permanently delete "${pendingDelete?.name}"?`}
        description="This cannot be undone. Products that appear on sales or purchases cannot be deleted — archive them instead."
        confirmLabel="Delete permanently"
        destructive
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete)}
      />
    </div>
  );
}
