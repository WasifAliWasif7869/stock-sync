"use client";

import { Package, Trash2 } from "lucide-react";
import { formatMoney, formatQuantity, toNumber } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import { ProductCombobox } from "@/modules/products/components/product-combobox";
import type { ProductSearchResult } from "@/modules/products/types";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface DocumentLine {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  availableStock: string;
  quantity: string;
  price: string;
  discount: string;
  tax: string;
}

export function lineTotal(line: DocumentLine): number {
  return (
    toNumber(line.quantity) * toNumber(line.price) -
    toNumber(line.discount) +
    toNumber(line.tax)
  );
}

export function productToLine(
  product: ProductSearchResult,
  mode: "purchase" | "sale",
): DocumentLine {
  return {
    productId: product.id,
    name: product.name,
    sku: product.sku,
    unit: product.unit,
    availableStock: product.stock,
    quantity: "1",
    price: mode === "purchase" ? (product.purchaseCost ?? "0") : product.sellingPrice,
    discount: "0",
    tax: "0",
  };
}

interface DocumentItemsEditorProps {
  mode: "purchase" | "sale";
  lines: DocumentLine[];
  onChange: (lines: DocumentLine[]) => void;
  disabled?: boolean;
}

export function DocumentItemsEditor({
  mode,
  lines,
  onChange,
  disabled = false,
}: DocumentItemsEditorProps) {
  const { currencySymbol } = useSession();
  const isMobile = useIsMobile();
  const priceLabel = mode === "purchase" ? "Unit cost" : "Unit price";

  const addProduct = (product: ProductSearchResult) => {
    const existing = lines.findIndex((line) => line.productId === product.id);
    if (existing >= 0) {
      // Selecting the same product again just bumps the quantity.
      const next = [...lines];
      next[existing] = {
        ...next[existing],
        quantity: String(toNumber(next[existing].quantity) + 1),
      };
      onChange(next);
      return;
    }
    onChange([...lines, productToLine(product, mode)]);
  };

  const update = (index: number, patch: Partial<DocumentLine>) => {
    const next = [...lines];
    next[index] = { ...next[index], ...patch };
    onChange(next);
  };

  const remove = (index: number) => onChange(lines.filter((_, i) => i !== index));

  return (
    <div className="space-y-3">
      {!disabled ? (
        <ProductCombobox
          onSelect={addProduct}
          resetOnSelect
          includeInactive={mode === "purchase"}
          placeholder="Search a product to add, or scan a barcode…"
        />
      ) : null}

      {lines.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No line items yet"
          description={
            mode === "purchase"
              ? "Search for a product above to add it to this purchase."
              : "Search for a product above, or scan its barcode, to add it to this sale."
          }
          className="rounded-md border border-dashed py-10"
        />
      ) : isMobile ? (
        <div className="divide-y rounded-md border">
          {lines.map((line, index) => {
            const quantity = toNumber(line.quantity);
            const available = toNumber(line.availableStock);
            const short = mode === "sale" && quantity > available;

            return (
              <div key={line.productId} className="space-y-3 p-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{line.name}</p>
                    <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-mono">{line.sku}</span>
                      <Badge
                        variant={short ? "destructive" : "secondary"}
                        className="text-[10px]"
                      >
                        {formatQuantity(line.availableStock)} in stock
                      </Badge>
                    </p>
                  </div>
                  {!disabled ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="size-4" />
                      <span className="sr-only">Remove {line.name}</span>
                    </Button>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label
                      htmlFor={`qty-${line.productId}`}
                      className="text-[11px] text-muted-foreground"
                    >
                      Quantity
                    </Label>
                    <Input
                      id={`qty-${line.productId}`}
                      type="number"
                      step="0.001"
                      min="0"
                      inputMode="decimal"
                      className="tabular-nums"
                      value={line.quantity}
                      disabled={disabled}
                      aria-invalid={short}
                      onChange={(event) =>
                        update(index, { quantity: event.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor={`price-${line.productId}`}
                      className="text-[11px] text-muted-foreground"
                    >
                      {priceLabel}
                    </Label>
                    <Input
                      id={`price-${line.productId}`}
                      type="number"
                      step="0.0001"
                      min="0"
                      inputMode="decimal"
                      className="tabular-nums"
                      value={line.price}
                      disabled={disabled}
                      onChange={(event) => update(index, { price: event.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor={`disc-${line.productId}`}
                      className="text-[11px] text-muted-foreground"
                    >
                      Discount
                    </Label>
                    <Input
                      id={`disc-${line.productId}`}
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      className="tabular-nums"
                      value={line.discount}
                      disabled={disabled}
                      onChange={(event) =>
                        update(index, { discount: event.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor={`tax-${line.productId}`}
                      className="text-[11px] text-muted-foreground"
                    >
                      Tax
                    </Label>
                    <Input
                      id={`tax-${line.productId}`}
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      className="tabular-nums"
                      value={line.tax}
                      disabled={disabled}
                      onChange={(event) => update(index, { tax: event.target.value })}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t pt-2 text-sm">
                  <span className="text-muted-foreground">Line total</span>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(lineTotal(line), currencySymbol)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-9 min-w-[200px] text-xs">Product</TableHead>
                <TableHead className="h-9 w-[110px] text-xs">Qty</TableHead>
                <TableHead className="h-9 w-[130px] text-xs">{priceLabel}</TableHead>
                <TableHead className="h-9 w-[110px] text-xs">Discount</TableHead>
                <TableHead className="h-9 w-[110px] text-xs">Tax</TableHead>
                <TableHead className="h-9 w-[120px] text-right text-xs">Total</TableHead>
                <TableHead className="h-9 w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((line, index) => {
                const quantity = toNumber(line.quantity);
                const available = toNumber(line.availableStock);
                const short = mode === "sale" && quantity > available;

                return (
                  <TableRow key={line.productId}>
                    <TableCell>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate font-medium">{line.name}</span>
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-mono">{line.sku}</span>
                          <Badge
                            variant={short ? "destructive" : "secondary"}
                            className="text-[10px]"
                          >
                            {formatQuantity(line.availableStock)} in stock
                          </Badge>
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.001"
                        min="0"
                        inputMode="decimal"
                        className="h-8 tabular-nums"
                        value={line.quantity}
                        disabled={disabled}
                        aria-invalid={short}
                        aria-label={`Quantity for ${line.name}`}
                        onChange={(event) =>
                          update(index, { quantity: event.target.value })
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.0001"
                        min="0"
                        inputMode="decimal"
                        className="h-8 tabular-nums"
                        value={line.price}
                        disabled={disabled}
                        aria-label={`${priceLabel} for ${line.name}`}
                        onChange={(event) => update(index, { price: event.target.value })}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        inputMode="decimal"
                        className="h-8 tabular-nums"
                        value={line.discount}
                        disabled={disabled}
                        aria-label={`Discount for ${line.name}`}
                        onChange={(event) =>
                          update(index, { discount: event.target.value })
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        inputMode="decimal"
                        className="h-8 tabular-nums"
                        value={line.tax}
                        disabled={disabled}
                        aria-label={`Tax for ${line.name}`}
                        onChange={(event) => update(index, { tax: event.target.value })}
                      />
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatMoney(lineTotal(line), currencySymbol)}
                    </TableCell>
                    <TableCell>
                      {!disabled ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground hover:text-destructive"
                          onClick={() => remove(index)}
                        >
                          <Trash2 className="size-3.5" />
                          <span className="sr-only">Remove {line.name}</span>
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {mode === "sale" &&
      lines.some((line) => toNumber(line.quantity) > toNumber(line.availableStock)) ? (
        <p className="text-sm text-destructive">
          One or more lines exceed the stock on hand. Reduce the quantity or record a
          purchase first.
        </p>
      ) : null}
    </div>
  );
}
