"use client";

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
import { formatCompactMoney, formatDate } from "@/lib/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { DashboardSummary } from "@/modules/dashboard/types";

type SeriesPoint = DashboardSummary["series"][number];

const revenueConfig = {
  revenue: { label: "Revenue", color: "var(--chart-1)" },
  grossProfit: { label: "Gross profit", color: "var(--chart-2)" },
} satisfies ChartConfig;

const tradeConfig = {
  revenue: { label: "Sales", color: "var(--chart-1)" },
  purchases: { label: "Purchases", color: "var(--chart-3)" },
} satisfies ChartConfig;

const profitConfig = {
  grossProfit: { label: "Gross profit", color: "var(--chart-2)" },
  expenses: { label: "Expenses", color: "var(--chart-4)" },
} satisfies ChartConfig;

interface DashboardChartsProps {
  series: SeriesPoint[];
  loading: boolean;
  currencySymbol: string;
}

export function DashboardCharts({
  series,
  loading,
  currencySymbol,
}: DashboardChartsProps) {
  const tick = (value: string) => formatDate(value).replace(/ \d{4}$/, "");
  const moneyTick = (value: number) => formatCompactMoney(value, currencySymbol);

  if (loading) {
    return (
      <div className="grid gap-3 lg:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <Card key={index} className={index === 0 ? "lg:col-span-2" : undefined}>
            <CardHeader>
              <Skeleton className="h-4 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[220px] w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const empty = series.length === 0;

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Revenue & gross profit</CardTitle>
          <CardDescription>Completed sales across the selected period.</CardDescription>
        </CardHeader>
        <CardContent>
          {empty ? (
            <EmptyChart />
          ) : (
            <ChartContainer config={revenueConfig} className="h-[240px] w-full">
              <AreaChart data={series} margin={{ left: 4, right: 8, top: 4 }}>
                <defs>
                  <linearGradient id="fill-revenue" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor="var(--color-revenue)"
                      stopOpacity={0.5}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--color-revenue)"
                      stopOpacity={0.04}
                    />
                  </linearGradient>
                  <linearGradient id="fill-profit" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor="var(--color-grossProfit)"
                      stopOpacity={0.45}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--color-grossProfit)"
                      stopOpacity={0.04}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={24}
                  tickFormatter={tick}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={58}
                  tickFormatter={moneyTick}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(label) => formatDate(String(label))}
                      formatter={(value, name) => (
                        <div className="flex w-full items-center justify-between gap-4">
                          <span className="text-muted-foreground">
                            {revenueConfig[name as keyof typeof revenueConfig]?.label ??
                              name}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatCompactMoney(Number(value), currencySymbol)}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Area
                  dataKey="revenue"
                  type="monotone"
                  fill="url(#fill-revenue)"
                  stroke="var(--color-revenue)"
                  strokeWidth={2}
                />
                <Area
                  dataKey="grossProfit"
                  type="monotone"
                  fill="url(#fill-profit)"
                  stroke="var(--color-grossProfit)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sales vs purchases</CardTitle>
          <CardDescription>Money in against money committed.</CardDescription>
        </CardHeader>
        <CardContent>
          {empty ? (
            <EmptyChart />
          ) : (
            <ChartContainer config={tradeConfig} className="h-[240px] w-full">
              <BarChart data={series} margin={{ left: 4, right: 8, top: 4 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={24}
                  tickFormatter={tick}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={52}
                  tickFormatter={moneyTick}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(label) => formatDate(String(label))}
                      formatter={(value, name) => (
                        <div className="flex w-full items-center justify-between gap-4">
                          <span className="text-muted-foreground">
                            {tradeConfig[name as keyof typeof tradeConfig]?.label ?? name}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatCompactMoney(Number(value), currencySymbol)}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Bar
                  dataKey="revenue"
                  fill="var(--color-revenue)"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  dataKey="purchases"
                  fill="var(--color-purchases)"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle className="text-base">Gross profit vs expenses</CardTitle>
          <CardDescription>
            The gap between these two lines is your net profit.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {empty ? (
            <EmptyChart />
          ) : (
            <ChartContainer config={profitConfig} className="h-[220px] w-full">
              <LineChart data={series} margin={{ left: 4, right: 8, top: 4 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={24}
                  tickFormatter={tick}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={58}
                  tickFormatter={moneyTick}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(label) => formatDate(String(label))}
                      formatter={(value, name) => (
                        <div className="flex w-full items-center justify-between gap-4">
                          <span className="text-muted-foreground">
                            {profitConfig[name as keyof typeof profitConfig]?.label ??
                              name}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatCompactMoney(Number(value), currencySymbol)}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Line
                  dataKey="grossProfit"
                  type="monotone"
                  stroke="var(--color-grossProfit)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  dataKey="expenses"
                  type="monotone"
                  stroke="var(--color-expenses)"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </LineChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-[220px] items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
      No activity in this period.
    </div>
  );
}
