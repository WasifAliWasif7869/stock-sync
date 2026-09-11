import { z } from "zod";
import { route, readQuery } from "@/lib/http/route";
import { getDashboardSummary } from "@/modules/dashboard/service";

const querySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
});

const FINANCIAL_KEYS = [
  "revenue",
  "cogs",
  "grossProfit",
  "expenses",
  "netProfit",
  "purchases",
  "averageSale",
  "grossMargin",
  "netMargin",
] as const;

export const GET = route(
  { permission: "dashboard.view" },
  async ({ searchParams, can }) => {
    const query = readQuery(searchParams, querySchema);

    const to = query.to ? new Date(query.to) : new Date();
    const from = query.from
      ? new Date(query.from)
      : new Date(to.getFullYear(), to.getMonth(), 1);

    const summary = await getDashboardSummary({ from, to });

    if (can("dashboard.financial")) return summary;

    // Staff see activity volume but never money figures.
    const redact = (totals: typeof summary.totals) => {
      const copy = { ...totals };
      for (const key of FINANCIAL_KEYS) copy[key] = "0";
      return copy;
    };

    return {
      ...summary,
      financialsHidden: true,
      totals: redact(summary.totals),
      previous: redact(summary.previous),
      deltas: { revenue: 0, grossProfit: 0, netProfit: 0, purchases: 0 },
      balances: {
        ...summary.balances,
        inventoryCostValue: "0",
        inventorySellingValue: "0",
        inventoryPotentialProfit: "0",
        receivables: "0",
        payables: "0",
      },
      series: summary.series.map((point) => ({
        ...point,
        revenue: 0,
        cogs: 0,
        grossProfit: 0,
        purchases: 0,
        expenses: 0,
      })),
    };
  },
);
