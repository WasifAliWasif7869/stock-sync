import { Prisma, StockMovementType } from "@prisma/client";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import type { Tx } from "@/lib/prisma";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { D, money, qty } from "@/lib/money";
import { getDescendantIds } from "@/modules/categories/service";
import { LOW_STOCK_WHERE } from "@/modules/products/service";
import type { StockAdjustmentInput, StockCountInput } from "@/modules/inventory/schemas";
import { z } from "zod";
import type {
  inventoryQuerySchema,
  movementQuerySchema,
} from "@/modules/inventory/schemas";

/** Movement types that add stock; everything else removes it. */
const INBOUND: StockMovementType[] = [
  StockMovementType.PURCHASE,
  StockMovementType.SALES_RETURN,
  StockMovementType.MANUAL_IN,
  StockMovementType.OPENING,
];

export const isInbound = (type: StockMovementType): boolean => INBOUND.includes(type);

export interface ApplyMovementInput {
  productId: string;
  /** Always positive — direction comes from `type` (or `signedQuantity`). */
  quantity: Prisma.Decimal;
  type: StockMovementType;
  referenceType?: "PURCHASE" | "SALE" | "ADJUSTMENT" | "MANUAL" | "OPENING";
  referenceId?: string | null;
  reason?: string | null;
  unitCost?: Prisma.Decimal | null;
  userId?: string | null;
  createdAt?: Date;
  /** Overrides the direction implied by `type`. */
  direction?: "in" | "out";
  allowNegative?: boolean;
}

/**
 * Single point through which stock ever changes. Updates the product balance and
 * writes the matching movement inside the caller's transaction.
 */
export async function applyStockMovement(tx: Tx, input: ApplyMovementInput) {
  const product = await tx.product.findUnique({
    where: { id: input.productId },
    select: { id: true, name: true, stock: true, purchaseCost: true },
  });
  if (!product) throw new NotFoundError("Product not found.");

  const direction = input.direction ?? (isInbound(input.type) ? "in" : "out");
  const magnitude = qty(input.quantity.abs());
  const signed = direction === "in" ? magnitude : magnitude.neg();
  const balanceAfter = qty(product.stock.add(signed));

  if (balanceAfter.isNegative() && !input.allowNegative) {
    throw new ConflictError(
      `Not enough stock for ${product.name}. Available: ${product.stock.toString()}.`,
    );
  }

  await tx.product.update({
    where: { id: product.id },
    data: { stock: balanceAfter },
  });

  return tx.stockMovement.create({
    data: {
      productId: product.id,
      quantity: signed,
      balanceAfter,
      unitCost: input.unitCost ?? product.purchaseCost,
      type: input.type,
      referenceType: input.referenceType ?? "MANUAL",
      referenceId: input.referenceId ?? null,
      reason: input.reason ?? null,
      userId: input.userId ?? null,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    },
  });
}

export async function adjustStock(input: StockAdjustmentInput, userId: string) {
  return prisma.$transaction(
    async (tx) =>
      applyStockMovement(tx, {
        productId: input.productId,
        quantity: qty(input.quantity),
        type: input.type,
        referenceType: "ADJUSTMENT",
        reason: input.reason ?? null,
        unitCost: input.unitCost ? D(input.unitCost) : null,
        userId,
      }),
    TX_OPTIONS,
  );
}

/** Reconciles a physical count against the recorded balance. */
export async function recordStockCount(input: StockCountInput, userId: string) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
      select: { id: true, stock: true },
    });
    if (!product) throw new NotFoundError("Product not found.");

    const counted = qty(input.countedQuantity);
    const difference = counted.sub(product.stock);
    if (difference.isZero()) return null;

    return applyStockMovement(tx, {
      productId: product.id,
      quantity: difference.abs(),
      direction: difference.isPositive() ? "in" : "out",
      type: StockMovementType.ADJUSTMENT,
      referenceType: "ADJUSTMENT",
      reason: input.reason ?? `Stock count correction to ${counted.toString()}`,
      userId,
      allowNegative: true,
    });
  }, TX_OPTIONS);
}

export async function listMovements(query: z.infer<typeof movementQuerySchema>) {
  const where: Prisma.StockMovementWhereInput = {
    ...(query.productId ? { productId: query.productId } : {}),
    ...(query.type && query.type !== "all"
      ? { type: query.type as StockMovementType }
      : {}),
    ...(query.from || query.to
      ? {
          createdAt: {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          },
        }
      : {}),
    ...(query.q
      ? {
          OR: [
            { product: { name: { contains: query.q, mode: "insensitive" } } },
            { product: { sku: { contains: query.q, mode: "insensitive" } } },
            { reason: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.stockMovement.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: {
        id: true,
        quantity: true,
        balanceAfter: true,
        unitCost: true,
        type: true,
        referenceType: true,
        referenceId: true,
        reason: true,
        createdAt: true,
        product: { select: { id: true, name: true, sku: true, unit: true } },
        user: { select: { id: true, name: true } },
      },
    }),
    prisma.stockMovement.count({ where }),
  ]);

  return {
    rows,
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export interface InventoryRow {
  id: string;
  name: string;
  sku: string;
  unit: string;
  category: string | null;
  stock: string;
  minStock: string;
  purchaseCost: string;
  sellingPrice: string;
  stockValue: string;
  sellingValue: string;
  potentialProfit: string;
  stockStatus: "in_stock" | "low_stock" | "out_of_stock";
}

export async function listInventory(query: z.infer<typeof inventoryQuerySchema>) {
  const clauses: Prisma.ProductWhereInput[] = [{ isArchived: false }];

  if (query.stock === "in_stock") clauses.push({ stock: { gt: 0 } });
  if (query.stock === "out_of_stock") clauses.push({ stock: { lte: 0 } });
  if (query.stock === "low_stock") {
    clauses.push(LOW_STOCK_WHERE as Prisma.ProductWhereInput);
  }

  if (query.categoryId) {
    const ids = await getDescendantIds(query.categoryId);
    clauses.push({ categoryId: { in: ids.length > 0 ? ids : [query.categoryId] } });
  }

  if (query.q) {
    clauses.push({
      OR: [
        { name: { contains: query.q, mode: "insensitive" } },
        { sku: { contains: query.q, mode: "insensitive" } },
        { barcode: { contains: query.q, mode: "insensitive" } },
      ],
    });
  }

  const where: Prisma.ProductWhereInput = { AND: clauses };

  // Value-based sorts are computed, so they are ordered in memory over the page
  // set after a broad fetch; column sorts go straight to the database.
  const computedSort = ["stockValue", "sellingValue", "potentialProfit"].includes(
    query.sort,
  );

  const [products, total, totals] = await Promise.all([
    prisma.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        sku: true,
        unit: true,
        stock: true,
        minStock: true,
        purchaseCost: true,
        sellingPrice: true,
        category: { select: { name: true } },
      },
      ...(computedSort
        ? {}
        : {
            orderBy: { [query.sort]: query.direction },
            skip: (query.page - 1) * query.pageSize,
            take: query.pageSize,
          }),
    }),
    prisma.product.count({ where }),
    prisma.$queryRaw<
      {
        cost: Prisma.Decimal | null;
        selling: Prisma.Decimal | null;
        units: Prisma.Decimal | null;
      }[]
    >`
      SELECT SUM("stock" * "purchaseCost") AS cost,
             SUM("stock" * "sellingPrice") AS selling,
             SUM("stock")                  AS units
      FROM "Product"
      WHERE "isArchived" = false AND "stock" > 0
    `,
  ]);

  let rows: InventoryRow[] = products.map((product) => {
    const stockValue = money(product.stock.mul(product.purchaseCost));
    const sellingValue = money(product.stock.mul(product.sellingPrice));
    return {
      id: product.id,
      name: product.name,
      sku: product.sku,
      unit: product.unit,
      category: product.category?.name ?? null,
      stock: product.stock.toString(),
      minStock: product.minStock.toString(),
      purchaseCost: product.purchaseCost.toString(),
      sellingPrice: product.sellingPrice.toString(),
      stockValue: stockValue.toString(),
      sellingValue: sellingValue.toString(),
      potentialProfit: sellingValue.sub(stockValue).toString(),
      stockStatus: product.stock.lessThanOrEqualTo(0)
        ? "out_of_stock"
        : product.stock.lessThanOrEqualTo(product.minStock)
          ? "low_stock"
          : "in_stock",
    };
  });

  if (computedSort) {
    const key = query.sort as "stockValue" | "sellingValue" | "potentialProfit";
    rows.sort((a, b) =>
      query.direction === "asc"
        ? Number(a[key]) - Number(b[key])
        : Number(b[key]) - Number(a[key]),
    );
    rows = rows.slice((query.page - 1) * query.pageSize, query.page * query.pageSize);
  }

  const cost = D(totals[0]?.cost ?? 0);
  const selling = D(totals[0]?.selling ?? 0);

  return {
    rows,
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    summary: {
      totalUnits: D(totals[0]?.units ?? 0).toString(),
      costValue: money(cost).toString(),
      sellingValue: money(selling).toString(),
      potentialProfit: money(selling.sub(cost)).toString(),
    },
  };
}

export async function getProductMovements(productId: string, take = 20) {
  return prisma.stockMovement.findMany({
    where: { productId },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      quantity: true,
      balanceAfter: true,
      unitCost: true,
      type: true,
      reason: true,
      createdAt: true,
      user: { select: { name: true } },
    },
  });
}
