"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PaymentMethod } from "@prisma/client";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { formatMoney, formatPercent, toDateInput, toNumber } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import { useDefaultDocumentBranch } from "@/components/layout/branch-context";
import { BranchSelect } from "@/components/shared/branch-select";
import { PartyCombobox } from "@/components/shared/party-combobox";
import {
  DocumentItemsEditor,
  lineTotal,
  type DocumentLine,
} from "@/components/shared/document-items-editor";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export function SaleFormView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { can, currencySymbol } = useSession();

  const [customerId, setCustomerId] = useState<string | null>(
    searchParams.get("customerId"),
  );
  const defaultBranch = useDefaultDocumentBranch();
  const [branchId, setBranchId] = useState<string | null>(null);
  const [date, setDate] = useState(toDateInput(new Date()));
  const [lines, setLines] = useState<DocumentLine[]>([]);
  const [discount, setDiscount] = useState("0");
  const [tax, setTax] = useState("0");
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [paymentReference, setPaymentReference] = useState("");
  const [createInvoice, setCreateInvoice] = useState(can("invoice.create"));
  const [dueDays, setDueDays] = useState("14");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const totals = useMemo(() => {
    const subtotal = lines.reduce((sum, line) => sum + lineTotal(line), 0);
    const total = subtotal - toNumber(discount) + toNumber(tax);
    const paid = toNumber(paidAmount);
    return { subtotal, total, paid, due: total - paid };
  }, [lines, discount, tax, paidAmount]);

  const overStock = lines.some(
    (line) => toNumber(line.quantity) > toNumber(line.availableStock),
  );

  const save = useMutation({
    mutationFn: () =>
      api.post<{ id: string; number: string }>("/api/sales", {
        customerId,
        branchId: branchId ?? defaultBranch ?? null,
        date: new Date(date).toISOString(),
        status: "COMPLETED",
        items: lines.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
          unitPrice: line.price,
          discount: line.discount,
          tax: line.tax,
        })),
        discount,
        tax,
        paidAmount,
        paymentMethod,
        paymentReference: paymentReference || null,
        createInvoice,
        dueDays: Number(dueDays) || 0,
        notes: notes || null,
      }),
    onSuccess: (sale) => {
      toast.success(`Sale ${sale.number} recorded`);
      queryClient.invalidateQueries({ queryKey: ["sales"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      router.push(`/dashboard/sales/${sale.id}`);
    },
    onError: (mutationError) => {
      setError(mutationError.message);
      toast.error(mutationError.message);
    },
  });

  const submit = () => {
    setError(null);
    if (lines.length === 0) return setError("Add at least one product.");
    if (lines.some((line) => toNumber(line.quantity) <= 0)) {
      return setError("Every line needs a quantity greater than zero.");
    }
    if (overStock) return setError("One or more lines exceed the stock on hand.");
    if (totals.total < 0) return setError("The total cannot be negative.");
    if (totals.paid > totals.total) {
      return setError("The paid amount is more than the sale total.");
    }
    save.mutate();
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="New sale"
        description="Completing a sale reduces stock, snapshots cost for profit, raises the invoice and records payment."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/sales">
                <ArrowLeft className="size-4" />
                Back
              </Link>
            </Button>
            <Button size="sm" onClick={submit} disabled={save.isPending}>
              {save.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Record sale
            </Button>
          </div>
        }
      />

      {error ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customer, branch & date</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>Customer</FieldLabel>
                <PartyCombobox
                  kind="customer"
                  value={customerId}
                  onChange={setCustomerId}
                />
                <FieldDescription>Leave empty for a walk-in cash sale.</FieldDescription>
              </Field>
              <BranchSelect
                id="sale-branch"
                value={branchId ?? defaultBranch ?? null}
                onChange={setBranchId}
                description="Stock is taken from this branch."
              />
              <Field>
                <FieldLabel htmlFor="sale-date">Date</FieldLabel>
                <Input
                  id="sale-date"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Items</CardTitle>
            </CardHeader>
            <CardContent>
              <DocumentItemsEditor mode="sale" lines={lines} onChange={setLines} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                rows={3}
                placeholder="Delivery instructions, warranty notes…"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Row
                label="Subtotal"
                value={formatMoney(totals.subtotal, currencySymbol)}
              />

              <Field>
                <FieldLabel htmlFor="sale-discount">Order discount</FieldLabel>
                <Input
                  id="sale-discount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={discount}
                  onChange={(event) => setDiscount(event.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="sale-tax">Tax</FieldLabel>
                <Input
                  id="sale-tax"
                  type="number"
                  step="0.01"
                  min="0"
                  value={tax}
                  onChange={(event) => setTax(event.target.value)}
                />
              </Field>

              <Separator />
              <Row
                label="Total"
                value={formatMoney(totals.total, currencySymbol)}
                emphasis
              />
              {totals.total > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Discount is{" "}
                  {formatPercent((toNumber(discount) / totals.subtotal) * 100 || 0)} of
                  the subtotal.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Field>
                <FieldLabel htmlFor="sale-paid">Paid now</FieldLabel>
                <Input
                  id="sale-paid"
                  type="number"
                  step="0.01"
                  min="0"
                  value={paidAmount}
                  onChange={(event) => setPaidAmount(event.target.value)}
                />
                <FieldDescription>
                  <button
                    type="button"
                    className="underline underline-offset-2"
                    onClick={() => setPaidAmount(totals.total.toFixed(2))}
                  >
                    Pay in full
                  </button>
                </FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="sale-method">Method</FieldLabel>
                <Select
                  value={paymentMethod}
                  onValueChange={(value) => setPaymentMethod(value as PaymentMethod)}
                >
                  <SelectTrigger id="sale-method">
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
              </Field>

              <Field>
                <FieldLabel htmlFor="sale-ref">Payment reference</FieldLabel>
                <Input
                  id="sale-ref"
                  value={paymentReference}
                  onChange={(event) => setPaymentReference(event.target.value)}
                  placeholder="Optional"
                />
              </Field>

              <Separator />
              <Row
                label="Balance due"
                value={formatMoney(totals.due, currencySymbol)}
                emphasis
              />
            </CardContent>
          </Card>

          {can("invoice.create") ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Invoice</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Field orientation="horizontal">
                  <Switch
                    id="sale-invoice"
                    checked={createInvoice}
                    onCheckedChange={setCreateInvoice}
                  />
                  <FieldLabel htmlFor="sale-invoice" className="font-normal">
                    Create an invoice for this sale
                  </FieldLabel>
                </Field>

                {createInvoice ? (
                  <Field>
                    <FieldLabel htmlFor="sale-due-days">Payment terms (days)</FieldLabel>
                    <Input
                      id="sale-due-days"
                      type="number"
                      min="0"
                      max="365"
                      value={dueDays}
                      onChange={(event) => setDueDays(event.target.value)}
                    />
                  </Field>
                ) : null}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className={emphasis ? "font-medium" : "text-muted-foreground"}>{label}</span>
      <span
        className={emphasis ? "text-base font-semibold tabular-nums" : "tabular-nums"}
      >
        {value}
      </span>
    </div>
  );
}
