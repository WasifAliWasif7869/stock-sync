import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { D, money } from "@/lib/money";
import type {
  PartyInput,
  PartyListQuery,
  PartyUpdateInput,
} from "@/modules/vendors/schemas";

export interface VendorListItem {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  isActive: boolean;
  createdAt: string;
  purchaseCount: number;
  totalPurchased: string;
  totalPaid: string;
  outstanding: string;
}

interface VendorTotalsRow {
  vendorId: string;
  purchases: Prisma.Decimal | null;
  paid: Prisma.Decimal | null;
  due: Prisma.Decimal | null;
  count: bigint | number;
}

async function vendorTotals(ids: string[]): Promise<Map<string, VendorTotalsRow>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.$queryRaw<VendorTotalsRow[]>`
    SELECT "vendorId",
           SUM("total")      AS purchases,
           SUM("paidAmount") AS paid,
           SUM("dueAmount")  AS due,
           COUNT(*)          AS count
    FROM "Purchase"
    WHERE "status" = 'COMPLETED' AND "vendorId" = ANY(${ids})
    GROUP BY "vendorId"
  `;
  return new Map(rows.map((row) => [row.vendorId, row]));
}

export async function listVendors(query: PartyListQuery) {
  const where: Prisma.VendorWhereInput = {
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

  const [vendors, total] = await Promise.all([
    prisma.vendor.findMany({
      where,
      ...(computedSort
        ? {}
        : {
            orderBy: { [query.sort]: query.direction },
            skip: (query.page - 1) * query.pageSize,
            take: query.pageSize,
          }),
    }),
    prisma.vendor.count({ where }),
  ]);

  const totals = await vendorTotals(vendors.map((vendor) => vendor.id));

  let rows: VendorListItem[] = vendors.map((vendor) => {
    const row = totals.get(vendor.id);
    const outstanding = D(row?.due ?? 0).add(vendor.openingBalance);
    return {
      id: vendor.id,
      name: vendor.name,
      company: vendor.company,
      phone: vendor.phone,
      email: vendor.email,
      isActive: vendor.isActive,
      createdAt: vendor.createdAt.toISOString(),
      purchaseCount: Number(row?.count ?? 0),
      totalPurchased: money(row?.purchases ?? 0).toString(),
      totalPaid: money(row?.paid ?? 0).toString(),
      outstanding: money(outstanding).toString(),
    };
  });

  if (query.balance === "outstanding")
    rows = rows.filter((row) => Number(row.outstanding) > 0);
  if (query.balance === "settled")
    rows = rows.filter((row) => Number(row.outstanding) <= 0);

  if (computedSort) {
    const key = query.sort === "total" ? "totalPurchased" : "outstanding";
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

export interface LedgerEntry {
  id: string;
  date: string;
  type: "OPENING" | "PURCHASE" | "SALE" | "PAYMENT" | "INVOICE";
  reference: string;
  description: string;
  debit: string;
  credit: string;
  balance: string;
  href: string | null;
}

export async function getVendor(id: string) {
  const vendor = await prisma.vendor.findUnique({ where: { id } });
  if (!vendor) throw new NotFoundError("Vendor not found.");

  const [purchases, payments] = await Promise.all([
    prisma.purchase.findMany({
      where: { vendorId: id },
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
        _count: { select: { items: true } },
      },
    }),
    prisma.payment.findMany({
      where: { vendorId: id },
      orderBy: { date: "desc" },
      select: {
        id: true,
        number: true,
        date: true,
        amount: true,
        method: true,
        reference: true,
        purchase: { select: { id: true, number: true } },
      },
    }),
  ]);

  const completed = purchases.filter((purchase) => purchase.status === "COMPLETED");
  const totalPurchased = completed.reduce((sum, p) => sum.add(p.total), D(0));
  const totalPaid = payments.reduce((sum, p) => sum.add(p.amount), D(0));
  const outstanding = totalPurchased.add(vendor.openingBalance).sub(totalPaid);

  const ledger = buildLedger({
    openingBalance: vendor.openingBalance,
    openingDate: vendor.createdAt,
    // Purchases increase what we owe the vendor.
    debits: payments.map((payment) => ({
      id: payment.id,
      date: payment.date,
      type: "PAYMENT" as const,
      reference: payment.number,
      description: payment.purchase
        ? `Payment against ${payment.purchase.number}`
        : `Payment · ${payment.method.toLowerCase()}`,
      amount: payment.amount,
      href: "/dashboard/payments",
    })),
    credits: completed.map((purchase) => ({
      id: purchase.id,
      date: purchase.date,
      type: "PURCHASE" as const,
      reference: purchase.number,
      description: `Purchase · ${purchase._count.items} item(s)`,
      amount: purchase.total,
      href: `/dashboard/purchases/${purchase.id}`,
    })),
  });

  return {
    vendor: {
      ...vendor,
      openingBalance: vendor.openingBalance.toString(),
      createdAt: vendor.createdAt.toISOString(),
      updatedAt: vendor.updatedAt.toISOString(),
    },
    summary: {
      totalPurchased: money(totalPurchased).toString(),
      totalPaid: money(totalPaid).toString(),
      outstanding: money(outstanding).toString(),
      purchaseCount: completed.length,
      paymentCount: payments.length,
    },
    purchases: purchases.map((purchase) => ({
      ...purchase,
      date: purchase.date.toISOString(),
      total: purchase.total.toString(),
      paidAmount: purchase.paidAmount.toString(),
      dueAmount: purchase.dueAmount.toString(),
      itemCount: purchase._count.items,
    })),
    payments: payments.map((payment) => ({
      ...payment,
      date: payment.date.toISOString(),
      amount: payment.amount.toString(),
    })),
    ledger,
  };
}

interface LedgerSource {
  id: string;
  date: Date;
  type: LedgerEntry["type"];
  reference: string;
  description: string;
  amount: Prisma.Decimal;
  href: string | null;
}

/**
 * Builds a running-balance ledger. `credits` increase the balance owed by the
 * party's counterparty, `debits` reduce it.
 */
export function buildLedger({
  openingBalance,
  openingDate,
  debits,
  credits,
}: {
  openingBalance: Prisma.Decimal;
  openingDate: Date;
  debits: LedgerSource[];
  credits: LedgerSource[];
}): LedgerEntry[] {
  const entries: (LedgerSource & { isCredit: boolean })[] = [
    ...credits.map((entry) => ({ ...entry, isCredit: true })),
    ...debits.map((entry) => ({ ...entry, isCredit: false })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime());

  let balance = D(openingBalance);
  const ledger: LedgerEntry[] = [];

  if (!balance.isZero()) {
    ledger.push({
      id: "opening",
      date: openingDate.toISOString(),
      type: "OPENING",
      reference: "—",
      description: "Opening balance",
      debit: "0",
      credit: money(balance).toString(),
      balance: money(balance).toString(),
      href: null,
    });
  }

  for (const entry of entries) {
    balance = entry.isCredit ? balance.add(entry.amount) : balance.sub(entry.amount);
    ledger.push({
      id: entry.id,
      date: entry.date.toISOString(),
      type: entry.type,
      reference: entry.reference,
      description: entry.description,
      debit: entry.isCredit ? "0" : money(entry.amount).toString(),
      credit: entry.isCredit ? money(entry.amount).toString() : "0",
      balance: money(balance).toString(),
      href: entry.href,
    });
  }

  return ledger.reverse();
}

export async function createVendor(input: PartyInput) {
  return prisma.vendor.create({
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

export async function updateVendor(id: string, input: PartyUpdateInput) {
  return prisma.vendor.update({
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

export async function deleteVendor(id: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { id },
    select: { _count: { select: { purchases: true, payments: true } } },
  });
  if (!vendor) throw new NotFoundError("Vendor not found.");

  if (vendor._count.purchases > 0 || vendor._count.payments > 0) {
    throw new ConflictError(
      "This vendor has purchase or payment history. Deactivate them instead.",
    );
  }

  await prisma.vendor.delete({ where: { id } });
  return { deleted: true };
}

export async function searchVendors(term: string | undefined, take = 20) {
  return prisma.vendor.findMany({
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
