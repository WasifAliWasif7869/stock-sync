"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { StockMovementType } from "@prisma/client";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import {
  ADJUSTMENT_TYPES,
  stockAdjustmentSchema,
  type StockAdjustmentFormValues,
  type StockAdjustmentInput,
} from "@/modules/inventory/schemas";
import { MOVEMENT_TYPE_LABELS } from "@/modules/inventory/components/movement-type-badge";
import { ProductCombobox } from "@/modules/products/components/product-combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface StockAdjustDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId?: string | null;
  productName?: string | null;
}

export function StockAdjustDialog({
  open,
  onOpenChange,
  productId,
  productName,
}: StockAdjustDialogProps) {
  const queryClient = useQueryClient();

  const form = useForm<StockAdjustmentFormValues, unknown, StockAdjustmentInput>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: {
      productId: productId ?? "",
      type: StockMovementType.MANUAL_IN,
      quantity: "",
      reason: "",
      unitCost: "",
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        productId: productId ?? "",
        type: StockMovementType.MANUAL_IN,
        quantity: "",
        reason: "",
        unitCost: "",
      });
    }
  }, [open, productId, form]);

  const submit = useMutation({
    mutationFn: (values: StockAdjustmentInput) =>
      api.post("/api/inventory/adjust", values),
    onSuccess: () => {
      toast.success("Stock adjusted");
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["movements"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-widgets"] });
      onOpenChange(false);
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Adjust stock</DialogTitle>
          <DialogDescription>
            {productName
              ? `Records a movement against ${productName}.`
              : "Every adjustment is recorded as a stock movement with your name against it."}
          </DialogDescription>
        </DialogHeader>

        <form
          id="stock-adjust-form"
          className="grid gap-4"
          onSubmit={form.handleSubmit((values) => submit.mutate(values))}
          noValidate
        >
          {productId ? null : (
            <Field>
              <FieldLabel>Product</FieldLabel>
              <Controller
                control={form.control}
                name="productId"
                render={({ field }) => (
                  <ProductCombobox
                    value={field.value}
                    onSelect={(product) => field.onChange(product.id)}
                    includeInactive
                  />
                )}
              />
              <FieldError errors={[form.formState.errors.productId]} />
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="adjust-type">Movement type</FieldLabel>
              <Controller
                control={form.control}
                name="type"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="adjust-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ADJUSTMENT_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {MOVEMENT_TYPE_LABELS[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="adjust-quantity">Quantity</FieldLabel>
              <Input
                id="adjust-quantity"
                type="number"
                step="0.001"
                min="0"
                inputMode="decimal"
                {...form.register("quantity")}
              />
              <FieldError errors={[form.formState.errors.quantity]} />
            </Field>
          </div>

          <Field>
            <FieldLabel htmlFor="adjust-cost">Unit cost</FieldLabel>
            <Input
              id="adjust-cost"
              type="number"
              step="0.0001"
              min="0"
              inputMode="decimal"
              placeholder="Defaults to the product's purchase cost"
              {...form.register("unitCost")}
            />
            <FieldDescription>
              Stored on the movement so valuation history stays accurate.
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="adjust-reason">Reason</FieldLabel>
            <Textarea
              id="adjust-reason"
              rows={2}
              placeholder="e.g. Damaged in transit, supplier short-shipped"
              {...form.register("reason")}
            />
          </Field>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="stock-adjust-form" disabled={submit.isPending}>
            {submit.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Record adjustment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
