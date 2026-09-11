"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  HandCoins,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShoppingCart,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatCompactMoney, formatDate, formatMoney } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import type { LedgerEntry } from "@/modules/vendors/service";
import { PaymentFormDialog } from "@/modules/payments/components/payment-form-dialog";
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

interface VendorDetail {
  vendor: {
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
    totalPurchased: string;
    totalPaid: string;
    outstanding: string;
    purchaseCount: number;
    paymentCount: number;
  };
  purchases: {
    id: string;
    number: string;
    date: string;
    status: string;
    total: string;
    paidAmount: string;
    dueAmount: string;
    paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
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
  ledger: LedgerEntry[];
}

const PAYMENT_VARIANT = {
  PAID: "success",
  PARTIAL: "warning",
  UNPAID: "destructive",
} as const;

export function VendorDetailView({ vendorId }: { vendorId: string }) {
  const queryClient = useQueryClient();
  const { can, currencySymbol } = useSession();
  const [editing, setEditing] = useState(false);
  const [paying, setPaying] = useState(false);

  const query = useQuery({
    queryKey: ["vendor", vendorId],
    queryFn: () => api.get<VendorDetail>(`/api/vendors/${vendorId}`),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["vendor", vendorId] });
    queryClient.invalidateQueries({ queryKey: ["vendors"] });
    queryClient.invalidateQueries({ queryKey: ["payments"] });
  };

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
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
        title={data.vendor.name}
        description={data.vendor.company ?? "Vendor"}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/vendors">
                <ArrowLeft className="size-4" />
                Back
              </Link>
            </Button>
            {can("vendor.manage") ? (
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="size-4" />
                Edit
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

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Total purchased"
          value={formatCompactMoney(data.summary.totalPurchased, currencySymbol)}
          hint={`${data.summary.purchaseCount} purchases`}
          icon={ShoppingCart}
        />
        <StatCard
          label="Total paid"
          value={formatCompactMoney(data.summary.totalPaid, currencySymbol)}
          hint={`${data.summary.paymentCount} payments`}
          icon={Wallet}
        />
        <StatCard
          label="Outstanding"
          value={formatCompactMoney(data.summary.outstanding, currencySymbol)}
          hint="payable to this vendor"
          icon={HandCoins}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Contact</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <Badge variant={data.vendor.isActive ? "success" : "outline"}>
                {data.vendor.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
            {data.vendor.phone ? (
              <p className="flex items-center gap-2">
                <Phone className="size-3.5 shrink-0 text-muted-foreground" />
                {data.vendor.phone}
              </p>
            ) : null}
            {data.vendor.email ? (
              <p className="flex items-center gap-2">
                <Mail className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{data.vendor.email}</span>
              </p>
            ) : null}
            {data.vendor.address ? (
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span>{data.vendor.address}</span>
              </p>
            ) : null}
            {Number(data.vendor.openingBalance) !== 0 ? (
              <p className="text-muted-foreground">
                Opening balance: {formatMoney(data.vendor.openingBalance, currencySymbol)}
              </p>
            ) : null}
            {data.vendor.notes ? (
              <p className="rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
                {data.vendor.notes}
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
                  <TabsTrigger value="purchases">
                    Purchases ({data.purchases.length})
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
                  creditLabel="Billed"
                  debitLabel="Paid"
                />
              </TabsContent>

              <TabsContent value="purchases" className="mt-3">
                {data.purchases.length === 0 ? (
                  <EmptyState
                    icon={ShoppingCart}
                    title="No purchases yet"
                    description="Purchases from this vendor will be listed here."
                  />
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
                        {data.purchases.map((purchase) => (
                          <TableRow key={purchase.id}>
                            <TableCell>
                              <Link
                                href={`/dashboard/purchases/${purchase.id}`}
                                className="font-mono text-xs hover:underline"
                              >
                                {purchase.number}
                              </Link>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {formatDate(purchase.date)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {purchase.itemCount}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatMoney(purchase.total, currencySymbol)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatMoney(purchase.dueAmount, currencySymbol)}
                            </TableCell>
                            <TableCell>
                              <Badge variant={PAYMENT_VARIANT[purchase.paymentStatus]}>
                                {purchase.paymentStatus.toLowerCase()}
                              </Badge>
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
                  <EmptyState
                    icon={Wallet}
                    title="No payments yet"
                    description="Payments made to this vendor will be listed here."
                  />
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
        party={{ ...data.vendor }}
        endpoint="/api/vendors"
        kind="vendor"
        onSaved={invalidate}
      />

      <PaymentFormDialog
        open={paying}
        onOpenChange={setPaying}
        direction="OUTGOING"
        vendorId={vendorId}
        onSaved={invalidate}
      />
    </div>
  );
}
