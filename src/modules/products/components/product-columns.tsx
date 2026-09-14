"use client";

import Link from "next/link";
import { ThumbnailButton } from "@/components/shared/thumbnail-button";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Archive,
  ArchiveRestore,
  Copy,
  Eye,
  EyeOff,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { formatDate, formatMoney, formatQuantity } from "@/lib/format";
import type { ProductListItem } from "@/modules/products/types";
import { StockBadge } from "@/modules/products/components/stock-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface ProductColumnOptions {
  canSeeCost: boolean;
  /** Shown as an extra column when a single branch is being viewed. */
  branchLabel?: string | null;
  canUpdate: boolean;
  canDelete: boolean;
  currencySymbol: string;
  onToggleVisibility: (product: ProductListItem) => void;
  onArchive: (product: ProductListItem) => void;
  onDelete: (product: ProductListItem) => void;
  onDuplicate: (product: ProductListItem) => void;
}

export const PRODUCT_COLUMN_LABELS: { id: string; label: string }[] = [
  { id: "image", label: "Image" },
  { id: "name", label: "Product" },
  { id: "sku", label: "SKU" },
  { id: "category", label: "Category" },
  { id: "brand", label: "Brand" },
  { id: "purchaseCost", label: "Cost" },
  { id: "sellingPrice", label: "Price" },
  { id: "stock", label: "Stock" },
  { id: "branchStock", label: "Branch stock" },
  { id: "stockStatus", label: "Stock status" },
  { id: "isPublic", label: "Visibility" },
  { id: "isActive", label: "Status" },
  { id: "updatedAt", label: "Updated" },
];

export function buildProductColumns(
  options: ProductColumnOptions,
): ColumnDef<ProductListItem, unknown>[] {
  const columns: ColumnDef<ProductListItem, unknown>[] = [
    {
      id: "select",
      enableSorting: false,
      meta: { width: "40px" },
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(checked) => table.toggleAllPageRowsSelected(Boolean(checked))}
          aria-label="Select all rows on this page"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
          aria-label={`Select ${row.original.name}`}
        />
      ),
    },
    {
      id: "image",
      enableSorting: false,
      meta: { width: "56px" },
      header: "",
      cell: ({ row }) => {
        const url = row.original.primaryImageUrl;
        return (
          <ThumbnailButton
            images={url ? [{ url, alt: row.original.name }] : []}
            label={row.original.name}
          />
        );
      },
    },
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
          {row.original.barcode ? (
            <span className="truncate font-mono text-[11px] text-muted-foreground">
              {row.original.barcode}
            </span>
          ) : null}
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
      id: "category",
      enableSorting: false,
      header: "Category",
      cell: ({ row }) =>
        row.original.category ? (
          <Link
            href={`/dashboard/products?categoryId=${row.original.category.id}`}
            className="text-sm hover:underline"
          >
            {row.original.category.name}
          </Link>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "brand",
      enableSorting: false,
      header: "Brand",
      cell: ({ row }) =>
        row.original.brand ? (
          <span className="text-sm">{row.original.brand.name}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ];

  if (options.canSeeCost) {
    columns.push({
      id: "purchaseCost",
      accessorKey: "purchaseCost",
      header: "Cost",
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatMoney(row.original.purchaseCost ?? 0, options.currencySymbol)}
        </span>
      ),
    });
  }

  columns.push(
    {
      id: "sellingPrice",
      accessorKey: "sellingPrice",
      header: "Price",
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {formatMoney(row.original.sellingPrice, options.currencySymbol)}
        </span>
      ),
    },
    {
      id: "stock",
      accessorKey: "stock",
      header: "Stock",
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="tabular-nums">{formatQuantity(row.original.stock)}</span>
      ),
    },
    {
      id: "branchStock",
      enableSorting: false,
      header: options.branchLabel ? `At ${options.branchLabel}` : "Branch stock",
      meta: { align: "right" },
      cell: ({ row }) =>
        row.original.branchStock === null ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <span className="font-medium tabular-nums">
            {formatQuantity(row.original.branchStock)}
          </span>
        ),
    },
    {
      id: "stockStatus",
      enableSorting: false,
      header: "Stock status",
      cell: ({ row }) => <StockBadge status={row.original.stockStatus} />,
    },
    {
      id: "isPublic",
      enableSorting: false,
      header: "Visibility",
      cell: ({ row }) => (
        <Badge variant={row.original.isPublic ? "info" : "outline"} className="gap-1">
          {row.original.isPublic ? (
            <Eye className="size-3" />
          ) : (
            <EyeOff className="size-3" />
          )}
          {row.original.isPublic ? "Public" : "Private"}
        </Badge>
      ),
    },
    {
      id: "isActive",
      enableSorting: false,
      header: "Status",
      cell: ({ row }) =>
        row.original.isArchived ? (
          <Badge variant="secondary">Archived</Badge>
        ) : (
          <Badge variant={row.original.isActive ? "success" : "outline"}>
            {row.original.isActive ? "Active" : "Inactive"}
          </Badge>
        ),
    },
    {
      id: "updatedAt",
      accessorKey: "updatedAt",
      header: "Updated",
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {formatDate(row.original.updatedAt)}
        </span>
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      enableHiding: false,
      meta: { width: "48px", align: "right" },
      header: "",
      cell: ({ row }) => <ProductRowActions product={row.original} options={options} />,
    },
  );

  return columns;
}

/** Shared by the desktop table and the mobile card list. */
export function ProductRowActions({
  product,
  options,
}: {
  product: ProductListItem;
  options: ProductColumnOptions;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8 md:size-7">
          <MoreHorizontal className="size-4" />
          <span className="sr-only">Actions for {product.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem asChild>
          <Link href={`/dashboard/products/${product.id}`}>
            <Pencil className="size-4" />
            {options.canUpdate ? "Edit" : "View"}
          </Link>
        </DropdownMenuItem>
        {options.canUpdate ? (
          <>
            <DropdownMenuItem onSelect={() => options.onDuplicate(product)}>
              <Copy className="size-4" />
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => options.onToggleVisibility(product)}>
              {product.isPublic ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
              Make {product.isPublic ? "private" : "public"}
            </DropdownMenuItem>
          </>
        ) : null}
        {options.canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => options.onArchive(product)}>
              {product.isArchived ? (
                <ArchiveRestore className="size-4" />
              ) : (
                <Archive className="size-4" />
              )}
              {product.isArchived ? "Restore" : "Archive"}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => options.onDelete(product)}
            >
              <Trash2 className="size-4" />
              Delete
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
