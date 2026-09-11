"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Archive,
  ChevronDown,
  Eye,
  EyeOff,
  FolderTree,
  Loader2,
  Power,
  PowerOff,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { useSession } from "@/components/layout/session-context";
import { CategoryCombobox } from "@/modules/categories/components/category-combobox";
import type { BulkAction } from "@/modules/products/schemas";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ProductBulkBarProps {
  ids: string[];
  onDone: () => void;
  onClear: () => void;
}

export function ProductBulkBar({ ids, onDone, onClear }: ProductBulkBarProps) {
  const { can } = useSession();
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [priceField, setPriceField] = useState<"sellingPrice" | "purchaseCost">(
    "sellingPrice",
  );
  const [priceMode, setPriceMode] = useState<
    "set" | "increase_percent" | "decrease_percent"
  >("increase_percent");
  const [priceValue, setPriceValue] = useState("");

  const run = useMutation({
    mutationFn: (action: BulkAction) =>
      api.post<{ updated: number; action: string }>("/api/products/bulk", action),
    onSuccess: (result) => {
      toast.success(
        `${result.updated} product${result.updated === 1 ? "" : "s"} updated`,
      );
      setCategoryOpen(false);
      setPriceOpen(false);
      setPriceValue("");
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });

  const apply = (action: BulkAction) => run.mutate(action);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/50 px-3 py-2">
      <span className="text-sm font-medium">{ids.length} selected</span>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          className="h-7"
          disabled={run.isPending}
          onClick={() => apply({ action: "make_public", ids })}
        >
          <Eye className="size-3.5" />
          Public
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="h-7"
          disabled={run.isPending}
          onClick={() => apply({ action: "make_private", ids })}
        >
          <EyeOff className="size-3.5" />
          Private
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline" className="h-7" disabled={run.isPending}>
              {run.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
              More actions
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52">
            <DropdownMenuLabel>Status</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => apply({ action: "activate", ids })}>
              <Power className="size-4" />
              Activate
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => apply({ action: "deactivate", ids })}>
              <PowerOff className="size-4" />
              Deactivate
            </DropdownMenuItem>
            {can("product.delete") ? (
              <DropdownMenuItem onSelect={() => apply({ action: "archive", ids })}>
                <Archive className="size-4" />
                Archive
              </DropdownMenuItem>
            ) : null}

            <DropdownMenuSeparator />
            <DropdownMenuLabel>Attributes</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => setCategoryOpen(true)}>
              <FolderTree className="size-4" />
              Change category
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setPriceOpen(true)}>
              <Tag className="size-4" />
              Adjust price
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button size="sm" variant="ghost" className="h-7" onClick={onClear}>
          <X className="size-3.5" />
          Clear
        </Button>
      </div>

      <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change category</DialogTitle>
            <DialogDescription>
              Move {ids.length} product{ids.length === 1 ? "" : "s"} to a different
              category.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel>Category</FieldLabel>
            <CategoryCombobox value={categoryId} onChange={setCategoryId} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCategoryOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={run.isPending}
              onClick={() => apply({ action: "change_category", ids, categoryId })}
            >
              {run.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={priceOpen} onOpenChange={setPriceOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust price</DialogTitle>
            <DialogDescription>
              Applies to {ids.length} selected product{ids.length === 1 ? "" : "s"}.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <Field>
              <FieldLabel>Field</FieldLabel>
              <Select
                value={priceField}
                onValueChange={(value) =>
                  setPriceField(value as "sellingPrice" | "purchaseCost")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sellingPrice">Selling price</SelectItem>
                  {can("product.cost") ? (
                    <SelectItem value="purchaseCost">Purchase cost</SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel>Change</FieldLabel>
              <Select
                value={priceMode}
                onValueChange={(value) =>
                  setPriceMode(value as "set" | "increase_percent" | "decrease_percent")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="increase_percent">Increase by %</SelectItem>
                  <SelectItem value="decrease_percent">Decrease by %</SelectItem>
                  <SelectItem value="set">Set to a fixed amount</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="bulk-price-value">
                {priceMode === "set" ? "Amount" : "Percentage"}
              </FieldLabel>
              <Input
                id="bulk-price-value"
                type="number"
                step="any"
                min="0"
                value={priceValue}
                onChange={(event) => setPriceValue(event.target.value)}
                placeholder={priceMode === "set" ? "0.00" : "10"}
              />
            </Field>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPriceOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={run.isPending || priceValue === ""}
              onClick={() =>
                apply({
                  action: "adjust_price",
                  ids,
                  field: priceField,
                  mode: priceMode,
                  value: priceValue,
                })
              }
            >
              {run.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
