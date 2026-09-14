import { Prisma } from "@prisma/client";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { AppError, ConflictError, NotFoundError } from "@/lib/http/errors";
import { D, money, qty, unitMoney } from "@/lib/money";
import { nextNumber } from "@/lib/sequence";
import { applyStockMovement } from "@/modules/inventory/service";
import { defaultBranchId } from "@/modules/branches/service";
import { getSettings } from "@/modules/settings/service";
import type { SaleInput, SaleListQuery } from "@/modules/sales/schemas";

interface SaleLine {
  productId: string;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  unitCost: Prisma.Decimal;
  discount: Prisma.Decimal;
  tax: Prisma.Decimal;
  total: Prisma.Decimal;
  costTotal: Prisma.Decimal;
}

/**
 * Records a sale. On completion it reduces stock, writes movements, snapshots the
 * cost of each line for COGS, raises the invoice and records the payment — all
 * atomically.
 */
export async function createSale(input: SaleInput, userId: string) {
  const settings = await getSettings();
  const date = new Date(input.date);

  const productIds = [...new Set(input.items.map((item) => item.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: {
      id: true,
      name: true,
      stock: true,
      purchaseCost: true,
      isActive: true,
      isArchived: true,
    },
  });
  if (products.length !== productIds.length) {
    throw new NotFoundError("One of the products no longer exists.");
  }

  const byId = new Map(products.map((product) => [product.id, product]));

  const lines: SaleLine[] = input.items.map((item) => {
    const product = byId.get(item.productId)!;
    if (product.isArchived || !product.isActive) {
      throw new ConflictError(`${product.name} is not available for sale.`);
    }

    const quantity = qty(item.quantity);
    const unitPrice = unitMoney(item.unitPrice);
    // Cost is captured here and never re-read, so historical profit stays true.
    const unitCost = product.purchaseCost;
    const discount = money(item.discount);
    const tax = money(item.tax);
    const total = money(unitPrice.mul(quantity).sub(discount).add(tax));

    if (total.isNegative()) {
      throw new AppError("A line total cannot be negative.", 422, "invalid_line");
    }

    return {
      productId: item.productId,
      quantity,
      unitPrice,
      unitCost,
      discount,
      tax,
      total,
      costTotal: money(unitCost.mul(quantity)),
    };
  });

  // Stock is checked up front so the user gets one clear message, then enforced
  // again inside the transaction where it actually matters.
  if (input.status === "COMPLETED") {
    const required = new Map<string, Prisma.Decimal>();
    for (const line of lines) {
      required.set(
        line.productId,
        (required.get(line.productId) ?? D(0)).add(line.quantity),
      );
    }
    for (const [productId, needed] of required) {
      const product = byId.get(productId)!;
      if (product.stock.lessThan(needed)) {
        throw new ConflictError(
          `Not enough stock for ${product.name}. Available: ${product.stock.toString()}, requested: ${needed.toString()}.`,
        );
      }
    }
  }

  const subtotal = money(lines.reduce((sum, line) => sum.add(line.total), D(0)));
  const discount = money(input.discount);
  const tax = money(input.tax);
  const total = money(subtotal.sub(discount).add(tax));

  if (total.isNegative()) {
    throw new AppError("The sale total cannot be negative.", 422, "invalid_total");
  }

  const paidAmount = money(input.paidAmount);
  if (paidAmount.greaterThan(total)) {
    throw new AppError(
      "The paid amount is greater than the sale total.",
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

  const cogs = money(lines.reduce((sum, line) => sum.add(line.costTotal), D(0)));
  const grossProfit = money(total.sub(cogs));

  return prisma.$transaction(async (tx) => {
    const number = await nextNumber(tx, "sale", settings.salePrefix);

    const branchId = input.branchId ?? (await defaultBranchId(tx));

    const sale = await tx.sale.create({
      data: {
        number,
        customerId: input.customerId,
        branchId,
        date,
        status: input.status,
        subtotal,
        discount,
        tax,
        total,
        paidAmount,
        dueAmount,
        paymentStatus,
        cogs,
        grossProfit,
        notes: input.notes ?? null,
        createdById: userId,
        items: {
          create: lines.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            unitCost: line.unitCost,
            discount: line.discount,
            tax: line.tax,
            total: line.total,
            costTotal: line.costTotal,
          })),
        },
      },
    });

    if (input.status !== "COMPLETED") return sale;

    for (const line of lines) {
      await applyStockMovement(tx, {
        productId: line.productId,
        branchId: sale.branchId,
        quantity: line.quantity,
        type: "SALE",
        referenceType: "SALE",
        referenceId: sale.id,
        reason: `Sale ${sale.number}`,
        unitCost: line.unitCost,
        userId,
        createdAt: date,
      });
    }

    let invoiceId: string | null = null;
    if (input.createInvoice) {
      const invoiceNumber = await nextNumber(tx, "invoice", settings.invoicePrefix);
      const dueDate = new Date(date);
      dueDate.setDate(dueDate.getDate() + input.dueDays);

      const invoice = await tx.invoice.create({
        data: {
          number: invoiceNumber,
          saleId: sale.id,
          customerId: input.customerId,
          issueDate: date,
          dueDate,
          status: dueAmount.isZero()
            ? "PAID"
            : paidAmount.greaterThan(0)
              ? "PARTIAL"
              : "SENT",
          subtotal,
          discount,
          tax,
          total,
          paidAmount,
          dueAmount,
          notes: settings.invoiceNotes,
          terms: settings.invoiceTerms,
        },
      });
      invoiceId = invoice.id;
    }

    if (paidAmount.greaterThan(0)) {
      const paymentNumber = await nextNumber(tx, "payment", settings.paymentPrefix);
      await tx.payment.create({
        data: {
          number: paymentNumber,
          direction: "INCOMING",
          amount: paidAmount,
          method: input.paymentMethod,
          reference: input.paymentReference ?? `Against ${sale.number}`,
          date,
          customerId: input.customerId,
          saleId: sale.id,
          invoiceId,
          createdById: userId,
        },
      });
    }

    return sale;
  }, TX_OPTIONS);
}

/** Cancels a sale and returns its stock to inventory. */
export async function cancelSale(id: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({ where: { id }, include: { items: true } });
    if (!sale) throw new NotFoundError("Sale not found.");
    if (sale.status === "CANCELLED") {
      throw new ConflictError("This sale is already cancelled.");
    }

    if (sale.status === "COMPLETED") {
      for (const item of sale.items) {
        await applyStockMovement(tx, {
          productId: item.productId,
          branchId: sale.branchId,
          quantity: item.quantity,
          direction: "in",
          type: "SALES_RETURN",
          referenceType: "SALE",
          referenceId: sale.id,
          reason: `Cancelled sale ${sale.number}`,
          unitCost: item.unitCost,
          userId,
        });
      }
    }

    await tx.payment.deleteMany({ where: { saleId: sale.id } });
    await tx.invoice.updateMany({
      where: { saleId: sale.id },
      data: { status: "CANCELLED", paidAmount: D(0), dueAmount: D(0) },
    });

    return tx.sale.update({
      where: { id },
      data: {
        status: "CANCELLED",
        paidAmount: D(0),
        dueAmount: D(0),
        paymentStatus: "UNPAID",
        cogs: D(0),
        grossProfit: D(0),
      },
    });
  }, TX_OPTIONS);
}

export async function deleteSale(id: string, userId: string) {
  await cancelSale(id, userId).catch((error) => {
    if (error instanceof ConflictError) return null;
    throw error;
  });
  await prisma.sale.delete({ where: { id } });
  return { deleted: true };
}

export async function listSales(query: SaleListQuery, canSeeProfit: boolean) {
  const where: Prisma.SaleWhereInput = {
    ...(query.status !== "all" ? { status: query.status } : {}),
    ...(query.paymentStatus !== "all" ? { paymentStatus: query.paymentStatus } : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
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
            { customer: { name: { contains: query.q, mode: "insensitive" } } },
            { customer: { company: { contains: query.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [rows, total, aggregate] = await Promise.all([
    prisma.sale.findMany({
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
        grossProfit: true,
        customer: { select: { id: true, name: true, company: true } },
        invoice: { select: { id: true, number: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.sale.count({ where }),
    prisma.sale.aggregate({
      where: { ...where, status: "COMPLETED" },
      _sum: {
        total: true,
        paidAmount: true,
        dueAmount: true,
        cogs: true,
        grossProfit: true,
      },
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
      grossProfit: canSeeProfit ? row.grossProfit.toString() : null,
      customer: row.customer,
      invoice: row.invoice,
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
      cogs: canSeeProfit ? money(aggregate._sum.cogs ?? 0).toString() : null,
      grossProfit: canSeeProfit
        ? money(aggregate._sum.grossProfit ?? 0).toString()
        : null,
    },
    canSeeProfit,
  };
}

export async function getSale(id: string, canSeeProfit: boolean) {
  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      customer: true,
      createdBy: { select: { id: true, name: true } },
      invoice: { select: { id: true, number: true, status: true, dueDate: true } },
      items: {
        include: { product: { select: { id: true, name: true, sku: true, unit: true } } },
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
  if (!sale) throw new NotFoundError("Sale not found.");

  if (canSeeProfit) return sale;

  return {
    ...sale,
    cogs: D(0),
    grossProfit: D(0),
    items: sale.items.map((item) => ({ ...item, unitCost: D(0), costTotal: D(0) })),
  };
}
