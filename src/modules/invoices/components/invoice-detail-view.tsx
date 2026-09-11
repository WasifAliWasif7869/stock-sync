"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, Plus, Printer, Store } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { useSession } from "@/components/layout/session-context";
import type { InvoiceDocument as InvoiceDocumentData } from "@/modules/invoices/service";
import { InvoiceDocument } from "@/modules/invoices/components/invoice-document";
import { PaymentFormDialog } from "@/modules/payments/components/payment-form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STATUS_OPTIONS = [
  "DRAFT",
  "SENT",
  "PARTIAL",
  "PAID",
  "OVERDUE",
  "CANCELLED",
] as const;

export function InvoiceDetailView({ invoiceId }: { invoiceId: string }) {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [paying, setPaying] = useState(false);

  const query = useQuery({
    queryKey: ["invoice", invoiceId],
    queryFn: () => api.get<InvoiceDocumentData>(`/api/invoices/${invoiceId}`),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["invoice", invoiceId] });
    queryClient.invalidateQueries({ queryKey: ["invoices"] });
    queryClient.invalidateQueries({ queryKey: ["sales"] });
  };

  const updateStatus = useMutation({
    mutationFn: (status: string) => api.patch(`/api/invoices/${invoiceId}`, { status }),
    onSuccess: () => {
      toast.success("Invoice updated");
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-[600px]" />
      </div>
    );
  }

  if (query.error) {
    return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  }

  const data = query.data!;
  const printUrl = `/invoices/${invoiceId}`;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        className="no-print"
        title={`Invoice ${data.invoice.number}`}
        description={data.customer?.name ?? "Walk-in customer"}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/invoices">
                <ArrowLeft className="size-4" />
                Back
              </Link>
            </Button>
            {data.sale ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/sales/${data.sale.id}`}>
                  <Store className="size-4" />
                  Sale {data.sale.number}
                </Link>
              </Button>
            ) : null}
            {can("invoice.update") ? (
              <Select
                value={data.invoice.status}
                onValueChange={(value) => updateStatus.mutate(value)}
              >
                <SelectTrigger
                  size="sm"
                  className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[130px] sm:min-w-0 sm:flex-none"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status.charAt(0) + status.slice(1).toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            <Button variant="outline" size="sm" asChild>
              <a href={printUrl} target="_blank" rel="noreferrer">
                <Download className="size-4" />
                PDF
              </a>
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="size-4" />
              Print
            </Button>
            {can("payment.create") && Number(data.invoice.dueAmount) > 0 ? (
              <Button size="sm" onClick={() => setPaying(true)}>
                <Plus className="size-4" />
                Record payment
              </Button>
            ) : null}
          </div>
        }
      />

      <Card className="overflow-hidden p-0 print:border-0 print:shadow-none">
        <CardContent className="p-0">
          <InvoiceDocument data={data} />
        </CardContent>
      </Card>

      <PaymentFormDialog
        open={paying}
        onOpenChange={setPaying}
        direction="INCOMING"
        customerId={data.customer?.id}
        invoiceId={data.invoice.id}
        saleId={data.sale?.id}
        defaultAmount={data.invoice.dueAmount}
        onSaved={invalidate}
      />
    </div>
  );
}
