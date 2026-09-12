import { Prisma } from "@prisma/client";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import type { Tx } from "@/lib/prisma";
import { AppError, NotFoundError } from "@/lib/http/errors";
import { D, money } from "@/lib/money";
import { nextNumber } from "@/lib/sequence";
import { getSettings } from "@/modules/settings/service";
import type { PaymentInput, PaymentListQuery } from "@/modules/payments/schemas";

/** Recomputes paid/due/status on a sale and its invoice from its payments. */
async function resyncSale(tx: Tx, saleId: string) {
  const sale = await tx.sale.findUnique({
    where: { id: saleId },
    select: { total: true, status: true },
  });
  if (!sale) return;

  const paid = await tx.payment.aggregate({
    where: { saleId, direction: "INCOMING" },
    _sum: { amount: true },
  });

  const paidAmount = money(paid._sum.amount ?? 0);
  const dueAmount = money(sale.total.sub(paidAmount));
  const paymentStatus = dueAmount.lessThanOrEqualTo(0)
    ? "PAID"
    : paidAmount.isZero()
      ? "UNPAID"
      : "PARTIAL";

  await tx.sale.update({
    where: { id: saleId },
    data: {
      paidAmount,
      dueAmount: dueAmount.isNegative() ? D(0) : dueAmount,
      paymentStatus,
    },
  });

  const invoice = await tx.invoice.findUnique({
    where: { saleId },
    select: { id: true, dueDate: true, status: true },
  });
  if (!invoice || invoice.status === "CANCELLED") return;

  const overdue =
    invoice.dueDate && invoice.dueDate.getTime() < Date.now() && dueAmount.greaterThan(0);

  await tx.invoice.update({
    where: { id: invoice.id },
    data: {
      paidAmount,
      dueAmount: dueAmount.isNegative() ? D(0) : dueAmount,
      status:
        paymentStatus === "PAID"
          ? "PAID"
          : overdue
            ? "OVERDUE"
            : paymentStatus === "PARTIAL"
              ? "PARTIAL"
              : "SENT",
    },
  });
}

/** Recomputes paid/due/status on a purchase from its payments. */
async function resyncPurchase(tx: Tx, purchaseId: string) {
  const purchase = await tx.purchase.findUnique({
    where: { id: purchaseId },
    select: { total: true },
  });
  if (!purchase) return;

  const paid = await tx.payment.aggregate({
    where: { purchaseId, direction: "OUTGOING" },
    _sum: { amount: true },
  });

  const paidAmount = money(paid._sum.amount ?? 0);
  const dueAmount = money(purchase.total.sub(paidAmount));

  await tx.purchase.update({
    where: { id: purchaseId },
    data: {
      paidAmount,
      dueAmount: dueAmount.isNegative() ? D(0) : dueAmount,
      paymentStatus: dueAmount.lessThanOrEqualTo(0)
        ? "PAID"
        : paidAmount.isZero()
          ? "UNPAID"
          : "PARTIAL",
    },
  });
}

export async function createPayment(input: PaymentInput, userId: string) {
  const settings = await getSettings();
  const amount = money(input.amount);

  return prisma.$transaction(async (tx) => {
    // Resolve the related party from the document when it was not passed directly.
    let customerId = input.customerId ?? null;
    let vendorId = input.vendorId ?? null;
    let saleId = input.saleId ?? null;

    if (input.invoiceId && !saleId) {
      const invoice = await tx.invoice.findUnique({
        where: { id: input.invoiceId },
        select: { saleId: true, customerId: true, dueAmount: true },
      });
      if (!invoice) throw new NotFoundError("Invoice not found.");
      saleId = invoice.saleId;
      customerId = customerId ?? invoice.customerId;
    }

    if (saleId) {
      const sale = await tx.sale.findUnique({
        where: { id: saleId },
        select: { customerId: true, dueAmount: true, status: true },
      });
      if (!sale) throw new NotFoundError("Sale not found.");
      if (sale.status !== "COMPLETED") {
        throw new AppError(
          "Only completed sales can take payments.",
          409,
          "invalid_state",
        );
      }
      if (amount.greaterThan(sale.dueAmount)) {
        throw new AppError(
          `That is more than the ${sale.dueAmount.toString()} still outstanding on this sale.`,
          422,
          "overpaid",
        );
      }
      customerId = customerId ?? sale.customerId;
    }

    if (input.purchaseId) {
      const purchase = await tx.purchase.findUnique({
        where: { id: input.purchaseId },
        select: { vendorId: true, dueAmount: true, status: true },
      });
      if (!purchase) throw new NotFoundError("Purchase not found.");
      if (purchase.status !== "COMPLETED") {
        throw new AppError(
          "Only completed purchases can take payments.",
          409,
          "invalid_state",
        );
      }
      if (amount.greaterThan(purchase.dueAmount)) {
        throw new AppError(
          `That is more than the ${purchase.dueAmount.toString()} still outstanding on this purchase.`,
          422,
          "overpaid",
        );
      }
      vendorId = vendorId ?? purchase.vendorId;
    }

    const number = await nextNumber(tx, "payment", settings.paymentPrefix);

    const payment = await tx.payment.create({
      data: {
        number,
        direction: input.direction,
        amount,
        method: input.method,
        reference: input.reference ?? null,
        notes: input.notes ?? null,
        date: new Date(input.date),
        customerId,
        vendorId,
        saleId,
        purchaseId: input.purchaseId ?? null,
        invoiceId: input.invoiceId ?? null,
        createdById: userId,
      },
    });

    if (saleId) await resyncSale(tx, saleId);
    if (input.purchaseId) await resyncPurchase(tx, input.purchaseId);

    return payment;
  }, TX_OPTIONS);
}

export async function deletePayment(id: string) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundError("Payment not found.");

    await tx.payment.delete({ where: { id } });

    if (payment.saleId) await resyncSale(tx, payment.saleId);
    if (payment.purchaseId) await resyncPurchase(tx, payment.purchaseId);

    return { deleted: true };
  }, TX_OPTIONS);
}

export async function listPayments(query: PaymentListQuery) {
  const where: Prisma.PaymentWhereInput = {
    ...(query.direction !== "all" ? { direction: query.direction } : {}),
    ...(query.method && query.method !== "all"
      ? { method: query.method as Prisma.EnumPaymentMethodFilter["equals"] }
      : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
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
            { reference: { contains: query.q, mode: "insensitive" } },
            { customer: { name: { contains: query.q, mode: "insensitive" } } },
            { vendor: { name: { contains: query.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [rows, total, incoming, outgoing] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy: { [query.sort]: query.direction_sort },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: {
        id: true,
        number: true,
        direction: true,
        amount: true,
        method: true,
        reference: true,
        date: true,
        notes: true,
        customer: { select: { id: true, name: true } },
        vendor: { select: { id: true, name: true } },
        sale: { select: { id: true, number: true } },
        purchase: { select: { id: true, number: true } },
        createdBy: { select: { name: true } },
      },
    }),
    prisma.payment.count({ where }),
    prisma.payment.aggregate({
      where: { ...where, direction: "INCOMING" },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { ...where, direction: "OUTGOING" },
      _sum: { amount: true },
    }),
  ]);

  return {
    rows: rows.map((row) => ({
      ...row,
      amount: row.amount.toString(),
      date: row.date.toISOString(),
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    summary: {
      received: money(incoming._sum.amount ?? 0).toString(),
      paid: money(outgoing._sum.amount ?? 0).toString(),
      net: money(
        D(incoming._sum.amount ?? 0).sub(D(outgoing._sum.amount ?? 0)),
      ).toString(),
    },
  };
}
