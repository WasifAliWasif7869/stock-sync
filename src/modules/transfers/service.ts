import type { z } from "zod";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { qty } from "@/lib/money";
import { nextNumber } from "@/lib/sequence";
import { applyStockMovement } from "@/modules/inventory/service";
import type { TransferInput, transferQuerySchema } from "@/modules/transfers/schemas";

export async function createTransfer(input: TransferInput, userId: string) {
  return prisma.$transaction(async (tx) => {
    const [from, to] = await Promise.all([
      tx.branch.findUnique({ where: { id: input.fromBranchId } }),
      tx.branch.findUnique({ where: { id: input.toBranchId } }),
    ]);
    if (!from) throw new NotFoundError("Source branch not found.");
    if (!to) throw new NotFoundError("Destination branch not found.");
    if (!to.isActive) throw new ConflictError(`${to.name} is not active.`);

    const number = await nextNumber(tx, "transfer", "TRF-");
    const date = input.date ? new Date(input.date) : new Date();

    const transfer = await tx.stockTransfer.create({
      data: {
        number,
        fromBranchId: from.id,
        toBranchId: to.id,
        date,
        notes: input.notes ?? null,
        createdById: userId,
        items: {
          create: input.items.map((item) => ({
            productId: item.productId,
            quantity: qty(item.quantity),
          })),
        },
      },
      include: { items: true },
    });

    for (const item of transfer.items) {
      await applyStockMovement(tx, {
        productId: item.productId,
        branchId: from.id,
        quantity: item.quantity,
        direction: "out",
        type: "TRANSFER_OUT",
        referenceType: "TRANSFER",
        referenceId: transfer.id,
        reason: `Transfer ${number} to ${to.name}`,
        userId,
        createdAt: date,
      });

      await applyStockMovement(tx, {
        productId: item.productId,
        branchId: to.id,
        quantity: item.quantity,
        direction: "in",
        type: "TRANSFER_IN",
        referenceType: "TRANSFER",
        referenceId: transfer.id,
        reason: `Transfer ${number} from ${from.name}`,
        userId,
        createdAt: date,
      });
    }

    return transfer;
  }, TX_OPTIONS);
}

export async function listTransfers(query: z.infer<typeof transferQuerySchema>) {
  const where = query.branchId
    ? {
        OR: [{ fromBranchId: query.branchId }, { toBranchId: query.branchId }],
      }
    : {};

  const [rows, total] = await Promise.all([
    prisma.stockTransfer.findMany({
      where,
      orderBy: { date: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        fromBranch: { select: { id: true, name: true, code: true } },
        toBranch: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true } },
        items: {
          include: {
            product: { select: { id: true, name: true, sku: true, unit: true } },
          },
        },
      },
    }),
    prisma.stockTransfer.count({ where }),
  ]);

  return {
    rows,
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}
