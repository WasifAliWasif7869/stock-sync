"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ban, Plus, Printer, Wallet } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { formatDate, formatMoney, formatQuantity } from "@/lib/format";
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

interface PurchaseDetail {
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
  notes: string | null;
  vendor: { id: string; name: string; company: string | null; phone: string | null };
  createdBy: { id: string; name: string } | null;
  items: {
    id: string;
    quantity: string;
    unitCost: string;
    discount: string;
    tax: string;
    total: string;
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

export function PurchaseDetailView({ purchaseId }: { purchaseId: string }) {
  const queryClient = useQueryClient();
  const { can, currencySymbol } = useSession();
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const query = useQuery({
    queryKey: ["purchase", purchaseId],
    queryFn: () => api.get<PurchaseDetail>(`/api/purchases/${purchaseId}`),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["purchase", purchaseId] });
    queryClient.invalidateQueries({ queryKey: ["purchases"] });
    queryClient.invalidateQueries({ queryKey: ["inventory"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  const cancel = useMutation({
    mutationFn: () => api.post(`/api/purchases/${purchaseId}/cancel`),
    onSuccess: () => {
      toast.success("Purchase cancelled and stock reversed");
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

  const purchase = query.data!;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={`Purchase ${purchase.number}`}
        description={`${formatDate(purchase.date)} · ${purchase.vendor.name}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/purchases">
                <ArrowLeft className="size-4" />
                Back
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="no-print"
              onClick={() => window.print()}
            >
              <Printer className="size-4" />
              Print
            </Button>
            {can("payment.create") &&
            purchase.status === "COMPLETED" &&
            Number(purchase.dueAmount) > 0 ? (
              <Button size="sm" onClick={() => setPaying(true)}>
                <Plus className="size-4" />
                Record payment
              </Button>
            ) : null}
            {can("purchase.delete") && purchase.status !== "CANCELLED" ? (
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
              <Badge variant={STATUS_VARIANT[purchase.status]}>
                {purchase.status.toLowerCase()}
              </Badge>
              <Badge variant={PAYMENT_VARIANT[purchase.paymentStatus]}>
                {purchase.paymentStatus.toLowerCase()}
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
                    <TableHead className="h-9 text-right text-xs">Unit cost</TableHead>
                    <TableHead className="h-9 text-right text-xs">Discount</TableHead>
                    <TableHead className="h-9 text-right text-xs">Tax</TableHead>
                    <TableHead className="h-9 text-right text-xs">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchase.items.map((item) => (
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
                        {formatMoney(item.unitCost, currencySymbol)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatMoney(item.discount, currencySymbol)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatMoney(item.tax, currencySymbol)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatMoney(item.total, currencySymbol)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {purchase.notes ? (
              <div className="px-6 pt-4">
                <p className="text-xs font-medium text-muted-foreground">Notes</p>
                <p className="mt-1 text-sm">{purchase.notes}</p>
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
              <Row
                label="Subtotal"
                value={formatMoney(purchase.subtotal, currencySymbol)}
              />
              <Row
                label="Discount"
                value={formatMoney(purchase.discount, currencySymbol)}
              />
              <Row label="Tax" value={formatMoney(purchase.tax, currencySymbol)} />
              <Separator />
              <Row
                label="Total"
                value={formatMoney(purchase.total, currencySymbol)}
                emphasis
              />
              <Row
                label="Paid"
                value={formatMoney(purchase.paidAmount, currencySymbol)}
              />
              <Row
                label="Balance due"
                value={formatMoney(purchase.dueAmount, currencySymbol)}
                emphasis
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Vendor</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <Link
                href={`/dashboard/vendors/${purchase.vendor.id}`}
                className="font-medium hover:underline"
              >
                {purchase.vendor.name}
              </Link>
              {purchase.vendor.company ? (
                <p className="text-muted-foreground">{purchase.vendor.company}</p>
              ) : null}
              {purchase.vendor.phone ? (
                <p className="text-muted-foreground">{purchase.vendor.phone}</p>
              ) : null}
              {purchase.createdBy ? (
                <p className="pt-2 text-xs text-muted-foreground">
                  Recorded by {purchase.createdBy.name}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payments</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              {purchase.payments.length === 0 ? (
                <EmptyState icon={Wallet} title="No payments recorded" className="py-8" />
              ) : (
                <div className="divide-y">
                  {purchase.payments.map((payment) => (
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
        direction="OUTGOING"
        vendorId={purchase.vendor.id}
        purchaseId={purchase.id}
        defaultAmount={purchase.dueAmount}
        onSaved={invalidate}
      />

      <ConfirmDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={`Cancel purchase ${purchase.number}?`}
        description="The stock this purchase brought in will be removed again and its payments deleted. The record is kept for audit."
        confirmLabel="Cancel purchase"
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
