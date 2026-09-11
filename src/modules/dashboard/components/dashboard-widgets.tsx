"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Activity as ActivityIcon,
  PackageX,
  ShoppingCart,
  Store,
  TriangleAlert,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  formatCompactMoney,
  formatDate,
  formatQuantity,
  formatRelative,
} from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DashboardWidgets as Widgets } from "@/modules/dashboard/types";

const paymentStatusVariant = {
  PAID: "success",
  PARTIAL: "warning",
  UNPAID: "destructive",
} as const;

export function DashboardWidgets() {
  const { can, currencySymbol } = useSession();
  const showMoney = can("dashboard.financial");

  const widgets = useQuery({
    queryKey: ["dashboard-widgets"],
    queryFn: () => api.get<Widgets>("/api/dashboard/widgets"),
  });

  const data = widgets.data;

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Recent activity</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          <Tabs defaultValue="sales">
            <div className="px-6">
              <TabsList>
                <TabsTrigger value="sales">Sales</TabsTrigger>
                <TabsTrigger value="purchases">Purchases</TabsTrigger>
                {showMoney ? <TabsTrigger value="payments">Payments</TabsTrigger> : null}
                <TabsTrigger value="log">Log</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="sales" className="mt-2">
              <List
                loading={widgets.isLoading}
                empty={data?.recentSales.length === 0}
                icon={Store}
              >
                {data?.recentSales.map((sale) => (
                  <Row
                    key={sale.id}
                    href={`/dashboard/sales/${sale.id}`}
                    title={sale.customer?.name ?? "Walk-in customer"}
                    subtitle={`${sale.number} · ${formatDate(sale.date)}`}
                    value={
                      showMoney
                        ? formatCompactMoney(sale.total, currencySymbol)
                        : undefined
                    }
                    badge={
                      <Badge
                        variant={paymentStatusVariant[sale.paymentStatus]}
                        className="text-[10px]"
                      >
                        {sale.paymentStatus.toLowerCase()}
                      </Badge>
                    }
                  />
                ))}
              </List>
            </TabsContent>

            <TabsContent value="purchases" className="mt-2">
              <List
                loading={widgets.isLoading}
                empty={data?.recentPurchases.length === 0}
                icon={ShoppingCart}
              >
                {data?.recentPurchases.map((purchase) => (
                  <Row
                    key={purchase.id}
                    href={`/dashboard/purchases/${purchase.id}`}
                    title={purchase.vendor.name}
                    subtitle={`${purchase.number} · ${formatDate(purchase.date)}`}
                    value={
                      showMoney
                        ? formatCompactMoney(purchase.total, currencySymbol)
                        : undefined
                    }
                    badge={
                      <Badge
                        variant={paymentStatusVariant[purchase.paymentStatus]}
                        className="text-[10px]"
                      >
                        {purchase.paymentStatus.toLowerCase()}
                      </Badge>
                    }
                  />
                ))}
              </List>
            </TabsContent>

            {showMoney ? (
              <TabsContent value="payments" className="mt-2">
                <List
                  loading={widgets.isLoading}
                  empty={data?.recentPayments.length === 0}
                  icon={ArrowUpRight}
                >
                  {data?.recentPayments.map((payment) => (
                    <Row
                      key={payment.id}
                      href="/dashboard/payments"
                      title={payment.customer?.name ?? payment.vendor?.name ?? "Cash"}
                      subtitle={`${payment.number} · ${payment.method.toLowerCase()} · ${formatDate(payment.date)}`}
                      value={formatCompactMoney(payment.amount, currencySymbol)}
                      badge={
                        payment.direction === "INCOMING" ? (
                          <ArrowDownLeft className="size-3.5 text-emerald-500" />
                        ) : (
                          <ArrowUpRight className="size-3.5 text-red-500" />
                        )
                      }
                    />
                  ))}
                </List>
              </TabsContent>
            ) : null}

            <TabsContent value="log" className="mt-2">
              <List
                loading={widgets.isLoading}
                empty={data?.activity.length === 0}
                icon={ActivityIcon}
              >
                {data?.activity.map((entry) => (
                  <Row
                    key={entry.id}
                    title={entry.summary ?? `${entry.action} · ${entry.entity}`}
                    subtitle={`${entry.user?.name ?? "System"} · ${formatRelative(entry.createdAt)}`}
                  />
                ))}
              </List>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Stock alerts</CardTitle>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/dashboard/inventory">View all</Link>
          </Button>
        </CardHeader>
        <CardContent className="px-0">
          <Tabs defaultValue="low">
            <div className="px-6">
              <TabsList>
                <TabsTrigger value="low">Low stock</TabsTrigger>
                <TabsTrigger value="out">Out of stock</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="low" className="mt-2">
              <List
                loading={widgets.isLoading}
                empty={data?.lowStock.length === 0}
                icon={TriangleAlert}
                emptyTitle="Stock levels look healthy"
              >
                {data?.lowStock.map((product) => (
                  <Row
                    key={product.id}
                    href={`/dashboard/products/${product.id}`}
                    title={product.name}
                    subtitle={product.sku}
                    value={`${formatQuantity(product.stock)} / ${formatQuantity(product.minStock)}`}
                  />
                ))}
              </List>
            </TabsContent>

            <TabsContent value="out" className="mt-2">
              <List
                loading={widgets.isLoading}
                empty={data?.outOfStock.length === 0}
                icon={PackageX}
                emptyTitle="Nothing is out of stock"
              >
                {data?.outOfStock.map((product) => (
                  <Row
                    key={product.id}
                    href={`/dashboard/products/${product.id}`}
                    title={product.name}
                    subtitle={product.sku}
                    value="0"
                  />
                ))}
              </List>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

function List({
  loading,
  empty,
  icon,
  emptyTitle = "Nothing to show yet",
  children,
}: {
  loading: boolean;
  empty?: boolean;
  icon: React.ComponentProps<typeof EmptyState>["icon"];
  emptyTitle?: string;
  children: React.ReactNode;
}) {
  if (loading) {
    return (
      <div className="space-y-1 px-6 py-2">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex items-center justify-between gap-3 py-2">
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    );
  }

  if (empty) {
    return <EmptyState icon={icon} title={emptyTitle} className="py-10" />;
  }

  return <div className="divide-y">{children}</div>;
}

function Row({
  href,
  title,
  subtitle,
  value,
  badge,
}: {
  href?: string;
  title: string;
  subtitle?: string;
  value?: string;
  badge?: React.ReactNode;
}) {
  const content = (
    <div className="flex items-center justify-between gap-3 px-6 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{title}</p>
        {subtitle ? (
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {value ? (
          <span className="text-sm tabular-nums text-muted-foreground">{value}</span>
        ) : null}
        {badge}
      </div>
    </div>
  );

  if (!href) return content;

  return (
    <Link href={href} className="block transition-colors hover:bg-muted/50">
      {content}
    </Link>
  );
}
