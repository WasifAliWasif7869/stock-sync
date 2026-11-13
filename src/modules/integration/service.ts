import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/http/errors";
import { verifyPassword } from "@/lib/auth/password";
import { D, money } from "@/lib/money";
import type { IntegrationDocumentsQuery } from "@/modules/integration/schemas";

/**
 * Read-mostly facade for other StockSync services. Nothing here mutates shop
 * data; the one write (lastLoginAt on a verified login) mirrors the web login.
 */

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  isActive: true,
  branchId: true,
  role: { select: { name: true, label: true } },
} as const;

const toUser = (user: Prisma.UserGetPayload<{ select: typeof USER_SELECT }>) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  isActive: user.isActive,
  branchId: user.branchId,
  role: user.role.name,
  roleLabel: user.role.label,
});

export async function listIntegrationUsers() {
  const users = await prisma.user.findMany({
    orderBy: { name: "asc" },
    select: USER_SELECT,
  });
  return users.map(toUser);
}

export async function verifyIntegrationLogin(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { ...USER_SELECT, passwordHash: true },
  });
  const ok = await verifyPassword(
    password,
    user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva",
  );
  if (!user || !ok) {
    throw new AppError(
      "Those credentials do not match our records.",
      401,
      "invalid_credentials",
    );
  }
  if (!user.isActive) {
    throw new AppError("This account has been deactivated.", 403, "account_disabled");
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return toUser(user);
}

export async function listIntegrationBranches() {
  return prisma.branch.findMany({
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    select: { id: true, name: true, code: true, isActive: true, isDefault: true },
  });
}

export async function branchValuation(branchId: string) {
  const rows = await prisma.$queryRaw<
    {
      cost: Prisma.Decimal | null;
      selling: Prisma.Decimal | null;
      units: Prisma.Decimal | null;
      products: bigint | number | null;
    }[]
  >`
    SELECT SUM(sl."quantity" * p."purchaseCost") AS cost,
           SUM(sl."quantity" * p."sellingPrice") AS selling,
           SUM(sl."quantity")                    AS units,
           COUNT(*)                              AS products
    FROM "StockLevel" sl
    JOIN "Product" p ON p.id = sl."productId"
    WHERE sl."branchId" = ${branchId}
      AND sl."quantity" > 0
      AND p."isArchived" = false
  `;
  const row = rows[0];
  const cost = money(row?.cost ?? 0);
  const selling = money(row?.selling ?? 0);
  return {
    branchId,
    costValue: cost.toString(),
    sellingValue: selling.toString(),
    potentialProfit: money(selling.sub(cost)).toString(),
    units: D(row?.units ?? 0).toString(),
    productCount: Number(row?.products ?? 0),
  };
}

export async function listIntegrationDocuments(query: IntegrationDocumentsQuery) {
  const where = {
    status: "COMPLETED" as const,
    paidAmount: { gt: 0 },
    ...(query.id ? { id: query.id } : {}),
    ...(query.branchId ? { branchId: query.branchId } : {}),
    ...(query.since ? { date: { gte: new Date(query.since) } } : {}),
  };
  const skip = (query.page - 1) * query.pageSize;

  if (query.type === "purchase") {
    const [rows, total] = await Promise.all([
      prisma.purchase.findMany({
        where,
        orderBy: { date: "desc" },
        skip,
        take: query.pageSize,
        select: {
          id: true,
          number: true,
          date: true,
          total: true,
          paidAmount: true,
          branchId: true,
          branch: { select: { name: true } },
          vendor: { select: { name: true } },
          _count: { select: { items: true } },
        },
      }),
      prisma.purchase.count({ where }),
    ]);
    return {
      rows: rows.map((row) => ({
        id: row.id,
        type: "purchase" as const,
        number: row.number,
        date: row.date.toISOString(),
        total: row.total.toString(),
        paidAmount: row.paidAmount.toString(),
        branchId: row.branchId,
        branchName: row.branch.name,
        counterparty: row.vendor.name,
        itemCount: row._count.items,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  const [rows, total] = await Promise.all([
    prisma.sale.findMany({
      where,
      orderBy: { date: "desc" },
      skip,
      take: query.pageSize,
      select: {
        id: true,
        number: true,
        date: true,
        total: true,
        paidAmount: true,
        branchId: true,
        branch: { select: { name: true } },
        customer: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.sale.count({ where }),
  ]);
  return {
    rows: rows.map((row) => ({
      id: row.id,
      type: "sale" as const,
      number: row.number,
      date: row.date.toISOString(),
      total: row.total.toString(),
      paidAmount: row.paidAmount.toString(),
      branchId: row.branchId,
      branchName: row.branch.name,
      counterparty: row.customer?.name ?? null,
      itemCount: row._count.items,
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}
