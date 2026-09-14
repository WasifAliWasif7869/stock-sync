import { Prisma, StockMovementType } from "@prisma/client";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import type { Tx } from "@/lib/prisma";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { D, money, qty } from "@/lib/money";
import { getDescendantIds } from "@/modules/categories/service";
import { defaultBranchId } from "@/modules/branches/service";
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
  /** Defaults to the head branch, so callers that predate branches still work. */
  branchId?: string;
  /** Always positive — direction comes from `type` (or `signedQuantity`). */
  quantity: Prisma.Decimal;
  type: StockMovementType;
  referenceType?: "PURCHASE" | "SALE" | "ADJUSTMENT" | "MANUAL" | "OPENING" | "TRANSFER";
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
 * Single point through which stock ever changes. Moves the branch's balance,
 * keeps the product's cached total in step, and writes the matching movement —
 * all inside the caller's transaction.
 *
 * `balanceAfter` on the movement is the balance *at that branch*, not the total,
 * so the ledger for a branch reconciles on its own.
 */
export async function applyStockMovement(tx: Tx, input: ApplyMovementInput) {
  const product = await tx.product.findUnique({
    where: { id: input.productId },
    select: { id: true, name: true, purchaseCost: true },
  });
  if (!product) throw new NotFoundError("Product not found.");

  const branchId = input.branchId ?? (await defaultBranchId(tx));
  const branch = await tx.branch.findUnique({
    where: { id: branchId },
    select: { id: true, name: true },
  });
  if (!branch) throw new NotFoundError("Branch not found.");

  const level = await tx.stockLevel.findUnique({
    where: { productId_branchId: { productId: product.id, branchId } },
    select: { quantity: true },
  });
  const available = level?.quantity ?? qty(0);

  const direction = input.direction ?? (isInbound(input.type) ? "in" : "out");
  const magnitude = qty(input.quantity.abs());
  const signed = direction === "in" ? magnitude : magnitude.neg();
  const balanceAfter = qty(available.add(signed));

  if (balanceAfter.isNegative() && !input.allowNegative) {
    throw new ConflictError(
      `Not enough stock for ${product.name} at ${branch.name}. Available: ${available.toString()}.`,
    );
  }

  await tx.stockLevel.upsert({
    where: { productId_branchId: { productId: product.id, branchId } },
    create: { productId: product.id, branchId, quantity: balanceAfter },
    update: { quantity: balanceAfter },
  });

  // Cached total across every branch — kept in step here so list and catalog
  // queries never have to aggregate StockLevel.
  await tx.product.update({
    where: { id: product.id },
    data: { stock: { increment: signed } },
  });

  return tx.stockMovement.create({
    data: {
      productId: product.id,
      branchId,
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
        branchId: input.branchId ?? undefined,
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
      select: { id: true },
    });
    if (!product) throw new NotFoundError("Product not found.");

    const branchId = input.branchId ?? (await defaultBranchId(tx));
    const level = await tx.stockLevel.findUnique({
      where: { productId_branchId: { productId: product.id, branchId } },
      select: { quantity: true },
    });
    const onHand = level?.quantity ?? qty(0);

    const counted = qty(input.countedQuantity);
    const difference = counted.sub(onHand);
    if (difference.isZero()) return null;

    return applyStockMovement(tx, {
      productId: product.id,
      branchId,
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

export interface BranchStockRow {
  branchId: string;
  branchName: string;
  branchCode: string;
  isDefault: boolean;
  quantity: string;
}

/**
 * Where a product's stock actually sits. Every active branch is listed, so a
 * branch holding none of it shows an explicit zero rather than going missing.
 */
export async function listProductStockByBranch(
  productId: string,
): Promise<BranchStockRow[]> {
  const [branches, levels] = await Promise.all([
    prisma.branch.findMany({
      where: { isActive: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true, code: true, isDefault: true },
    }),
    prisma.stockLevel.findMany({
      where: { productId },
      select: { branchId: true, quantity: true },
    }),
  ]);

  const byBranch = new Map(levels.map((level) => [level.branchId, level.quantity]));

  return branches.map((branch) => ({
    branchId: branch.id,
    branchName: branch.name,
    branchCode: branch.code,
    isDefault: branch.isDefault,
    quantity: (byBranch.get(branch.id) ?? qty(0)).toString(),
  }));
}

export async function listMovements(query: z.infer<typeof movementQuerySchema>) {
  const where: Prisma.StockMovementWhereInput = {
    ...(query.productId ? { productId: query.productId } : {}),
    ...(query.branchId ? { branchId: query.branchId } : {}),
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
  const branchId = query.branchId;

  if (branchId) {
    // With a branch selected the balance lives on StockLevel, so the stock
    // filters have to go through the relation rather than the cached total.
    const held = { branchId, quantity: { gt: 0 } };
    if (query.stock === "in_stock") clauses.push({ stockLevels: { some: held } });
    if (query.stock === "out_of_stock") {
      clauses.push({ NOT: { stockLevels: { some: held } } });
    }
    if (query.stock === "low_stock") {
      // The reorder point lives on Product, which Prisma cannot compare against
      // a related StockLevel row, so the matching ids are resolved up front.
      const low = await prisma.$queryRaw<{ id: string }[]>`
        SELECT sl."productId" AS id
        FROM "StockLevel" sl
        JOIN "Product" p ON p.id = sl."productId"
        WHERE sl."branchId" = ${branchId}
          AND sl."quantity" > 0
          AND sl."quantity" <= p."minStock"
      `;
      clauses.push({ id: { in: low.map((row) => row.id) } });
    }
  } else {
    if (query.stock === "in_stock") clauses.push({ stock: { gt: 0 } });
    if (query.stock === "out_of_stock") clauses.push({ stock: { lte: 0 } });
    if (query.stock === "low_stock") {
      clauses.push(LOW_STOCK_WHERE as Prisma.ProductWhereInput);
    }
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
  const computedSort =
    ["stockValue", "sellingValue", "potentialProfit"].includes(query.sort) ||
    // Sorting by quantity at a branch cannot use the cached product total.
    Boolean(branchId && query.sort === "stock");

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
        ...(branchId
          ? { stockLevels: { where: { branchId }, select: { quantity: true } } }
          : {}),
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
      SELECT SUM(q * p."purchaseCost") AS cost,
             SUM(q * p."sellingPrice")    AS selling,
             SUM(q)                       AS units
      FROM (
        SELECT pr.id,
               CASE WHEN ${branchId}::text IS NULL
                    THEN pr."stock"
                    ELSE COALESCE(sl."quantity", 0)
               END AS q
        FROM "Product" pr
        LEFT JOIN "StockLevel" sl
          ON sl."productId" = pr.id AND sl."branchId" = ${branchId}::text
        WHERE pr."isArchived" = false
      ) t
      JOIN "Product" p ON p.id = t.id
      WHERE t.q > 0
    `,
  ]);

  let rows: InventoryRow[] = products.map((product) => {
    const onHand = branchId
      ? (product.stockLevels?.[0]?.quantity ?? qty(0))
      : product.stock;
    const stockValue = money(onHand.mul(product.purchaseCost));
    const sellingValue = money(onHand.mul(product.sellingPrice));
    return {
      id: product.id,
      name: product.name,
      sku: product.sku,
      unit: product.unit,
      category: product.category?.name ?? null,
      stock: onHand.toString(),
      minStock: product.minStock.toString(),
      purchaseCost: product.purchaseCost.toString(),
      sellingPrice: product.sellingPrice.toString(),
      stockValue: stockValue.toString(),
      sellingValue: sellingValue.toString(),
      potentialProfit: sellingValue.sub(stockValue).toString(),
      stockStatus: onHand.lessThanOrEqualTo(0)
        ? "out_of_stock"
        : onHand.lessThanOrEqualTo(product.minStock)
          ? "low_stock"
          : "in_stock",
    };
  });

  if (computedSort) {
    const key = query.sort as "stock" | "stockValue" | "sellingValue" | "potentialProfit";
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
