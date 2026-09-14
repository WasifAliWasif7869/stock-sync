import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { NotFoundError } from "@/lib/http/errors";
import { D, marginPercent, money } from "@/lib/money";

export interface ReportRange {
  from: Date;
  to: Date;
}

export interface ReportTable {
  columns: {
    key: string;
    label: string;
    align?: "left" | "right";
    format?: "money" | "number" | "percent" | "date";
  }[];
  rows: Record<string, string | number | null>[];
}

export interface ReportResult {
  title: string;
  summary: { label: string; value: string; format?: "money" | "number" | "percent" }[];
  tables: { id: string; title: string; table: ReportTable }[];
  series?: { date: string; [key: string]: string | number }[];
}

const dateWindow = (range: ReportRange) => ({ gte: range.from, lte: range.to });

export async function salesReport(range: ReportRange): Promise<ReportResult> {
  const where: Prisma.SaleWhereInput = { status: "COMPLETED", date: dateWindow(range) };

  const [aggregate, topProducts, topCustomers, daily] = await Promise.all([
    prisma.sale.aggregate({
      where,
      _sum: {
        total: true,
        cogs: true,
        grossProfit: true,
        paidAmount: true,
        dueAmount: true,
      },
      _count: true,
    }),
    prisma.saleItem.groupBy({
      by: ["productId"],
      where: { sale: where },
      _sum: { quantity: true, total: true, costTotal: true },
      orderBy: { _sum: { total: "desc" } },
      take: 15,
    }),
    prisma.sale.groupBy({
      by: ["customerId"],
      where: { ...where, customerId: { not: null } },
      _sum: { total: true, grossProfit: true },
      _count: true,
      orderBy: { _sum: { total: "desc" } },
      take: 15,
    }),
    prisma.$queryRaw<{ bucket: Date; total: Prisma.Decimal | null; count: bigint }[]>`
      SELECT date_trunc('day', "date") AS bucket, SUM("total") AS total, COUNT(*) AS count
      FROM "Sale"
      WHERE "status" = 'COMPLETED' AND "date" BETWEEN ${range.from} AND ${range.to}
      GROUP BY 1 ORDER BY 1
    `,
  ]);

  const productIds = topProducts.map((row) => row.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, name: true, sku: true },
  });
  const productById = new Map(products.map((product) => [product.id, product]));

  const customerIds = topCustomers
    .map((row) => row.customerId)
    .filter((id): id is string => Boolean(id));
  const customers = await prisma.customer.findMany({
    where: { id: { in: customerIds } },
    select: { id: true, name: true, company: true },
  });
  const customerById = new Map(customers.map((customer) => [customer.id, customer]));

  const revenue = D(aggregate._sum.total ?? 0);
  const count = aggregate._count;

  return {
    title: "Sales report",
    summary: [
      { label: "Revenue", value: money(revenue).toString(), format: "money" },
      { label: "Sales", value: String(count), format: "number" },
      {
        label: "Average sale",
        value: count > 0 ? money(revenue.div(count)).toString() : "0",
        format: "money",
      },
      {
        label: "Gross profit",
        value: money(aggregate._sum.grossProfit ?? 0).toString(),
        format: "money",
      },
      {
        label: "Collected",
        value: money(aggregate._sum.paidAmount ?? 0).toString(),
        format: "money",
      },
      {
        label: "Receivable",
        value: money(aggregate._sum.dueAmount ?? 0).toString(),
        format: "money",
      },
    ],
    series: daily.map((row) => ({
      date: row.bucket.toISOString().slice(0, 10),
      revenue: Number(row.total ?? 0),
      sales: Number(row.count),
    })),
    tables: [
      {
        id: "top-products",
        title: "Top products",
        table: {
          columns: [
            { key: "name", label: "Product" },
            { key: "sku", label: "SKU" },
            { key: "quantity", label: "Qty sold", align: "right", format: "number" },
            { key: "revenue", label: "Revenue", align: "right", format: "money" },
            { key: "profit", label: "Gross profit", align: "right", format: "money" },
          ],
          rows: topProducts.map((row) => {
            const product = productById.get(row.productId);
            const total = D(row._sum.total ?? 0);
            const cost = D(row._sum.costTotal ?? 0);
            return {
              name: product?.name ?? "Unknown",
              sku: product?.sku ?? "",
              quantity: Number(row._sum.quantity ?? 0),
              revenue: money(total).toString(),
              profit: money(total.sub(cost)).toString(),
            };
          }),
        },
      },
      {
        id: "top-customers",
        title: "Top customers",
        table: {
          columns: [
            { key: "name", label: "Customer" },
            { key: "company", label: "Company" },
            { key: "sales", label: "Sales", align: "right", format: "number" },
            { key: "revenue", label: "Revenue", align: "right", format: "money" },
            { key: "profit", label: "Gross profit", align: "right", format: "money" },
          ],
          rows: topCustomers.map((row) => {
            const customer = row.customerId ? customerById.get(row.customerId) : null;
            return {
              name: customer?.name ?? "Walk-in",
              company: customer?.company ?? "",
              sales: row._count,
              revenue: money(row._sum.total ?? 0).toString(),
              profit: money(row._sum.grossProfit ?? 0).toString(),
            };
          }),
        },
      },
    ],
  };
}

export async function purchaseReport(range: ReportRange): Promise<ReportResult> {
  const where: Prisma.PurchaseWhereInput = {
    status: "COMPLETED",
    date: dateWindow(range),
  };

  const [aggregate, topProducts, topVendors, daily] = await Promise.all([
    prisma.purchase.aggregate({
      where,
      _sum: { total: true, paidAmount: true, dueAmount: true },
      _count: true,
    }),
    prisma.purchaseItem.groupBy({
      by: ["productId"],
      where: { purchase: where },
      _sum: { quantity: true, total: true },
      orderBy: { _sum: { total: "desc" } },
      take: 15,
    }),
    prisma.purchase.groupBy({
      by: ["vendorId"],
      where,
      _sum: { total: true, dueAmount: true },
      _count: true,
      orderBy: { _sum: { total: "desc" } },
      take: 15,
    }),
    prisma.$queryRaw<{ bucket: Date; total: Prisma.Decimal | null; count: bigint }[]>`
      SELECT date_trunc('day', "date") AS bucket, SUM("total") AS total, COUNT(*) AS count
      FROM "Purchase"
      WHERE "status" = 'COMPLETED' AND "date" BETWEEN ${range.from} AND ${range.to}
      GROUP BY 1 ORDER BY 1
    `,
  ]);

  const products = await prisma.product.findMany({
    where: { id: { in: topProducts.map((row) => row.productId) } },
    select: { id: true, name: true, sku: true },
  });
  const productById = new Map(products.map((product) => [product.id, product]));

  const vendors = await prisma.vendor.findMany({
    where: { id: { in: topVendors.map((row) => row.vendorId) } },
    select: { id: true, name: true, company: true },
  });
  const vendorById = new Map(vendors.map((vendor) => [vendor.id, vendor]));

  return {
    title: "Purchase report",
    summary: [
      {
        label: "Purchased",
        value: money(aggregate._sum.total ?? 0).toString(),
        format: "money",
      },
      { label: "Purchases", value: String(aggregate._count), format: "number" },
      {
        label: "Paid",
        value: money(aggregate._sum.paidAmount ?? 0).toString(),
        format: "money",
      },
      {
        label: "Payable",
        value: money(aggregate._sum.dueAmount ?? 0).toString(),
        format: "money",
      },
    ],
    series: daily.map((row) => ({
      date: row.bucket.toISOString().slice(0, 10),
      purchases: Number(row.total ?? 0),
      orders: Number(row.count),
    })),
    tables: [
      {
        id: "top-products",
        title: "Most purchased products",
        table: {
          columns: [
            { key: "name", label: "Product" },
            { key: "sku", label: "SKU" },
            { key: "quantity", label: "Qty", align: "right", format: "number" },
            { key: "cost", label: "Cost", align: "right", format: "money" },
          ],
          rows: topProducts.map((row) => {
            const product = productById.get(row.productId);
            return {
              name: product?.name ?? "Unknown",
              sku: product?.sku ?? "",
              quantity: Number(row._sum.quantity ?? 0),
              cost: money(row._sum.total ?? 0).toString(),
            };
          }),
        },
      },
      {
        id: "vendors",
        title: "Vendors",
        table: {
          columns: [
            { key: "name", label: "Vendor" },
            { key: "company", label: "Company" },
            { key: "orders", label: "Orders", align: "right", format: "number" },
            { key: "total", label: "Purchased", align: "right", format: "money" },
            { key: "due", label: "Outstanding", align: "right", format: "money" },
          ],
          rows: topVendors.map((row) => {
            const vendor = vendorById.get(row.vendorId);
            return {
              name: vendor?.name ?? "Unknown",
              company: vendor?.company ?? "",
              orders: row._count,
              total: money(row._sum.total ?? 0).toString(),
              due: money(row._sum.dueAmount ?? 0).toString(),
            };
          }),
        },
      },
    ],
  };
}

export async function profitReport(range: ReportRange): Promise<ReportResult> {
  // A single month-wide bucket draws an empty-looking chart, so the bucket size
  // follows the length of the range.
  const spanDays = Math.ceil(
    (range.to.getTime() - range.from.getTime()) / (24 * 60 * 60 * 1000),
  );
  const unit = spanDays > 180 ? "month" : spanDays > 45 ? "week" : "day";

  const [sales, expenses, expenseBreakdown, monthly] = await Promise.all([
    prisma.sale.aggregate({
      where: { status: "COMPLETED", date: dateWindow(range) },
      _sum: { total: true, cogs: true, grossProfit: true },
      _count: true,
    }),
    prisma.expense.aggregate({
      where: { date: dateWindow(range) },
      _sum: { amount: true },
    }),
    prisma.expense.groupBy({
      by: ["categoryId"],
      where: { date: dateWindow(range) },
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
    }),
    prisma.$queryRaw<
      { bucket: Date; revenue: Prisma.Decimal | null; cogs: Prisma.Decimal | null }[]
    >`
      SELECT date_trunc(${unit}, "date") AS bucket,
             SUM("total") AS revenue,
             SUM("cogs")  AS cogs
      FROM "Sale"
      WHERE "status" = 'COMPLETED' AND "date" BETWEEN ${range.from} AND ${range.to}
      GROUP BY 1 ORDER BY 1
    `,
  ]);

  const expenseMonthly = await prisma.$queryRaw<
    { bucket: Date; total: Prisma.Decimal | null }[]
  >`
    SELECT date_trunc(${unit}, "date") AS bucket, SUM("amount") AS total
    FROM "Expense"
    WHERE "date" BETWEEN ${range.from} AND ${range.to}
    GROUP BY 1 ORDER BY 1
  `;
  const expenseByMonth = new Map(
    expenseMonthly.map((row) => [
      row.bucket.toISOString().slice(0, 10),
      Number(row.total ?? 0),
    ]),
  );

  const categories = await prisma.expenseCategory.findMany({
    select: { id: true, name: true },
  });
  const categoryById = new Map(
    categories.map((category) => [category.id, category.name]),
  );

  const revenue = D(sales._sum.total ?? 0);
  const cogs = D(sales._sum.cogs ?? 0);
  const grossProfit = D(sales._sum.grossProfit ?? 0);
  const expenseTotal = D(expenses._sum.amount ?? 0);
  const netProfit = grossProfit.sub(expenseTotal);

  return {
    title: "Profit & loss",
    summary: [
      { label: "Revenue", value: money(revenue).toString(), format: "money" },
      { label: "Cost of goods sold", value: money(cogs).toString(), format: "money" },
      { label: "Gross profit", value: money(grossProfit).toString(), format: "money" },
      { label: "Expenses", value: money(expenseTotal).toString(), format: "money" },
      { label: "Net profit", value: money(netProfit).toString(), format: "money" },
      {
        label: "Gross margin",
        value: marginPercent(grossProfit, revenue).toString(),
        format: "percent",
      },
      {
        label: "Net margin",
        value: marginPercent(netProfit, revenue).toString(),
        format: "percent",
      },
    ],
    series: monthly.map((row) => {
      const key = row.bucket.toISOString().slice(0, 10);
      const monthRevenue = Number(row.revenue ?? 0);
      const monthCogs = Number(row.cogs ?? 0);
      const monthExpenses = expenseByMonth.get(key) ?? 0;
      return {
        date: key,
        revenue: monthRevenue,
        cogs: monthCogs,
        grossProfit: monthRevenue - monthCogs,
        expenses: monthExpenses,
        netProfit: monthRevenue - monthCogs - monthExpenses,
      };
    }),
    tables: [
      {
        id: "statement",
        title: "Statement",
        table: {
          columns: [
            { key: "line", label: "Line" },
            { key: "amount", label: "Amount", align: "right", format: "money" },
          ],
          rows: [
            { line: "Revenue", amount: money(revenue).toString() },
            { line: "Less: cost of goods sold", amount: money(cogs.neg()).toString() },
            { line: "Gross profit", amount: money(grossProfit).toString() },
            {
              line: "Less: operating expenses",
              amount: money(expenseTotal.neg()).toString(),
            },
            { line: "Net profit", amount: money(netProfit).toString() },
          ],
        },
      },
      {
        id: "expenses",
        title: "Expenses by category",
        table: {
          columns: [
            { key: "category", label: "Category" },
            { key: "amount", label: "Amount", align: "right", format: "money" },
            { key: "share", label: "Share", align: "right", format: "percent" },
          ],
          rows: expenseBreakdown.map((row) => ({
            category: row.categoryId
              ? (categoryById.get(row.categoryId) ?? "Unknown")
              : "Uncategorised",
            amount: money(row._sum.amount ?? 0).toString(),
            share: marginPercent(row._sum.amount ?? 0, expenseTotal).toString(),
          })),
        },
      },
    ],
  };
}

export async function inventoryReport(): Promise<ReportResult> {
  const [totals, lowStock, outOfStock, byCategory, movements] = await Promise.all([
    prisma.$queryRaw<
      {
        units: Prisma.Decimal | null;
        cost: Prisma.Decimal | null;
        selling: Prisma.Decimal | null;
      }[]
    >`
      SELECT SUM("stock") AS units,
             SUM("stock" * "purchaseCost") AS cost,
             SUM("stock" * "sellingPrice") AS selling
      FROM "Product"
      WHERE "isArchived" = false AND "stock" > 0
    `,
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
        purchaseCost: true,
      },
      orderBy: { stock: "asc" },
      take: 50,
    }),
    prisma.product.findMany({
      where: { isArchived: false, isActive: true, stock: { lte: 0 } },
      select: { id: true, name: true, sku: true, minStock: true },
      take: 50,
    }),
    prisma.$queryRaw<
      {
        name: string | null;
        units: Prisma.Decimal | null;
        cost: Prisma.Decimal | null;
        selling: Prisma.Decimal | null;
      }[]
    >`
      SELECT c."name" AS name,
             SUM(p."stock") AS units,
             SUM(p."stock" * p."purchaseCost") AS cost,
             SUM(p."stock" * p."sellingPrice") AS selling
      FROM "Product" p
      LEFT JOIN "Category" c ON c."id" = p."categoryId"
      WHERE p."isArchived" = false
      GROUP BY c."name"
      ORDER BY 3 DESC NULLS LAST
    `,
    prisma.stockMovement.groupBy({
      by: ["type"],
      _sum: { quantity: true },
      _count: true,
    }),
  ]);

  const cost = D(totals[0]?.cost ?? 0);
  const selling = D(totals[0]?.selling ?? 0);

  return {
    title: "Inventory report",
    summary: [
      {
        label: "Units in stock",
        value: D(totals[0]?.units ?? 0).toString(),
        format: "number",
      },
      { label: "Cost value", value: money(cost).toString(), format: "money" },
      { label: "Selling value", value: money(selling).toString(), format: "money" },
      {
        label: "Potential profit",
        value: money(selling.sub(cost)).toString(),
        format: "money",
      },
      { label: "Low stock lines", value: String(lowStock.length), format: "number" },
      { label: "Out of stock lines", value: String(outOfStock.length), format: "number" },
    ],
    tables: [
      {
        id: "by-category",
        title: "Value by category",
        table: {
          columns: [
            { key: "category", label: "Category" },
            { key: "units", label: "Units", align: "right", format: "number" },
            { key: "cost", label: "Cost value", align: "right", format: "money" },
            { key: "selling", label: "Selling value", align: "right", format: "money" },
            { key: "profit", label: "Potential profit", align: "right", format: "money" },
          ],
          rows: byCategory.map((row) => {
            const rowCost = D(row.cost ?? 0);
            const rowSelling = D(row.selling ?? 0);
            return {
              category: row.name ?? "Uncategorised",
              units: D(row.units ?? 0).toString(),
              cost: money(rowCost).toString(),
              selling: money(rowSelling).toString(),
              profit: money(rowSelling.sub(rowCost)).toString(),
            };
          }),
        },
      },
      {
        id: "low-stock",
        title: "Low stock",
        table: {
          columns: [
            { key: "name", label: "Product" },
            { key: "sku", label: "SKU" },
            { key: "stock", label: "On hand", align: "right", format: "number" },
            { key: "minStock", label: "Reorder at", align: "right", format: "number" },
            { key: "value", label: "Stock value", align: "right", format: "money" },
          ],
          rows: lowStock.map((product) => ({
            name: product.name,
            sku: product.sku,
            stock: product.stock.toString(),
            minStock: product.minStock.toString(),
            value: money(product.stock.mul(product.purchaseCost)).toString(),
          })),
        },
      },
      {
        id: "out-of-stock",
        title: "Out of stock",
        table: {
          columns: [
            { key: "name", label: "Product" },
            { key: "sku", label: "SKU" },
            { key: "minStock", label: "Reorder at", align: "right", format: "number" },
          ],
          rows: outOfStock.map((product) => ({
            name: product.name,
            sku: product.sku,
            minStock: product.minStock.toString(),
          })),
        },
      },
      {
        id: "movements",
        title: "Stock movement summary",
        table: {
          columns: [
            { key: "type", label: "Movement type" },
            { key: "count", label: "Movements", align: "right", format: "number" },
            { key: "quantity", label: "Net quantity", align: "right", format: "number" },
          ],
          rows: movements.map((row) => ({
            type: row.type.replace(/_/g, " ").toLowerCase(),
            count: row._count,
            quantity: D(row._sum.quantity ?? 0).toString(),
          })),
        },
      },
    ],
  };
}

export async function customerReport(range: ReportRange): Promise<ReportResult> {
  const customers = await prisma.customer.findMany({
    select: {
      id: true,
      name: true,
      company: true,
      openingBalance: true,
      sales: {
        where: { status: "COMPLETED", date: dateWindow(range) },
        select: { total: true, grossProfit: true, dueAmount: true },
      },
      payments: {
        where: { date: dateWindow(range) },
        select: { amount: true },
      },
    },
  });

  const rows = customers
    .map((customer) => {
      const sold = customer.sales.reduce((sum, sale) => sum.add(sale.total), D(0));
      const profit = customer.sales.reduce(
        (sum, sale) => sum.add(sale.grossProfit),
        D(0),
      );
      const due = customer.sales.reduce((sum, sale) => sum.add(sale.dueAmount), D(0));
      const paid = customer.payments.reduce(
        (sum, payment) => sum.add(payment.amount),
        D(0),
      );
      return {
        name: customer.name,
        company: customer.company ?? "",
        sales: customer.sales.length,
        sold: money(sold).toString(),
        paid: money(paid).toString(),
        outstanding: money(due.add(customer.openingBalance)).toString(),
        profit: money(profit).toString(),
      };
    })
    .filter((row) => row.sales > 0 || Number(row.outstanding) !== 0)
    .sort((a, b) => Number(b.sold) - Number(a.sold));

  const totalSold = rows.reduce((sum, row) => sum.add(D(row.sold)), D(0));
  const totalPaid = rows.reduce((sum, row) => sum.add(D(row.paid)), D(0));
  const totalDue = rows.reduce((sum, row) => sum.add(D(row.outstanding)), D(0));

  return {
    title: "Customer report",
    summary: [
      { label: "Customers with activity", value: String(rows.length), format: "number" },
      { label: "Sold", value: money(totalSold).toString(), format: "money" },
      { label: "Received", value: money(totalPaid).toString(), format: "money" },
      { label: "Outstanding", value: money(totalDue).toString(), format: "money" },
    ],
    tables: [
      {
        id: "customers",
        title: "Customers",
        table: {
          columns: [
            { key: "name", label: "Customer" },
            { key: "company", label: "Company" },
            { key: "sales", label: "Sales", align: "right", format: "number" },
            { key: "sold", label: "Sold", align: "right", format: "money" },
            { key: "paid", label: "Received", align: "right", format: "money" },
            { key: "outstanding", label: "Outstanding", align: "right", format: "money" },
            { key: "profit", label: "Gross profit", align: "right", format: "money" },
          ],
          rows,
        },
      },
    ],
  };
}

export async function vendorReport(range: ReportRange): Promise<ReportResult> {
  const vendors = await prisma.vendor.findMany({
    select: {
      id: true,
      name: true,
      company: true,
      openingBalance: true,
      purchases: {
        where: { status: "COMPLETED", date: dateWindow(range) },
        select: { total: true, dueAmount: true },
      },
      payments: {
        where: { date: dateWindow(range) },
        select: { amount: true },
      },
    },
  });

  const rows = vendors
    .map((vendor) => {
      const bought = vendor.purchases.reduce(
        (sum, purchase) => sum.add(purchase.total),
        D(0),
      );
      const due = vendor.purchases.reduce(
        (sum, purchase) => sum.add(purchase.dueAmount),
        D(0),
      );
      const paid = vendor.payments.reduce(
        (sum, payment) => sum.add(payment.amount),
        D(0),
      );
      return {
        name: vendor.name,
        company: vendor.company ?? "",
        purchases: vendor.purchases.length,
        bought: money(bought).toString(),
        paid: money(paid).toString(),
        outstanding: money(due.add(vendor.openingBalance)).toString(),
      };
    })
    .filter((row) => row.purchases > 0 || Number(row.outstanding) !== 0)
    .sort((a, b) => Number(b.bought) - Number(a.bought));

  const totalBought = rows.reduce((sum, row) => sum.add(D(row.bought)), D(0));
  const totalPaid = rows.reduce((sum, row) => sum.add(D(row.paid)), D(0));
  const totalDue = rows.reduce((sum, row) => sum.add(D(row.outstanding)), D(0));

  return {
    title: "Vendor report",
    summary: [
      { label: "Vendors with activity", value: String(rows.length), format: "number" },
      { label: "Purchased", value: money(totalBought).toString(), format: "money" },
      { label: "Paid", value: money(totalPaid).toString(), format: "money" },
      { label: "Outstanding", value: money(totalDue).toString(), format: "money" },
    ],
    tables: [
      {
        id: "vendors",
        title: "Vendors",
        table: {
          columns: [
            { key: "name", label: "Vendor" },
            { key: "company", label: "Company" },
            { key: "purchases", label: "Orders", align: "right", format: "number" },
            { key: "bought", label: "Purchased", align: "right", format: "money" },
            { key: "paid", label: "Paid", align: "right", format: "money" },
            { key: "outstanding", label: "Outstanding", align: "right", format: "money" },
          ],
          rows,
        },
      },
    ],
  };
}

export const REPORT_TYPES = [
  "sales",
  "purchases",
  "profit",
  "inventory",
  "product",
  "branches",
  "customers",
  "vendors",
] as const;

export type ReportType = (typeof REPORT_TYPES)[number];

export async function runReport(
  type: ReportType,
  range: ReportRange,
  options: { productId?: string; branchId?: string } = {},
): Promise<ReportResult> {
  switch (type) {
    case "product":
      return productReport(range, options.productId, options.branchId);
    case "branches":
      return branchReport(range);
    case "sales":
      return salesReport(range);
    case "purchases":
      return purchaseReport(range);
    case "profit":
      return profitReport(range);
    case "inventory":
      return inventoryReport();
    case "customers":
      return customerReport(range);
    case "vendors":
      return vendorReport(range);
  }
}

/** Renders a report table as CSV, escaping quotes and separators. */
export function tableToCsv(table: ReportTable): string {
  const escape = (value: string | number | null) => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  const header = table.columns.map((column) => escape(column.label)).join(",");
  const body = table.rows
    .map((row) => table.columns.map((column) => escape(row[column.key] ?? "")).join(","))
    .join("\n");

  return `${header}\n${body}`;
}

/**
 * Everything that happened to one product: where its stock sits now, what it
 * sold and bought in the period, and the movement ledger behind those numbers.
 */
export async function productReport(
  range: ReportRange,
  productId?: string,
  branchId?: string,
): Promise<ReportResult> {
  if (!productId) {
    return {
      title: "Product report",
      summary: [],
      tables: [],
    };
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      sku: true,
      unit: true,
      stock: true,
      minStock: true,
      purchaseCost: true,
      sellingPrice: true,
    },
  });
  if (!product) throw new NotFoundError("Product not found.");

  const branchWhere = branchId ? { branchId } : {};
  const period = { gte: range.from, lte: range.to };

  const [levels, movements, soldAgg, boughtAgg] = await Promise.all([
    prisma.stockLevel.findMany({
      where: { productId, ...branchWhere },
      select: {
        quantity: true,
        branch: { select: { name: true, code: true, isDefault: true } },
      },
      orderBy: { branch: { name: "asc" } },
    }),
    prisma.stockMovement.findMany({
      where: { productId, ...branchWhere, createdAt: period },
      orderBy: { createdAt: "desc" },
      take: 500,
      select: {
        createdAt: true,
        type: true,
        quantity: true,
        balanceAfter: true,
        unitCost: true,
        reason: true,
        branch: { select: { name: true } },
        user: { select: { name: true } },
      },
    }),
    prisma.saleItem.aggregate({
      where: {
        productId,
        sale: { status: "COMPLETED", date: period, ...branchWhere },
      },
      _sum: { quantity: true, total: true, costTotal: true },
    }),
    prisma.purchaseItem.aggregate({
      where: {
        productId,
        purchase: { status: "COMPLETED", date: period, ...branchWhere },
      },
      _sum: { quantity: true, total: true },
    }),
  ]);

  const soldQty = soldAgg._sum.quantity ?? D(0);
  const soldValue = soldAgg._sum.total ?? D(0);
  const soldCost = soldAgg._sum.costTotal ?? D(0);
  const boughtQty = boughtAgg._sum.quantity ?? D(0);
  const boughtValue = boughtAgg._sum.total ?? D(0);
  const onHand = levels.reduce((sum, level) => sum.add(level.quantity), D(0));

  return {
    title: `${product.name} (${product.sku})`,
    summary: [
      { label: "On hand", value: onHand.toString(), format: "number" },
      { label: "Sold", value: soldQty.toString(), format: "number" },
      { label: "Purchased", value: boughtQty.toString(), format: "number" },
      { label: "Sales value", value: money(soldValue).toString(), format: "money" },
      {
        label: "Gross profit",
        value: money(soldValue.sub(soldCost)).toString(),
        format: "money",
      },
      {
        label: "Purchase value",
        value: money(boughtValue).toString(),
        format: "money",
      },
    ],
    tables: [
      {
        id: "branches",
        title: "Stock by branch",
        table: {
          columns: [
            { key: "branch", label: "Branch" },
            { key: "quantity", label: "On hand", align: "right", format: "number" },
          ],
          rows: levels.map((level) => ({
            branch: level.branch.isDefault
              ? `${level.branch.name} (head)`
              : level.branch.name,
            quantity: level.quantity.toString(),
          })),
        },
      },
      {
        id: "ledger",
        title: "Movement ledger",
        table: {
          columns: [
            { key: "date", label: "Date", format: "date" },
            { key: "branch", label: "Branch" },
            { key: "type", label: "Type" },
            { key: "quantity", label: "Change", align: "right", format: "number" },
            { key: "balance", label: "Balance", align: "right", format: "number" },
            { key: "unitCost", label: "Unit cost", align: "right", format: "money" },
            { key: "reason", label: "Reason" },
            { key: "user", label: "By" },
          ],
          rows: movements.map((movement) => ({
            date: movement.createdAt.toISOString(),
            branch: movement.branch.name,
            type: movement.type,
            quantity: movement.quantity.toString(),
            balance: movement.balanceAfter.toString(),
            unitCost: movement.unitCost?.toString() ?? null,
            reason: movement.reason,
            user: movement.user?.name ?? null,
          })),
        },
      },
    ],
  };
}

/** Side-by-side branch performance for the period. */
export async function branchReport(range: ReportRange): Promise<ReportResult> {
  const period = { gte: range.from, lte: range.to };
  const branches = await prisma.branch.findMany({
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    select: { id: true, name: true, code: true },
  });

  const rows = await Promise.all(
    branches.map(async (branch) => {
      const [sales, purchases, stock] = await Promise.all([
        prisma.sale.aggregate({
          where: { branchId: branch.id, status: "COMPLETED", date: period },
          _sum: { total: true, cogs: true, grossProfit: true },
          _count: true,
        }),
        prisma.purchase.aggregate({
          where: { branchId: branch.id, status: "COMPLETED", date: period },
          _sum: { total: true },
          _count: true,
        }),
        prisma.stockLevel.aggregate({
          where: { branchId: branch.id },
          _sum: { quantity: true },
        }),
      ]);

      return {
        branch: branch.name,
        code: branch.code,
        sales: sales._count,
        salesValue: money(sales._sum.total ?? D(0)).toString(),
        grossProfit: money(sales._sum.grossProfit ?? D(0)).toString(),
        purchases: purchases._count,
        purchaseValue: money(purchases._sum.total ?? D(0)).toString(),
        onHand: (stock._sum.quantity ?? D(0)).toString(),
      };
    }),
  );

  return {
    title: "Branch performance",
    summary: [
      { label: "Branches", value: String(branches.length), format: "number" },
      {
        label: "Total sales",
        value: money(
          rows.reduce((sum, row) => sum.add(D(row.salesValue)), D(0)),
        ).toString(),
        format: "money",
      },
      {
        label: "Total gross profit",
        value: money(
          rows.reduce((sum, row) => sum.add(D(row.grossProfit)), D(0)),
        ).toString(),
        format: "money",
      },
    ],
    tables: [
      {
        id: "branches",
        title: "By branch",
        table: {
          columns: [
            { key: "branch", label: "Branch" },
            { key: "code", label: "Code" },
            { key: "sales", label: "Sales", align: "right", format: "number" },
            { key: "salesValue", label: "Sales value", align: "right", format: "money" },
            {
              key: "grossProfit",
              label: "Gross profit",
              align: "right",
              format: "money",
            },
            { key: "purchases", label: "Purchases", align: "right", format: "number" },
            {
              key: "purchaseValue",
              label: "Purchase value",
              align: "right",
              format: "money",
            },
            { key: "onHand", label: "On hand", align: "right", format: "number" },
          ],
          rows,
        },
      },
    ],
  };
}
