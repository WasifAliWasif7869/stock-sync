import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { D, money } from "@/lib/money";
import { buildLedger } from "@/modules/vendors/service";
import type {
  CustomerInput,
  CustomerListQuery,
  CustomerUpdateInput,
} from "@/modules/customers/schemas";

export interface CustomerListItem {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  isActive: boolean;
  createdAt: string;
  saleCount: number;
  totalSold: string;
  totalPaid: string;
  outstanding: string;
}

interface CustomerTotalsRow {
  customerId: string;
  sales: Prisma.Decimal | null;
  paid: Prisma.Decimal | null;
  due: Prisma.Decimal | null;
  count: bigint | number;
}

async function customerTotals(ids: string[]): Promise<Map<string, CustomerTotalsRow>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.$queryRaw<CustomerTotalsRow[]>`
    SELECT "customerId",
           SUM("total")      AS sales,
           SUM("paidAmount") AS paid,
           SUM("dueAmount")  AS due,
           COUNT(*)          AS count
    FROM "Sale"
    WHERE "status" = 'COMPLETED' AND "customerId" = ANY(${ids})
    GROUP BY "customerId"
  `;
  return new Map(rows.map((row) => [row.customerId, row]));
}

export async function listCustomers(query: CustomerListQuery) {
  const where: Prisma.CustomerWhereInput = {
    ...(query.status === "active" ? { isActive: true } : {}),
    ...(query.status === "inactive" ? { isActive: false } : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { company: { contains: query.q, mode: "insensitive" } },
            { phone: { contains: query.q } },
            { email: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const computedSort = query.sort === "outstanding" || query.sort === "total";

  const [customers, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      ...(computedSort
        ? {}
        : {
            orderBy: { [query.sort]: query.direction },
            skip: (query.page - 1) * query.pageSize,
            take: query.pageSize,
          }),
    }),
    prisma.customer.count({ where }),
  ]);

  const totals = await customerTotals(customers.map((customer) => customer.id));

  let rows: CustomerListItem[] = customers.map((customer) => {
    const row = totals.get(customer.id);
    const outstanding = D(row?.due ?? 0).add(customer.openingBalance);
    return {
      id: customer.id,
      name: customer.name,
      company: customer.company,
      phone: customer.phone,
      email: customer.email,
      isActive: customer.isActive,
      createdAt: customer.createdAt.toISOString(),
      saleCount: Number(row?.count ?? 0),
      totalSold: money(row?.sales ?? 0).toString(),
      totalPaid: money(row?.paid ?? 0).toString(),
      outstanding: money(outstanding).toString(),
    };
  });

  if (query.balance === "outstanding")
    rows = rows.filter((row) => Number(row.outstanding) > 0);
  if (query.balance === "settled")
    rows = rows.filter((row) => Number(row.outstanding) <= 0);

  if (computedSort) {
    const key = query.sort === "total" ? "totalSold" : "outstanding";
    rows.sort((a, b) =>
      query.direction === "asc"
        ? Number(a[key]) - Number(b[key])
        : Number(b[key]) - Number(a[key]),
    );
    rows = rows.slice((query.page - 1) * query.pageSize, query.page * query.pageSize);
  }

  return {
    rows,
    total: query.balance === "all" ? total : rows.length,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getCustomer(id: string, canSeeProfit: boolean) {
  const customer = await prisma.customer.findUnique({ where: { id } });
  if (!customer) throw new NotFoundError("Customer not found.");

  const [sales, payments, invoices] = await Promise.all([
    prisma.sale.findMany({
      where: { customerId: id },
      orderBy: { date: "desc" },
      select: {
        id: true,
        number: true,
        date: true,
        status: true,
        total: true,
        paidAmount: true,
        dueAmount: true,
        paymentStatus: true,
        grossProfit: true,
        _count: { select: { items: true } },
      },
    }),
    prisma.payment.findMany({
      where: { customerId: id },
      orderBy: { date: "desc" },
      select: {
        id: true,
        number: true,
        date: true,
        amount: true,
        method: true,
        reference: true,
        sale: { select: { id: true, number: true } },
      },
    }),
    prisma.invoice.findMany({
      where: { customerId: id },
      orderBy: { issueDate: "desc" },
      select: {
        id: true,
        number: true,
        issueDate: true,
        dueDate: true,
        status: true,
        total: true,
        paidAmount: true,
        dueAmount: true,
      },
    }),
  ]);

  const completed = sales.filter((sale) => sale.status === "COMPLETED");
  const totalSold = completed.reduce((sum, sale) => sum.add(sale.total), D(0));
  const totalPaid = payments.reduce((sum, payment) => sum.add(payment.amount), D(0));
  const outstanding = totalSold.add(customer.openingBalance).sub(totalPaid);
  const grossProfit = completed.reduce((sum, sale) => sum.add(sale.grossProfit), D(0));

  const ledger = buildLedger({
    openingBalance: customer.openingBalance,
    openingDate: customer.createdAt,
    debits: payments.map((payment) => ({
      id: payment.id,
      date: payment.date,
      type: "PAYMENT" as const,
      reference: payment.number,
      description: payment.sale
        ? `Payment against ${payment.sale.number}`
        : `Payment · ${payment.method.toLowerCase()}`,
      amount: payment.amount,
      href: "/dashboard/payments",
    })),
    credits: completed.map((sale) => ({
      id: sale.id,
      date: sale.date,
      type: "SALE" as const,
      reference: sale.number,
      description: `Sale · ${sale._count.items} item(s)`,
      amount: sale.total,
      href: `/dashboard/sales/${sale.id}`,
    })),
  });

  return {
    customer: {
      ...customer,
      openingBalance: customer.openingBalance.toString(),
      createdAt: customer.createdAt.toISOString(),
      updatedAt: customer.updatedAt.toISOString(),
    },
    summary: {
      totalSold: money(totalSold).toString(),
      totalPaid: money(totalPaid).toString(),
      outstanding: money(outstanding).toString(),
      grossProfit: canSeeProfit ? money(grossProfit).toString() : null,
      saleCount: completed.length,
      paymentCount: payments.length,
      invoiceCount: invoices.length,
    },
    sales: sales.map((sale) => ({
      ...sale,
      date: sale.date.toISOString(),
      total: sale.total.toString(),
      paidAmount: sale.paidAmount.toString(),
      dueAmount: sale.dueAmount.toString(),
      grossProfit: canSeeProfit ? sale.grossProfit.toString() : null,
      itemCount: sale._count.items,
    })),
    payments: payments.map((payment) => ({
      ...payment,
      date: payment.date.toISOString(),
      amount: payment.amount.toString(),
    })),
    invoices: invoices.map((invoice) => ({
      ...invoice,
      issueDate: invoice.issueDate.toISOString(),
      dueDate: invoice.dueDate?.toISOString() ?? null,
      total: invoice.total.toString(),
      paidAmount: invoice.paidAmount.toString(),
      dueAmount: invoice.dueAmount.toString(),
    })),
    ledger,
  };
}

export async function createCustomer(input: CustomerInput) {
  return prisma.customer.create({
    data: {
      name: input.name,
      company: input.company,
      phone: input.phone,
      email: input.email,
      address: input.address,
      notes: input.notes,
      isActive: input.isActive,
      openingBalance: money(input.openingBalance),
    },
  });
}

export async function updateCustomer(id: string, input: CustomerUpdateInput) {
  return prisma.customer.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.company !== undefined ? { company: input.company } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.openingBalance !== undefined
        ? { openingBalance: money(input.openingBalance) }
        : {}),
    },
  });
}

export async function deleteCustomer(id: string) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    select: { _count: { select: { sales: true, payments: true, invoices: true } } },
  });
  if (!customer) throw new NotFoundError("Customer not found.");

  if (
    customer._count.sales > 0 ||
    customer._count.payments > 0 ||
    customer._count.invoices > 0
  ) {
    throw new ConflictError(
      "This customer has sales or payment history. Deactivate them instead.",
    );
  }

  await prisma.customer.delete({ where: { id } });
  return { deleted: true };
}

export async function searchCustomers(term: string | undefined, take = 20) {
  return prisma.customer.findMany({
    where: {
      isActive: true,
      ...(term
        ? {
            OR: [
              { name: { contains: term, mode: "insensitive" } },
              { company: { contains: term, mode: "insensitive" } },
              { phone: { contains: term } },
            ],
          }
        : {}),
    },
    select: { id: true, name: true, company: true, phone: true },
    orderBy: { name: "asc" },
    take,
  });
}
