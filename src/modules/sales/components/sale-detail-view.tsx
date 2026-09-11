"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ban, FileText, Plus, Wallet } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import {
  formatDate,
  formatMoney,
  formatPercent,
  formatQuantity,
  toNumber,
} from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import { PaymentFormDialog } from "@/modules/payments/components/payment-form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface SaleDetail {
  id: string;
  number: string;
  date: string;
  status: "DRAFT" | "COMPLETED" | "CANCELLED";
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
  paidAmount: string;
  dueAmount: string;
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
  cogs: string;
  grossProfit: string;
  notes: string | null;
  customer: {
    id: string;
    name: string;
    company: string | null;
    phone: string | null;
  } | null;
  createdBy: { id: string; name: string } | null;
  invoice: { id: string; number: string; status: string; dueDate: string | null } | null;
  items: {
    id: string;
    quantity: string;
    unitPrice: string;
    unitCost: string;
    discount: string;
    tax: string;
    total: string;
    costTotal: string;
    product: { id: string; name: string; sku: string; unit: string };
  }[];
  payments: {
    id: string;
    number: string;
    amount: string;
    method: string;
    reference: string | null;
    date: string;
  }[];
}

const PAYMENT_VARIANT = {
  PAID: "success",
  PARTIAL: "warning",
  UNPAID: "destructive",
} as const;

const STATUS_VARIANT = {
  COMPLETED: "success",
  DRAFT: "outline",
  CANCELLED: "secondary",
} as const;

export function SaleDetailView({ saleId }: { saleId: string }) {
  const queryClient = useQueryClient();
  const { can, currencySymbol } = useSession();
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const canSeeProfit = can("report.financial");

  const query = useQuery({
    queryKey: ["sale", saleId],
    queryFn: () => api.get<SaleDetail>(`/api/sales/${saleId}`),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["sale", saleId] });
    queryClient.invalidateQueries({ queryKey: ["sales"] });
    queryClient.invalidateQueries({ queryKey: ["inventory"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["invoices"] });
  };

  const cancel = useMutation({
    mutationFn: () => api.post(`/api/sales/${saleId}/cancel`),
    onSuccess: () => {
      toast.success("Sale cancelled and stock returned");
      setCancelling(false);
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (query.error) {
    return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  }

  const sale = query.data!;
  const margin =
    toNumber(sale.total) > 0
      ? (toNumber(sale.grossProfit) / toNumber(sale.total)) * 100
      : 0;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={`Sale ${sale.number}`}
        description={`${formatDate(sale.date)} · ${sale.customer?.name ?? "Walk-in customer"}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/sales">
                <ArrowLeft className="size-4" />
                Back
              </Link>
            </Button>
            {sale.invoice ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/invoices/${sale.invoice.id}`}>
                  <FileText className="size-4" />
                  Invoice {sale.invoice.number}
                </Link>
              </Button>
            ) : null}
            {can("payment.create") &&
            sale.status === "COMPLETED" &&
            Number(sale.dueAmount) > 0 ? (
              <Button size="sm" onClick={() => setPaying(true)}>
                <Plus className="size-4" />
                Record payment
              </Button>
            ) : null}
            {can("sale.delete") && sale.status !== "CANCELLED" ? (
              <Button variant="outline" size="sm" onClick={() => setCancelling(true)}>
                <Ban className="size-4" />
                Cancel
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Items</CardTitle>
            <div className="flex gap-2">
              <Badge variant={STATUS_VARIANT[sale.status]}>
                {sale.status.toLowerCase()}
              </Badge>
              <Badge variant={PAYMENT_VARIANT[sale.paymentStatus]}>
                {sale.paymentStatus.toLowerCase()}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="px-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="h-9 text-xs">Product</TableHead>
                    <TableHead className="h-9 text-right text-xs">Qty</TableHead>
                    <TableHead className="h-9 text-right text-xs">Unit price</TableHead>
                    {canSeeProfit ? (
                      <TableHead className="h-9 text-right text-xs">Unit cost</TableHead>
                    ) : null}
                    <TableHead className="h-9 text-right text-xs">Discount</TableHead>
                    <TableHead className="h-9 text-right text-xs">Total</TableHead>
                    {canSeeProfit ? (
                      <TableHead className="h-9 text-right text-xs">Profit</TableHead>
                    ) : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sale.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex min-w-0 flex-col">
                          <Link
                            href={`/dashboard/products/${item.product.id}`}
                            className="truncate font-medium hover:underline"
                          >
                            {item.product.name}
                          </Link>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {item.product.sku}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatQuantity(item.quantity)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(item.unitPrice, currencySymbol)}
                      </TableCell>
                      {canSeeProfit ? (
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {formatMoney(item.unitCost, currencySymbol)}
                        </TableCell>
                      ) : null}
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatMoney(item.discount, currencySymbol)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatMoney(item.total, currencySymbol)}
                      </TableCell>
                      {canSeeProfit ? (
                        <TableCell className="text-right tabular-nums text-emerald-500">
                          {formatMoney(
                            toNumber(item.total) - toNumber(item.costTotal),
                            currencySymbol,
                          )}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {sale.notes ? (
              <div className="px-6 pt-4">
                <p className="text-xs font-medium text-muted-foreground">Notes</p>
                <p className="mt-1 text-sm">{sale.notes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Subtotal" value={formatMoney(sale.subtotal, currencySymbol)} />
              <Row label="Discount" value={formatMoney(sale.discount, currencySymbol)} />
              <Row label="Tax" value={formatMoney(sale.tax, currencySymbol)} />
              <Separator />
              <Row
                label="Total"
                value={formatMoney(sale.total, currencySymbol)}
                emphasis
              />
              <Row label="Paid" value={formatMoney(sale.paidAmount, currencySymbol)} />
              <Row
                label="Balance due"
                value={formatMoney(sale.dueAmount, currencySymbol)}
                emphasis
              />

              {canSeeProfit ? (
                <>
                  <Separator />
                  <Row
                    label="Cost of goods"
                    value={formatMoney(sale.cogs, currencySymbol)}
                  />
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Gross profit</span>
                    <span className="text-base font-semibold tabular-nums text-emerald-500">
                      {formatMoney(sale.grossProfit, currencySymbol)}
                    </span>
                  </div>
                  <p className="text-right text-xs text-muted-foreground">
                    {formatPercent(margin)} margin
                  </p>
                </>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {sale.customer ? (
                <>
                  <Link
                    href={`/dashboard/customers/${sale.customer.id}`}
                    className="font-medium hover:underline"
                  >
                    {sale.customer.name}
                  </Link>
                  {sale.customer.company ? (
                    <p className="text-muted-foreground">{sale.customer.company}</p>
                  ) : null}
                  {sale.customer.phone ? (
                    <p className="text-muted-foreground">{sale.customer.phone}</p>
                  ) : null}
                </>
              ) : (
                <p className="text-muted-foreground">Walk-in customer</p>
              )}
              {sale.createdBy ? (
                <p className="pt-2 text-xs text-muted-foreground">
                  Sold by {sale.createdBy.name}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payments</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              {sale.payments.length === 0 ? (
                <EmptyState icon={Wallet} title="No payments recorded" className="py-8" />
              ) : (
                <div className="divide-y">
                  {sale.payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center justify-between gap-3 px-6 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs">{payment.number}</p>
                        <p className="text-xs capitalize text-muted-foreground">
                          {payment.method.toLowerCase()} · {formatDate(payment.date)}
                        </p>
                      </div>
                      <span className="font-medium tabular-nums">
                        {formatMoney(payment.amount, currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <PaymentFormDialog
        open={paying}
        onOpenChange={setPaying}
        direction="INCOMING"
        customerId={sale.customer?.id}
        saleId={sale.id}
        invoiceId={sale.invoice?.id}
        defaultAmount={sale.dueAmount}
        onSaved={invalidate}
      />

      <ConfirmDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={`Cancel sale ${sale.number}?`}
        description="Stock goes back into inventory, payments are deleted and the invoice is cancelled. The record is kept for audit."
        confirmLabel="Cancel sale"
        destructive
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate()}
      />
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
    <div className="flex items-center justify-between">
      <span className={emphasis ? "font-medium" : "text-muted-foreground"}>{label}</span>
      <span
        className={emphasis ? "text-base font-semibold tabular-nums" : "tabular-nums"}
      >
        {value}
      </span>
    </div>
  );
}
