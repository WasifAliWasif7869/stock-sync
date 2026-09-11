"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PaymentMethod } from "@prisma/client";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { toDateInput } from "@/lib/format";
import {
  expenseSchema,
  type ExpenseFormValues,
  type ExpenseInput,
} from "@/modules/expenses/schemas";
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

export interface ExpenseRecord {
  id: string;
  title: string;
  amount: string;
  method: PaymentMethod;
  date: string;
  description: string | null;
  reference: string | null;
  category: { id: string; name: string; color: string | null } | null;
}

interface ExpenseCategoryOption {
  id: string;
  name: string;
}

interface ExpenseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: ExpenseRecord | null;
  onSaved: () => void;
}

export function ExpenseFormDialog({
  open,
  onOpenChange,
  expense,
  onSaved,
}: ExpenseFormDialogProps) {
  const queryClient = useQueryClient();

  const categories = useQuery({
    queryKey: ["expense-categories"],
    queryFn: () => api.get<{ rows: ExpenseCategoryOption[] }>("/api/expense-categories"),
    staleTime: 60_000,
  });

  const form = useForm<ExpenseFormValues, unknown, ExpenseInput>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      title: "",
      categoryId: null,
      amount: "",
      method: PaymentMethod.CASH,
      date: toDateInput(new Date()),
      description: "",
      reference: "",
      attachmentKey: null,
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset(
      expense
        ? {
            title: expense.title,
            categoryId: expense.category?.id ?? null,
            amount: expense.amount,
            method: expense.method,
            date: toDateInput(expense.date),
            description: expense.description ?? "",
            reference: expense.reference ?? "",
            attachmentKey: null,
          }
        : {
            title: "",
            categoryId: null,
            amount: "",
            method: PaymentMethod.CASH,
            date: toDateInput(new Date()),
            description: "",
            reference: "",
            attachmentKey: null,
          },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expense]);

  const save = useMutation({
    mutationFn: (values: ExpenseInput) =>
      expense
        ? api.patch(`/api/expenses/${expense.id}`, values)
        : api.post("/api/expenses", values),
    onSuccess: () => {
      toast.success(expense ? "Expense updated" : "Expense recorded");
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onSaved();
      onOpenChange(false);
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{expense ? "Edit expense" : "Record expense"}</DialogTitle>
          <DialogDescription>
            Expenses are deducted from gross profit to give your net profit.
          </DialogDescription>
        </DialogHeader>

        <form
          id="expense-form"
          className="grid gap-4"
          onSubmit={form.handleSubmit((values) => save.mutate(values))}
          noValidate
        >
          <Field>
            <FieldLabel htmlFor="expense-title">Title</FieldLabel>
            <Input
              id="expense-title"
              autoFocus
              placeholder="e.g. Shop rent for March"
              {...form.register("title")}
            />
            <FieldError errors={[form.formState.errors.title]} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="expense-category">Category</FieldLabel>
              <Controller
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <Select
                    value={field.value ?? "__none__"}
                    onValueChange={(value) =>
                      field.onChange(value === "__none__" ? null : value)
                    }
                  >
                    <SelectTrigger id="expense-category">
                      <SelectValue placeholder="Uncategorised" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Uncategorised</SelectItem>
                      {(categories.data?.rows ?? []).map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="expense-amount">Amount</FieldLabel>
              <Input
                id="expense-amount"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                {...form.register("amount")}
              />
              <FieldError errors={[form.formState.errors.amount]} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="expense-method">Paid with</FieldLabel>
              <Controller
                control={form.control}
                name="method"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="expense-method">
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
              <FieldLabel htmlFor="expense-date">Date</FieldLabel>
              <Input id="expense-date" type="date" {...form.register("date")} />
              <FieldError errors={[form.formState.errors.date]} />
            </Field>
          </div>

          <Field>
            <FieldLabel htmlFor="expense-reference">Reference</FieldLabel>
            <Input
              id="expense-reference"
              placeholder="Bill number, cheque number…"
              {...form.register("reference")}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="expense-description">Description</FieldLabel>
            <Textarea
              id="expense-description"
              rows={2}
              {...form.register("description")}
            />
          </Field>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="expense-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {expense ? "Save changes" : "Record expense"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
