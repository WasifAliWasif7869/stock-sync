import { Prisma } from "@prisma/client";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { AppError, ConflictError, NotFoundError } from "@/lib/http/errors";
import { D, money, qty, unitMoney } from "@/lib/money";
import { nextNumber } from "@/lib/sequence";
import { applyStockMovement } from "@/modules/inventory/service";
import { defaultBranchId } from "@/modules/branches/service";
import { getSettings } from "@/modules/settings/service";
import type { PurchaseInput, PurchaseListQuery } from "@/modules/purchases/schemas";

interface LineTotals {
  productId: string;
  quantity: Prisma.Decimal;
  unitCost: Prisma.Decimal;
  discount: Prisma.Decimal;
  tax: Prisma.Decimal;
  total: Prisma.Decimal;
}

function computeLines(items: PurchaseInput["items"]): LineTotals[] {
  return items.map((item) => {
    const quantity = qty(item.quantity);
    const unitCost = unitMoney(item.unitCost);
    const discount = money(item.discount);
    const tax = money(item.tax);
    const total = money(unitCost.mul(quantity).sub(discount).add(tax));
    if (total.isNegative()) {
      throw new AppError("A line total cannot be negative.", 422, "invalid_line");
    }
    return { productId: item.productId, quantity, unitCost, discount, tax, total };
  });
}

function computeTotals(lines: LineTotals[], input: PurchaseInput) {
  const subtotal = money(lines.reduce((sum, line) => sum.add(line.total), D(0)));
  const discount = money(input.discount);
  const tax = money(input.tax);
  const total = money(subtotal.sub(discount).add(tax));

  if (total.isNegative()) {
    throw new AppError("The purchase total cannot be negative.", 422, "invalid_total");
  }

  const paidAmount = money(input.paidAmount);
  if (paidAmount.greaterThan(total)) {
    throw new AppError(
      "The paid amount is greater than the purchase total.",
      422,
      "overpaid",
    );
  }

  const dueAmount = money(total.sub(paidAmount));
  const paymentStatus = dueAmount.isZero()
    ? ("PAID" as const)
    : paidAmount.isZero()
      ? ("UNPAID" as const)
      : ("PARTIAL" as const);

  return { subtotal, discount, tax, total, paidAmount, dueAmount, paymentStatus };
}

/**
 * Records a purchase. When completed it also raises stock, writes a movement per
 * line and records the vendor payment — all inside one transaction so a failure
 * anywhere leaves nothing behind.
 */
export async function createPurchase(input: PurchaseInput, userId: string) {
  const lines = computeLines(input.items);
  const totals = computeTotals(lines, input);
  const settings = await getSettings();
  const date = new Date(input.date);

  const productIds = [...new Set(lines.map((line) => line.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, isArchived: true, name: true },
  });
  if (products.length !== productIds.length) {
    throw new NotFoundError("One of the products no longer exists.");
  }
  const archived = products.find((product) => product.isArchived);
  if (archived) {
    throw new ConflictError(`${archived.name} is archived and cannot be purchased.`);
  }

  return prisma.$transaction(async (tx) => {
    const number = await nextNumber(tx, "purchase", settings.purchasePrefix);

    const branchId = input.branchId ?? (await defaultBranchId(tx));

    const purchase = await tx.purchase.create({
      data: {
        number,
        vendorId: input.vendorId,
        branchId,
        date,
        status: input.status,
        subtotal: totals.subtotal,
        discount: totals.discount,
        tax: totals.tax,
        total: totals.total,
        paidAmount: totals.paidAmount,
        dueAmount: totals.dueAmount,
        paymentStatus: totals.paymentStatus,
        notes: input.notes ?? null,
        createdById: userId,
        items: {
          create: lines.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
            unitCost: line.unitCost,
            discount: line.discount,
            tax: line.tax,
            total: line.total,
          })),
        },
      },
    });

    if (input.status === "COMPLETED") {
      for (const line of lines) {
        await applyStockMovement(tx, {
          productId: line.productId,
          branchId: purchase.branchId,
          quantity: line.quantity,
          type: "PURCHASE",
          referenceType: "PURCHASE",
          referenceId: purchase.id,
          reason: `Purchase ${purchase.number}`,
          unitCost: line.unitCost,
          userId,
          createdAt: date,
        });

        // The latest landed cost becomes the product's standing purchase cost.
        await tx.product.update({
          where: { id: line.productId },
          data: { purchaseCost: line.unitCost },
        });
      }

      if (totals.paidAmount.greaterThan(0)) {
        const paymentNumber = await nextNumber(tx, "payment", settings.paymentPrefix);
        await tx.payment.create({
          data: {
            number: paymentNumber,
            direction: "OUTGOING",
            amount: totals.paidAmount,
            method: input.paymentMethod,
            reference: input.paymentReference ?? `Against ${purchase.number}`,
            date,
            vendorId: input.vendorId,
            purchaseId: purchase.id,
            createdById: userId,
          },
        });
      }
    }

    return purchase;
  }, TX_OPTIONS);
}

export async function cancelPurchase(id: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const purchase = await tx.purchase.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!purchase) throw new NotFoundError("Purchase not found.");
    if (purchase.status === "CANCELLED") {
      throw new ConflictError("This purchase is already cancelled.");
    }

    if (purchase.status === "COMPLETED") {
      for (const item of purchase.items) {
        await applyStockMovement(tx, {
          productId: item.productId,
          branchId: purchase.branchId,
          quantity: item.quantity,
          direction: "out",
          type: "PURCHASE_RETURN",
          referenceType: "PURCHASE",
          referenceId: purchase.id,
          reason: `Cancelled purchase ${purchase.number}`,
          unitCost: item.unitCost,
          userId,
          allowNegative: true,
        });
      }
    }

    await tx.payment.deleteMany({ where: { purchaseId: purchase.id } });

    return tx.purchase.update({
      where: { id },
      data: {
        status: "CANCELLED",
        paidAmount: D(0),
        dueAmount: D(0),
        paymentStatus: "UNPAID",
      },
    });
  }, TX_OPTIONS);
}

export async function deletePurchase(id: string, userId: string) {
  await cancelPurchase(id, userId).catch((error) => {
    if (error instanceof ConflictError) return null;
    throw error;
  });
  await prisma.purchase.delete({ where: { id } });
  return { deleted: true };
}

export async function listPurchases(query: PurchaseListQuery) {
  const where: Prisma.PurchaseWhereInput = {
    ...(query.status !== "all" ? { status: query.status } : {}),
    ...(query.paymentStatus !== "all" ? { paymentStatus: query.paymentStatus } : {}),
    ...(query.vendorId ? { vendorId: query.vendorId } : {}),
    ...(query.from || query.to
      ? {
          date: {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          },
        }
      : {}),
    ...(query.q
      ? {
          OR: [
            { number: { contains: query.q, mode: "insensitive" } },
            { notes: { contains: query.q, mode: "insensitive" } },
            { vendor: { name: { contains: query.q, mode: "insensitive" } } },
            { vendor: { company: { contains: query.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [rows, total, aggregate] = await Promise.all([
    prisma.purchase.findMany({
      where,
      orderBy: { [query.sort]: query.direction },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: {
        id: true,
        number: true,
        date: true,
        status: true,
        total: true,
        paidAmount: true,
        dueAmount: true,
        paymentStatus: true,
        vendor: { select: { id: true, name: true, company: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.purchase.count({ where }),
    prisma.purchase.aggregate({
      where: { ...where, status: "COMPLETED" },
      _sum: { total: true, paidAmount: true, dueAmount: true },
    }),
  ]);

  return {
    rows: rows.map((row) => ({
      id: row.id,
      number: row.number,
      date: row.date.toISOString(),
      status: row.status,
      total: row.total.toString(),
      paidAmount: row.paidAmount.toString(),
      dueAmount: row.dueAmount.toString(),
      paymentStatus: row.paymentStatus,
      vendor: row.vendor,
      itemCount: row._count.items,
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    summary: {
      total: money(aggregate._sum.total ?? 0).toString(),
      paid: money(aggregate._sum.paidAmount ?? 0).toString(),
      due: money(aggregate._sum.dueAmount ?? 0).toString(),
    },
  };
}

export async function getPurchase(id: string) {
  const purchase = await prisma.purchase.findUnique({
    where: { id },
    include: {
      vendor: true,
      createdBy: { select: { id: true, name: true } },
      items: {
        include: {
          product: { select: { id: true, name: true, sku: true, unit: true } },
        },
      },
      payments: {
        orderBy: { date: "desc" },
        select: {
          id: true,
          number: true,
          amount: true,
          method: true,
          reference: true,
          date: true,
        },
      },
    },
  });
  if (!purchase) throw new NotFoundError("Purchase not found.");
  return purchase;
}
