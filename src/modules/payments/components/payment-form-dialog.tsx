"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PaymentMethod } from "@prisma/client";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { toDateInput } from "@/lib/format";
import {
  paymentSchema,
  type PaymentFormValues,
  type PaymentInput,
} from "@/modules/payments/schemas";
import { PartyCombobox } from "@/components/shared/party-combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface PaymentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  direction?: "INCOMING" | "OUTGOING";
  lockDirection?: boolean;
  customerId?: string;
  vendorId?: string;
  saleId?: string;
  purchaseId?: string;
  invoiceId?: string;
  defaultAmount?: string;
  onSaved?: () => void;
}

export function PaymentFormDialog({
  open,
  onOpenChange,
  direction = "INCOMING",
  lockDirection = false,
  customerId,
  vendorId,
  saleId,
  purchaseId,
  invoiceId,
  defaultAmount,
  onSaved,
}: PaymentFormDialogProps) {
  const queryClient = useQueryClient();

  const form = useForm<PaymentFormValues, unknown, PaymentInput>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      direction,
      amount: defaultAmount ?? "",
      method: PaymentMethod.CASH,
      date: toDateInput(new Date()),
      reference: "",
      notes: "",
      customerId: customerId ?? null,
      vendorId: vendorId ?? null,
      saleId: saleId ?? null,
      purchaseId: purchaseId ?? null,
      invoiceId: invoiceId ?? null,
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      direction,
      amount: defaultAmount ?? "",
      method: PaymentMethod.CASH,
      date: toDateInput(new Date()),
      reference: "",
      notes: "",
      customerId: customerId ?? null,
      vendorId: vendorId ?? null,
      saleId: saleId ?? null,
      purchaseId: purchaseId ?? null,
      invoiceId: invoiceId ?? null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    open,
    direction,
    customerId,
    vendorId,
    saleId,
    purchaseId,
    invoiceId,
    defaultAmount,
  ]);

  const save = useMutation({
    mutationFn: (values: PaymentInput) => api.post("/api/payments", values),
    onSuccess: () => {
      toast.success("Payment recorded");
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["sales"] });
      queryClient.invalidateQueries({ queryKey: ["purchases"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onSaved?.();
      onOpenChange(false);
    },
    onError: (error) => toast.error(error.message),
  });

  const currentDirection = form.watch("direction");
  const locked = Boolean(saleId || purchaseId || invoiceId || lockDirection);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>
            Payments update the related sale, purchase and invoice balances automatically.
          </DialogDescription>
        </DialogHeader>

        <form
          id="payment-form"
          className="grid gap-4"
          onSubmit={form.handleSubmit((values) => save.mutate(values))}
          noValidate
        >
          {!locked ? (
            <Controller
              control={form.control}
              name="direction"
              render={({ field }) => (
                <Tabs
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(value);
                    form.setValue("customerId", null);
                    form.setValue("vendorId", null);
                  }}
                >
                  <TabsList className="w-full">
                    <TabsTrigger value="INCOMING" className="flex-1">
                      Money in (customer)
                    </TabsTrigger>
                    <TabsTrigger value="OUTGOING" className="flex-1">
                      Money out (vendor)
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
            />
          ) : null}

          {!locked ? (
            currentDirection === "INCOMING" ? (
              <Field>
                <FieldLabel>Customer</FieldLabel>
                <Controller
                  control={form.control}
                  name="customerId"
                  render={({ field }) => (
                    <PartyCombobox
                      kind="customer"
                      value={field.value ?? null}
                      onChange={field.onChange}
                    />
                  )}
                />
                <FieldError errors={[form.formState.errors.customerId]} />
              </Field>
            ) : (
              <Field>
                <FieldLabel>Vendor</FieldLabel>
                <Controller
                  control={form.control}
                  name="vendorId"
                  render={({ field }) => (
                    <PartyCombobox
                      kind="vendor"
                      value={field.value ?? null}
                      onChange={field.onChange}
                    />
                  )}
                />
                <FieldError errors={[form.formState.errors.customerId]} />
              </Field>
            )
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="payment-amount">Amount</FieldLabel>
              <Input
                id="payment-amount"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                autoFocus
                {...form.register("amount")}
              />
              <FieldError errors={[form.formState.errors.amount]} />
            </Field>

            <Field>
              <FieldLabel htmlFor="payment-date">Date</FieldLabel>
              <Input id="payment-date" type="date" {...form.register("date")} />
              <FieldError errors={[form.formState.errors.date]} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="payment-method">Method</FieldLabel>
              <Controller
                control={form.control}
                name="method"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="payment-method">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.values(PaymentMethod).map((method) => (
                        <SelectItem key={method} value={method}>
                          {method.charAt(0) + method.slice(1).toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="payment-reference">Reference</FieldLabel>
              <Input
                id="payment-reference"
                placeholder="Cheque no., transfer id…"
                {...form.register("reference")}
              />
            </Field>
          </div>

          <Field>
            <FieldLabel htmlFor="payment-notes">Notes</FieldLabel>
            <Textarea id="payment-notes" rows={2} {...form.register("notes")} />
          </Field>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="payment-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Record payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
