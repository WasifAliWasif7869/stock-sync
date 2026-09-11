import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { D, marginPercent, money } from "@/lib/money";

export interface DashboardRange {
  from: Date;
  to: Date;
}

export interface DashboardTotals {
  revenue: string;
  cogs: string;
  grossProfit: string;
  expenses: string;
  netProfit: string;
  purchases: string;
  salesCount: number;
  purchasesCount: number;
  averageSale: string;
  grossMargin: string;
  netMargin: string;
}

export interface DashboardSummary {
  range: { from: string; to: string };
  totals: DashboardTotals;
  previous: DashboardTotals;
  deltas: { revenue: number; grossProfit: number; netProfit: number; purchases: number };
  balances: {
    inventoryCostValue: string;
    inventorySellingValue: string;
    inventoryPotentialProfit: string;
    receivables: string;
    payables: string;
    lowStockCount: number;
    outOfStockCount: number;
    productCount: number;
  };
  series: {
    date: string;
    revenue: number;
    cogs: number;
    grossProfit: number;
    purchases: number;
    expenses: number;
    sales: number;
  }[];
}

const previousRange = ({ from, to }: DashboardRange): DashboardRange => {
  const span = to.getTime() - from.getTime();
  return { from: new Date(from.getTime() - span - 1), to: new Date(from.getTime() - 1) };
};

async function totalsFor(range: DashboardRange): Promise<DashboardTotals> {
  const [sales, purchases, expenses] = await Promise.all([
    prisma.sale.aggregate({
      where: { status: "COMPLETED", date: { gte: range.from, lte: range.to } },
      _sum: { total: true, cogs: true, grossProfit: true },
      _count: true,
    }),
    prisma.purchase.aggregate({
      where: { status: "COMPLETED", date: { gte: range.from, lte: range.to } },
      _sum: { total: true },
      _count: true,
    }),
    prisma.expense.aggregate({
      where: { date: { gte: range.from, lte: range.to } },
      _sum: { amount: true },
    }),
  ]);

  const revenue = D(sales._sum.total ?? 0);
  const cogs = D(sales._sum.cogs ?? 0);
  const grossProfit = D(sales._sum.grossProfit ?? 0);
  const expenseTotal = D(expenses._sum.amount ?? 0);
  const netProfit = grossProfit.sub(expenseTotal);

  return {
    revenue: money(revenue).toString(),
    cogs: money(cogs).toString(),
    grossProfit: money(grossProfit).toString(),
    expenses: money(expenseTotal).toString(),
    netProfit: money(netProfit).toString(),
    purchases: money(purchases._sum.total ?? 0).toString(),
    salesCount: sales._count,
    purchasesCount: purchases._count,
    averageSale: sales._count > 0 ? money(revenue.div(sales._count)).toString() : "0",
    grossMargin: marginPercent(grossProfit, revenue).toString(),
    netMargin: marginPercent(netProfit, revenue).toString(),
  };
}

const delta = (current: string, previous: string): number => {
  const currentValue = Number(current);
  const previousValue = Number(previous);
  if (previousValue === 0) return currentValue === 0 ? 0 : 100;
  return ((currentValue - previousValue) / Math.abs(previousValue)) * 100;
};

interface SeriesRow {
  bucket: Date;
  revenue: Prisma.Decimal | null;
  cogs: Prisma.Decimal | null;
  sales: bigint | number | null;
}

async function seriesFor(range: DashboardRange) {
  const spanDays = Math.ceil(
    (range.to.getTime() - range.from.getTime()) / (24 * 60 * 60 * 1000),
  );
  const unit = spanDays > 180 ? "month" : spanDays > 45 ? "week" : "day";

  const salesRows = await prisma.$queryRaw<SeriesRow[]>`
    SELECT date_trunc(${unit}, "date") AS bucket,
           SUM("total")  AS revenue,
           SUM("cogs")   AS cogs,
           COUNT(*)      AS sales
    FROM "Sale"
    WHERE "status" = 'COMPLETED' AND "date" BETWEEN ${range.from} AND ${range.to}
    GROUP BY 1 ORDER BY 1
  `;

  const purchaseRows = await prisma.$queryRaw<
    { bucket: Date; total: Prisma.Decimal | null }[]
  >`
    SELECT date_trunc(${unit}, "date") AS bucket, SUM("total") AS total
    FROM "Purchase"
    WHERE "status" = 'COMPLETED' AND "date" BETWEEN ${range.from} AND ${range.to}
    GROUP BY 1 ORDER BY 1
  `;

  const expenseRows = await prisma.$queryRaw<
    { bucket: Date; total: Prisma.Decimal | null }[]
  >`
    SELECT date_trunc(${unit}, "date") AS bucket, SUM("amount") AS total
    FROM "Expense"
    WHERE "date" BETWEEN ${range.from} AND ${range.to}
    GROUP BY 1 ORDER BY 1
  `;

  const buckets = new Map<
    string,
    {
      date: string;
      revenue: number;
      cogs: number;
      grossProfit: number;
      purchases: number;
      expenses: number;
      sales: number;
    }
  >();

  const keyOf = (value: Date) => new Date(value).toISOString().slice(0, 10);
  const ensure = (value: Date) => {
    const key = keyOf(value);
    if (!buckets.has(key)) {
      buckets.set(key, {
        date: key,
        revenue: 0,
        cogs: 0,
        grossProfit: 0,
        purchases: 0,
        expenses: 0,
        sales: 0,
      });
    }
    return buckets.get(key)!;
  };

  for (const row of salesRows) {
    const bucket = ensure(row.bucket);
    bucket.revenue = Number(row.revenue ?? 0);
    bucket.cogs = Number(row.cogs ?? 0);
    bucket.grossProfit = bucket.revenue - bucket.cogs;
    bucket.sales = Number(row.sales ?? 0);
  }
  for (const row of purchaseRows) ensure(row.bucket).purchases = Number(row.total ?? 0);
  for (const row of expenseRows) ensure(row.bucket).expenses = Number(row.total ?? 0);

  return [...buckets.values()].sort((a, b) => a.date.localeCompare(b.date));
}

async function balances() {
  const [valuation, receivables, payables, lowStock, outOfStock, productCount] =
    await Promise.all([
      prisma.$queryRaw<{ cost: Prisma.Decimal | null; selling: Prisma.Decimal | null }[]>`
        SELECT SUM("stock" * "purchaseCost") AS cost,
               SUM("stock" * "sellingPrice") AS selling
        FROM "Product"
        WHERE "isArchived" = false AND "stock" > 0
      `,
      prisma.sale.aggregate({
        where: { status: "COMPLETED", dueAmount: { gt: 0 } },
        _sum: { dueAmount: true },
      }),
      prisma.purchase.aggregate({
        where: { status: "COMPLETED", dueAmount: { gt: 0 } },
        _sum: { dueAmount: true },
      }),
      prisma.product.count({
        where: {
          isArchived: false,
          stock: { gt: 0, lte: prisma.product.fields.minStock },
        },
      }),
      prisma.product.count({ where: { isArchived: false, stock: { lte: 0 } } }),
      prisma.product.count({ where: { isArchived: false } }),
    ]);

  const cost = D(valuation[0]?.cost ?? 0);
  const selling = D(valuation[0]?.selling ?? 0);

  return {
    inventoryCostValue: money(cost).toString(),
    inventorySellingValue: money(selling).toString(),
    inventoryPotentialProfit: money(selling.sub(cost)).toString(),
    receivables: money(receivables._sum.dueAmount ?? 0).toString(),
    payables: money(payables._sum.dueAmount ?? 0).toString(),
    lowStockCount: lowStock,
    outOfStockCount: outOfStock,
    productCount,
  };
}

export async function getDashboardSummary(
  range: DashboardRange,
): Promise<DashboardSummary> {
  const [totals, previous, series, balanceData] = await Promise.all([
    totalsFor(range),
    totalsFor(previousRange(range)),
    seriesFor(range),
    balances(),
  ]);

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString() },
    totals,
    previous,
    deltas: {
      revenue: delta(totals.revenue, previous.revenue),
      grossProfit: delta(totals.grossProfit, previous.grossProfit),
      netProfit: delta(totals.netProfit, previous.netProfit),
      purchases: delta(totals.purchases, previous.purchases),
    },
    balances: balanceData,
    series,
  };
}

export async function getDashboardWidgets(limit = 6) {
  const [lowStock, outOfStock, recentSales, recentPurchases, recentPayments, activity] =
    await Promise.all([
      prisma.product.findMany({
        where: {
          isArchived: false,
          stock: { gt: 0, lte: prisma.product.fields.minStock },
        },
        select: {
          id: true,
          name: true,
          sku: true,
          stock: true,
          minStock: true,
          unit: true,
        },
        orderBy: { stock: "asc" },
        take: limit,
      }),
      prisma.product.findMany({
        where: { isArchived: false, isActive: true, stock: { lte: 0 } },
        select: {
          id: true,
          name: true,
          sku: true,
          stock: true,
          minStock: true,
          unit: true,
        },
        orderBy: { updatedAt: "desc" },
        take: limit,
      }),
      prisma.sale.findMany({
        where: { status: "COMPLETED" },
        select: {
          id: true,
          number: true,
          date: true,
          total: true,
          paymentStatus: true,
          customer: { select: { id: true, name: true } },
        },
        orderBy: { date: "desc" },
        take: limit,
      }),
      prisma.purchase.findMany({
        where: { status: "COMPLETED" },
        select: {
          id: true,
          number: true,
          date: true,
          total: true,
          paymentStatus: true,
          vendor: { select: { id: true, name: true } },
        },
        orderBy: { date: "desc" },
        take: limit,
      }),
      prisma.payment.findMany({
        select: {
          id: true,
          number: true,
          date: true,
          amount: true,
          direction: true,
          method: true,
          customer: { select: { name: true } },
          vendor: { select: { name: true } },
        },
        orderBy: { date: "desc" },
        take: limit,
      }),
      prisma.auditLog.findMany({
        select: {
          id: true,
          action: true,
          entity: true,
          entityId: true,
          summary: true,
          createdAt: true,
          user: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
    ]);

  return { lowStock, outOfStock, recentSales, recentPurchases, recentPayments, activity };
}
