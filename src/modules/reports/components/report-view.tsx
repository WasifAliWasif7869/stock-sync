"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import { Download, PackageSearch, Printer } from "lucide-react";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
  formatCompactMoney,
  formatDate,
  formatMoney,
  formatNumber,
  formatPercent,
} from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import { useBranchFilter } from "@/components/layout/branch-context";
import { ProductCombobox } from "@/modules/products/components/product-combobox";
import type { ProductSearchResult } from "@/modules/products/types";
import type { ReportResult, ReportType } from "@/modules/reports/service";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import {
  DateRangePicker,
  resolvePreset,
  type ResolvedRange,
} from "@/components/shared/date-range-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { FileBarChart } from "lucide-react";

const REPORT_TABS: { type: ReportType; label: string; permission?: string }[] = [
  { type: "sales", label: "Sales" },
  { type: "purchases", label: "Purchases" },
  { type: "profit", label: "Profit & loss", permission: "report.financial" },
  { type: "inventory", label: "Inventory" },
  { type: "product", label: "Product" },
  { type: "branches", label: "Branches" },
  { type: "customers", label: "Customers" },
  { type: "vendors", label: "Vendors" },
];

export function ReportView({ type }: { type: ReportType }) {
  const pathname = usePathname();
  const { can, currencySymbol } = useSession();
  const branchId = useBranchFilter();
  const [product, setProduct] = useState<ProductSearchResult | null>(null);
  const [range, setRange] = useState<ResolvedRange>(() => ({
    preset: "month",
    ...resolvePreset("month"),
  }));

  const query = useQuery({
    queryKey: [
      "report",
      type,
      range.from.toISOString(),
      range.to.toISOString(),
      product?.id,
      branchId,
    ],
    queryFn: () =>
      api.get<ReportResult>(`/api/reports/${type}`, {
        from: range.from.toISOString(),
        to: range.to.toISOString(),
        ...(product ? { productId: product.id } : {}),
        ...(branchId ? { branchId } : {}),
      }),
    enabled: type !== "product" || Boolean(product),
  });

  const exportCsv = (tableId: string) => {
    const params = new URLSearchParams({
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      format: "csv",
      table: tableId,
      ...(product ? { productId: product.id } : {}),
      ...(branchId ? { branchId } : {}),
    });
    window.open(`/api/reports/${type}?${params.toString()}`, "_blank");
  };

  const formatValue = (
    value: string | number | null,
    format?: "money" | "number" | "percent" | "date",
  ) => {
    if (value === null || value === undefined || value === "") return "—";
    switch (format) {
      case "money":
        return formatMoney(value, currencySymbol);
      case "number":
        return formatNumber(value);
      case "percent":
        return formatPercent(value);
      case "date":
        return formatDate(String(value));
      default:
        return String(value);
    }
  };

  const tabs = REPORT_TABS.filter(
    (tab) => !tab.permission || can(tab.permission as "report.financial"),
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        className="no-print"
        title="Reports"
        description="Operational and financial reporting across any date range."
        actions={
          <div className="flex items-center gap-2">
            <DateRangePicker value={range} onChange={setRange} />
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="size-4" />
              Print
            </Button>
          </div>
        }
      />

      <nav className="no-print flex flex-wrap gap-1 rounded-md border bg-muted/30 p-1">
        {tabs.map((tab) => {
          const href = `/dashboard/reports/${tab.type}`;
          const active = pathname === href;
          return (
            <Link
              key={tab.type}
              href={href}
              className={cn(
                "rounded px-3 py-1.5 text-sm transition-colors",
                active
                  ? "bg-background font-medium shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {type === "product" ? (
        <div className="no-print flex flex-wrap items-end gap-3 rounded-md border bg-muted/20 p-3">
          <div className="min-w-64 flex-1">
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Product</p>
            <ProductCombobox
              includeInactive
              value={product?.id ?? null}
              onSelect={setProduct}
              placeholder="Choose a product to report on…"
            />
          </div>
          {product ? (
            <p className="pb-2 text-xs text-muted-foreground">
              Showing every movement, sale and purchase for{" "}
              <span className="font-medium text-foreground">{product.name}</span>.
            </p>
          ) : null}
        </div>
      ) : null}

      {type === "product" && !product ? (
        <EmptyState
          icon={PackageSearch}
          title="Pick a product"
          description="Choose a product above to see its stock by branch and full movement ledger."
        />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-80" />
        </div>
      ) : (
        <>
          <h2 className="text-lg font-semibold">{query.data?.title}</h2>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {query.data?.summary.map((entry) => (
              <Card key={entry.label} className="gap-0 py-4">
                <CardContent className="px-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {entry.label}
                  </p>
                  <p className="mt-1.5 text-xl font-semibold tabular-nums">
                    {formatValue(entry.value, entry.format)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          {query.data?.series && query.data.series.length > 0 ? (
            <ReportChart
              type={type}
              series={query.data.series}
              currencySymbol={currencySymbol}
            />
          ) : null}

          {query.data?.tables.map((entry) => (
            <Card key={entry.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">{entry.title}</CardTitle>
                {can("report.export") ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="no-print"
                    onClick={() => exportCsv(entry.id)}
                  >
                    <Download className="size-3.5" />
                    CSV
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent className="px-0">
                {entry.table.rows.length === 0 ? (
                  <EmptyState
                    icon={FileBarChart}
                    title="No data in this range"
                    description="Try widening the date range."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-muted/40">
                        <TableRow className="hover:bg-transparent">
                          {entry.table.columns.map((column) => (
                            <TableHead
                              key={column.key}
                              className={cn(
                                "h-9 whitespace-nowrap text-xs",
                                column.align === "right" && "text-right",
                              )}
                            >
                              {column.label}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {entry.table.rows.map((row, index) => (
                          <TableRow key={index}>
                            {entry.table.columns.map((column) => (
                              <TableCell
                                key={column.key}
                                className={cn(
                                  column.align === "right" && "text-right tabular-nums",
                                )}
                              >
                                {formatValue(row[column.key], column.format)}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </>
      )}
    </div>
  );
}

const CHART_CONFIGS: Record<string, ChartConfig> = {
  sales: {
    revenue: { label: "Revenue", color: "var(--chart-1)" },
    sales: { label: "Sales", color: "var(--chart-2)" },
  },
  purchases: {
    purchases: { label: "Purchases", color: "var(--chart-3)" },
    orders: { label: "Orders", color: "var(--chart-2)" },
  },
  profit: {
    revenue: { label: "Revenue", color: "var(--chart-1)" },
    grossProfit: { label: "Gross profit", color: "var(--chart-2)" },
    expenses: { label: "Expenses", color: "var(--chart-4)" },
    netProfit: { label: "Net profit", color: "var(--chart-5)" },
  },
};

function ReportChart({
  type,
  series,
  currencySymbol,
}: {
  type: ReportType;
  series: Record<string, string | number>[];
  currencySymbol: string;
}) {
  const config = CHART_CONFIGS[type];
  if (!config) return null;

  const tick = (value: string) => formatDate(value).replace(/ \d{4}$/, "");
  const moneyTick = (value: number) => formatCompactMoney(value, currencySymbol);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Trend</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={config} className="h-[260px] w-full">
          {type === "profit" ? (
            <LineChart data={series} margin={{ left: 4, right: 8, top: 4 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickFormatter={tick}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={60}
                tickFormatter={moneyTick}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line
                dataKey="revenue"
                stroke="var(--color-revenue)"
                strokeWidth={2}
                dot={false}
              />
              <Line
                dataKey="grossProfit"
                stroke="var(--color-grossProfit)"
                strokeWidth={2}
                dot={false}
              />
              <Line
                dataKey="expenses"
                stroke="var(--color-expenses)"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
              />
              <Line
                dataKey="netProfit"
                stroke="var(--color-netProfit)"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          ) : type === "purchases" ? (
            <BarChart data={series} margin={{ left: 4, right: 8, top: 4 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickFormatter={tick}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={60}
                tickFormatter={moneyTick}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar
                dataKey="purchases"
                fill="var(--color-purchases)"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          ) : (
            <AreaChart data={series} margin={{ left: 4, right: 8, top: 4 }}>
              <defs>
                <linearGradient id="report-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.5} />
                  <stop
                    offset="95%"
                    stopColor="var(--color-revenue)"
                    stopOpacity={0.05}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickFormatter={tick}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={60}
                tickFormatter={moneyTick}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Area
                dataKey="revenue"
                type="monotone"
                fill="url(#report-fill)"
                stroke="var(--color-revenue)"
                strokeWidth={2}
              />
            </AreaChart>
          )}
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
