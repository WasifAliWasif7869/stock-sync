"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Boxes,
  CreditCard,
  HandCoins,
  Landmark,
  PiggyBank,
  Receipt,
  ShoppingCart,
  Store,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatCompactMoney, formatNumber } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ErrorState } from "@/components/shared/error-state";
import {
  DateRangePicker,
  resolvePreset,
  type ResolvedRange,
} from "@/components/shared/date-range-picker";
import { DashboardCharts } from "@/modules/dashboard/components/dashboard-charts";
import { DashboardWidgets } from "@/modules/dashboard/components/dashboard-widgets";
import type { DashboardSummaryResponse } from "@/modules/dashboard/types";

export function DashboardView() {
  const { user, can, currencySymbol } = useSession();
  const showMoney = can("dashboard.financial");

  const [range, setRange] = useState<ResolvedRange>(() => ({
    preset: "month",
    ...resolvePreset("month"),
  }));

  const summary = useQuery({
    queryKey: ["dashboard", range.from.toISOString(), range.to.toISOString()],
    queryFn: () =>
      api.get<DashboardSummaryResponse>("/api/dashboard", {
        from: range.from.toISOString(),
        to: range.to.toISOString(),
      }),
  });

  const totals = summary.data?.totals;
  const balances = summary.data?.balances;
  const deltas = summary.data?.deltas;
  const loading = summary.isLoading;
  const money = (value: string | undefined) =>
    formatCompactMoney(value ?? 0, currencySymbol);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={`Welcome back, ${user.name.split(" ")[0]}`}
        description={
          showMoney
            ? "Trading performance, cash position and stock health at a glance."
            : "Recent activity and stock health for your shift."
        }
        actions={<DateRangePicker value={range} onChange={setRange} />}
      />

      {summary.error ? (
        <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
      ) : null}

      {showMoney ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Revenue"
            value={money(totals?.revenue)}
            icon={TrendingUp}
            delta={deltas?.revenue ?? null}
            deltaLabel="vs previous period"
            loading={loading}
          />
          <StatCard
            label="Cost of goods sold"
            value={money(totals?.cogs)}
            icon={Landmark}
            hint={`${formatNumber(totals?.salesCount ?? 0)} sales`}
            loading={loading}
          />
          <StatCard
            label="Gross profit"
            value={money(totals?.grossProfit)}
            icon={PiggyBank}
            delta={deltas?.grossProfit ?? null}
            deltaLabel={`${totals?.grossMargin ?? "0"}% margin`}
            loading={loading}
          />
          <StatCard
            label="Net profit"
            value={money(totals?.netProfit)}
            icon={Wallet}
            delta={deltas?.netProfit ?? null}
            deltaLabel={`${totals?.netMargin ?? "0"}% margin`}
            loading={loading}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Sales"
          value={formatNumber(totals?.salesCount ?? 0)}
          icon={Store}
          hint={showMoney ? `avg ${money(totals?.averageSale)}` : undefined}
          loading={loading}
        />
        <StatCard
          label="Purchases"
          value={
            showMoney
              ? money(totals?.purchases)
              : formatNumber(totals?.purchasesCount ?? 0)
          }
          icon={ShoppingCart}
          hint={
            showMoney ? `${formatNumber(totals?.purchasesCount ?? 0)} orders` : undefined
          }
          loading={loading}
        />
        <StatCard
          label="Inventory value"
          value={showMoney ? money(balances?.inventoryCostValue) : "—"}
          icon={Boxes}
          hint={`${formatNumber(balances?.productCount ?? 0)} products`}
          loading={loading}
        />
        <StatCard
          label="Receivables"
          value={showMoney ? money(balances?.receivables) : "—"}
          icon={HandCoins}
          hint="owed by customers"
          loading={loading}
        />
        <StatCard
          label="Payables"
          value={showMoney ? money(balances?.payables) : "—"}
          icon={CreditCard}
          hint="owed to vendors"
          loading={loading}
        />
      </div>

      {showMoney ? (
        <DashboardCharts
          series={summary.data?.series ?? []}
          loading={loading}
          currencySymbol={currencySymbol}
        />
      ) : null}

      {showMoney ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <StatCard
            label="Expenses this period"
            value={money(totals?.expenses)}
            icon={Receipt}
            loading={loading}
          />
          <StatCard
            label="Stock at selling value"
            value={money(balances?.inventorySellingValue)}
            icon={Store}
            loading={loading}
          />
          <StatCard
            label="Potential stock profit"
            value={money(balances?.inventoryPotentialProfit)}
            icon={PiggyBank}
            loading={loading}
          />
        </div>
      ) : null}

      <DashboardWidgets />
    </div>
  );
}
