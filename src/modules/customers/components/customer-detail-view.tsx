"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  FileText,
  HandCoins,
  Mail,
  MapPin,
  Pencil,
  Phone,
  PiggyBank,
  Plus,
  Store,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatCompactMoney, formatDate, formatMoney } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import type { LedgerEntry } from "@/modules/vendors/service";
import { PaymentFormDialog } from "@/modules/payments/components/payment-form-dialog";
import { InvoiceStatusBadge } from "@/modules/invoices/components/invoice-status-badge";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { LedgerTable } from "@/components/shared/ledger-table";
import { PartyFormDialog } from "@/components/shared/party-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { InvoiceStatus } from "@prisma/client";

interface CustomerDetail {
  customer: {
    id: string;
    name: string;
    company: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    notes: string | null;
    isActive: boolean;
    openingBalance: string;
  };
  summary: {
    totalSold: string;
    totalPaid: string;
    outstanding: string;
    grossProfit: string | null;
    saleCount: number;
    paymentCount: number;
    invoiceCount: number;
  };
  sales: {
    id: string;
    number: string;
    date: string;
    status: string;
    total: string;
    dueAmount: string;
    paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
    grossProfit: string | null;
    itemCount: number;
  }[];
  payments: {
    id: string;
    number: string;
    date: string;
    amount: string;
    method: string;
    reference: string | null;
  }[];
  invoices: {
    id: string;
    number: string;
    issueDate: string;
    dueDate: string | null;
    status: InvoiceStatus;
    total: string;
    dueAmount: string;
  }[];
  ledger: LedgerEntry[];
}

const PAYMENT_VARIANT = {
  PAID: "success",
  PARTIAL: "warning",
  UNPAID: "destructive",
} as const;

export function CustomerDetailView({ customerId }: { customerId: string }) {
  const queryClient = useQueryClient();
  const { can, currencySymbol } = useSession();
  const [editing, setEditing] = useState(false);
  const [paying, setPaying] = useState(false);

  const query = useQuery({
    queryKey: ["customer", customerId],
    queryFn: () => api.get<CustomerDetail>(`/api/customers/${customerId}`),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["customer", customerId] });
    queryClient.invalidateQueries({ queryKey: ["customers"] });
    queryClient.invalidateQueries({ queryKey: ["payments"] });
  };

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (query.error) {
    return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  }

  const data = query.data!;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={data.customer.name}
        description={data.customer.company ?? "Customer"}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/customers">
                <ArrowLeft className="size-4" />
                Back
              </Link>
            </Button>
            {can("customer.manage") ? (
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="size-4" />
                Edit
              </Button>
            ) : null}
            {can("sale.create") ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/sales/new?customerId=${customerId}`}>
                  <Store className="size-4" />
                  New sale
                </Link>
              </Button>
            ) : null}
            {can("payment.create") ? (
              <Button size="sm" onClick={() => setPaying(true)}>
                <Plus className="size-4" />
                Record payment
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total sold"
          value={formatCompactMoney(data.summary.totalSold, currencySymbol)}
          hint={`${data.summary.saleCount} sales`}
          icon={Store}
        />
        <StatCard
          label="Received"
          value={formatCompactMoney(data.summary.totalPaid, currencySymbol)}
          hint={`${data.summary.paymentCount} payments`}
          icon={Wallet}
        />
        <StatCard
          label="Outstanding"
          value={formatCompactMoney(data.summary.outstanding, currencySymbol)}
          hint="receivable"
          icon={HandCoins}
        />
        {data.summary.grossProfit !== null ? (
          <StatCard
            label="Gross profit earned"
            value={formatCompactMoney(data.summary.grossProfit, currencySymbol)}
            hint="from this customer"
            icon={PiggyBank}
          />
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Contact</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Badge variant={data.customer.isActive ? "success" : "outline"}>
              {data.customer.isActive ? "Active" : "Inactive"}
            </Badge>
            {data.customer.phone ? (
              <p className="flex items-center gap-2">
                <Phone className="size-3.5 shrink-0 text-muted-foreground" />
                {data.customer.phone}
              </p>
            ) : null}
            {data.customer.email ? (
              <p className="flex items-center gap-2">
                <Mail className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{data.customer.email}</span>
              </p>
            ) : null}
            {data.customer.address ? (
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span>{data.customer.address}</span>
              </p>
            ) : null}
            {Number(data.customer.openingBalance) !== 0 ? (
              <p className="text-muted-foreground">
                Opening balance:{" "}
                {formatMoney(data.customer.openingBalance, currencySymbol)}
              </p>
            ) : null}
            {data.customer.notes ? (
              <p className="rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
                {data.customer.notes}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardContent className="px-0 pt-0">
            <Tabs defaultValue="ledger">
              <div className="px-6 pt-4">
                <TabsList>
                  <TabsTrigger value="ledger">Ledger</TabsTrigger>
                  <TabsTrigger value="sales">Sales ({data.sales.length})</TabsTrigger>
                  <TabsTrigger value="invoices">
                    Invoices ({data.invoices.length})
                  </TabsTrigger>
                  <TabsTrigger value="payments">
                    Payments ({data.payments.length})
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="ledger" className="mt-3">
                <LedgerTable
                  rows={data.ledger}
                  currencySymbol={currencySymbol}
                  creditLabel="Invoiced"
                  debitLabel="Received"
                />
              </TabsContent>

              <TabsContent value="sales" className="mt-3">
                {data.sales.length === 0 ? (
                  <EmptyState icon={Store} title="No sales yet" />
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-muted/40">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="h-9 text-xs">Number</TableHead>
                          <TableHead className="h-9 text-xs">Date</TableHead>
                          <TableHead className="h-9 text-right text-xs">Items</TableHead>
                          <TableHead className="h-9 text-right text-xs">Total</TableHead>
                          <TableHead className="h-9 text-right text-xs">Due</TableHead>
                          <TableHead className="h-9 text-xs">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.sales.map((sale) => (
                          <TableRow key={sale.id}>
                            <TableCell>
                              <Link
                                href={`/dashboard/sales/${sale.id}`}
                                className="font-mono text-xs hover:underline"
                              >
                                {sale.number}
                              </Link>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {formatDate(sale.date)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {sale.itemCount}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatMoney(sale.total, currencySymbol)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatMoney(sale.dueAmount, currencySymbol)}
                            </TableCell>
                            <TableCell>
                              <Badge variant={PAYMENT_VARIANT[sale.paymentStatus]}>
                                {sale.paymentStatus.toLowerCase()}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="invoices" className="mt-3">
                {data.invoices.length === 0 ? (
                  <EmptyState icon={FileText} title="No invoices yet" />
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-muted/40">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="h-9 text-xs">Number</TableHead>
                          <TableHead className="h-9 text-xs">Issued</TableHead>
                          <TableHead className="h-9 text-xs">Due</TableHead>
                          <TableHead className="h-9 text-right text-xs">Total</TableHead>
                          <TableHead className="h-9 text-right text-xs">
                            Balance
                          </TableHead>
                          <TableHead className="h-9 text-xs">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.invoices.map((invoice) => (
                          <TableRow key={invoice.id}>
                            <TableCell>
                              <Link
                                href={`/dashboard/invoices/${invoice.id}`}
                                className="font-mono text-xs hover:underline"
                              >
                                {invoice.number}
                              </Link>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {formatDate(invoice.issueDate)}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {formatDate(invoice.dueDate)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatMoney(invoice.total, currencySymbol)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatMoney(invoice.dueAmount, currencySymbol)}
                            </TableCell>
                            <TableCell>
                              <InvoiceStatusBadge status={invoice.status} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="payments" className="mt-3">
                {data.payments.length === 0 ? (
                  <EmptyState icon={Wallet} title="No payments yet" />
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-muted/40">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="h-9 text-xs">Number</TableHead>
                          <TableHead className="h-9 text-xs">Date</TableHead>
                          <TableHead className="h-9 text-xs">Method</TableHead>
                          <TableHead className="h-9 text-xs">Reference</TableHead>
                          <TableHead className="h-9 text-right text-xs">Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.payments.map((payment) => (
                          <TableRow key={payment.id}>
                            <TableCell className="font-mono text-xs">
                              {payment.number}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {formatDate(payment.date)}
                            </TableCell>
                            <TableCell className="capitalize">
                              {payment.method.toLowerCase()}
                            </TableCell>
                            <TableCell className="max-w-48 truncate text-muted-foreground">
                              {payment.reference ?? "—"}
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums">
                              {formatMoney(payment.amount, currencySymbol)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <PartyFormDialog
        open={editing}
        onOpenChange={setEditing}
        party={{ ...data.customer }}
        endpoint="/api/customers"
        kind="customer"
        onSaved={invalidate}
      />

      <PaymentFormDialog
        open={paying}
        onOpenChange={setPaying}
        direction="INCOMING"
        customerId={customerId}
        onSaved={invalidate}
      />
    </div>
  );
}
