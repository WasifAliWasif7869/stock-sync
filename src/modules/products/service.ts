import { Prisma, type Product } from "@prisma/client";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { defaultBranchId } from "@/modules/branches/service";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/http/errors";
import { D, money, qty, unitMoney } from "@/lib/money";
import { uniqueSlug } from "@/lib/slug";
import { storage } from "@/lib/storage";
import { buildWhere, type Where } from "@/lib/filters/build";
import { decodeFilter } from "@/lib/filters/url";
import { productFilterRegistry } from "@/modules/products/filter-fields";
import { getCategoryPath, getDescendantIds } from "@/modules/categories/service";
import type {
  ProductDetail,
  ProductListItem,
  ProductListResponse,
  ProductSearchResult,
  StockStatus,
} from "@/modules/products/types";
import type {
  BulkAction,
  ProductInput,
  ProductListQuery,
  ProductUpdateInput,
} from "@/modules/products/schemas";

const listSelect = {
  id: true,
  name: true,
  sku: true,
  barcode: true,
  slug: true,
  unit: true,
  sellingPrice: true,
  purchaseCost: true,
  stock: true,
  minStock: true,
  maxStock: true,
  isActive: true,
  isPublic: true,
  isArchived: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, name: true } },
  brand: { select: { id: true, name: true } },
  images: {
    where: { isPrimary: true },
    take: 1,
    select: { key: true },
  },
  stockLevels: { select: { branchId: true, quantity: true } },
} satisfies Prisma.ProductSelect;

type ListRow = Prisma.ProductGetPayload<{ select: typeof listSelect }>;

const stockStatusOf = (stock: Prisma.Decimal, minStock: Prisma.Decimal): StockStatus => {
  if (stock.lessThanOrEqualTo(0)) return "out_of_stock";
  if (stock.lessThanOrEqualTo(minStock)) return "low_stock";
  return "in_stock";
};

/** Where clause matching products at or under their own reorder point. */
export const LOW_STOCK_WHERE: Where = {
  AND: [{ stock: { gt: 0 } }, { stock: { lte: prisma.product.fields.minStock } }],
};

function toListItem(
  row: ListRow,
  canSeeCost: boolean,
  branchId?: string,
): ProductListItem {
  const stockValue = row.stock.mul(row.purchaseCost);
  const sellingValue = row.stock.mul(row.sellingPrice);

  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    barcode: row.barcode,
    slug: row.slug,
    unit: row.unit,
    sellingPrice: row.sellingPrice.toString(),
    purchaseCost: canSeeCost ? row.purchaseCost.toString() : null,
    stock: row.stock.toString(),
    minStock: row.minStock.toString(),
    maxStock: row.maxStock?.toString() ?? null,
    isActive: row.isActive,
    isPublic: row.isPublic,
    isArchived: row.isArchived,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    primaryImageUrl: storage.getUrl(row.images[0]?.key),
    category: row.category,
    brand: row.brand,
    branchStock: branchId
      ? (
          row.stockLevels.find((level) => level.branchId === branchId)?.quantity ?? D(0)
        ).toString()
      : null,
    stockStatus: stockStatusOf(row.stock, row.minStock),
    stockValue: canSeeCost ? money(stockValue).toString() : null,
    potentialProfit: canSeeCost ? money(sellingValue.sub(stockValue)).toString() : null,
  };
}

async function buildListWhere(
  query: ProductListQuery,
  granted: Set<string>,
): Promise<Prisma.ProductWhereInput> {
  const clauses: Where[] = [];

  switch (query.status) {
    case "active":
      clauses.push({ isArchived: false, isActive: true });
      break;
    case "inactive":
      clauses.push({ isArchived: false, isActive: false });
      break;
    case "archived":
      clauses.push({ isArchived: true });
      break;
    case "all":
      break;
  }

  if (query.visibility === "public") clauses.push({ isPublic: true });
  if (query.visibility === "private") clauses.push({ isPublic: false });

  if (query.stock === "in_stock") clauses.push({ stock: { gt: 0 } });
  if (query.stock === "out_of_stock") clauses.push({ stock: { lte: 0 } });
  if (query.stock === "low_stock") clauses.push(LOW_STOCK_WHERE);

  if (query.brandId) clauses.push({ brandId: query.brandId });

  if (query.categoryId) {
    const ids = await getDescendantIds(query.categoryId);
    clauses.push({ categoryId: { in: ids.length > 0 ? ids : [query.categoryId] } });
  }

  if (query.q) {
    const term = query.q;
    clauses.push({
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { sku: { contains: term, mode: "insensitive" } },
        { barcode: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
        { brand: { name: { contains: term, mode: "insensitive" } } },
        { category: { name: { contains: term, mode: "insensitive" } } },
      ],
    });
  }

  const advanced = decodeFilter(query.filter);
  if (advanced) {
    const built = await buildWhere(advanced, {
      registry: productFilterRegistry,
      granted,
      lowStock: LOW_STOCK_WHERE,
    });
    if (built) clauses.push(built);
  }

  return (clauses.length > 0 ? { AND: clauses } : {}) as Prisma.ProductWhereInput;
}

export async function listProducts(
  query: ProductListQuery,
  granted: Set<string>,
): Promise<ProductListResponse> {
  const canSeeCost = granted.has("product.cost");
  const where = await buildListWhere(query, granted);

  const orderBy: Prisma.ProductOrderByWithRelationInput = query.sort
    ? { [query.sort]: query.direction }
    : { updatedAt: "desc" };

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: listSelect,
      orderBy,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    rows: rows.map((row) => toListItem(row, canSeeCost, query.branchId)),
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    canSeeCost,
  };
}

export async function searchProducts(
  input: { q?: string; pageSize: number; includeInactive: boolean; branchId?: string },
  granted: Set<string>,
): Promise<ProductSearchResult[]> {
  const term = input.q?.trim();
  const canSeeCost = granted.has("product.cost");

  const where: Prisma.ProductWhereInput = {
    isArchived: false,
    ...(input.includeInactive ? {} : { isActive: true }),
    ...(term
      ? {
          OR: [
            { sku: { equals: term, mode: "insensitive" } },
            { barcode: { equals: term } },
            { name: { contains: term, mode: "insensitive" } },
            { sku: { contains: term, mode: "insensitive" } },
            { barcode: { contains: term } },
            { brand: { name: { contains: term, mode: "insensitive" } } },
            { category: { name: { contains: term, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const rows = await prisma.product.findMany({
    where,
    select: {
      id: true,
      name: true,
      sku: true,
      barcode: true,
      unit: true,
      stock: true,
      sellingPrice: true,
      purchaseCost: true,
      category: { select: { name: true } },
      brand: { select: { name: true } },
      images: { where: { isPrimary: true }, take: 1, select: { key: true } },
      stockLevels: input.branchId
        ? { where: { branchId: input.branchId }, select: { quantity: true } }
        : false,
    },
    orderBy: term ? [{ name: "asc" }] : [{ updatedAt: "desc" }],
    take: input.pageSize,
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    sku: row.sku,
    barcode: row.barcode,
    unit: row.unit,
    stock: row.stock.toString(),
    branchStock: input.branchId
      ? (row.stockLevels?.[0]?.quantity ?? D(0)).toString()
      : null,
    sellingPrice: row.sellingPrice.toString(),
    purchaseCost: canSeeCost ? row.purchaseCost.toString() : null,
    primaryImageUrl: storage.getUrl(row.images[0]?.key),
    category: row.category?.name ?? null,
    brand: row.brand?.name ?? null,
  }));
}

export async function getProduct(
  id: string,
  granted: Set<string>,
): Promise<ProductDetail> {
  const canSeeCost = granted.has("product.cost");

  const product = await prisma.product.findUnique({
    where: { id },
    select: {
      ...listSelect,
      description: true,
      categoryId: true,
      createdBy: { select: { id: true, name: true } },
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        select: {
          id: true,
          key: true,
          alt: true,
          sortOrder: true,
          isPrimary: true,
          width: true,
          height: true,
        },
      },
    },
  });

  if (!product) throw new NotFoundError("Product not found.");

  const base = toListItem(
    { ...product, images: product.images.filter((image) => image.isPrimary) },
    canSeeCost,
  );

  return {
    ...base,
    description: product.description,
    createdBy: product.createdBy,
    categoryPath: product.categoryId ? await getCategoryPath(product.categoryId) : [],
    images: product.images.map((image) => ({
      id: image.id,
      key: image.key,
      url: storage.getUrl(image.key) as string,
      alt: image.alt,
      sortOrder: image.sortOrder,
      isPrimary: image.isPrimary,
      width: image.width,
      height: image.height,
    })),
  };
}

async function resolveSlug(name: string, requested?: string | null, ignoreId?: string) {
  return uniqueSlug(requested?.trim() || name, async (candidate) => {
    const existing = await prisma.product.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    return Boolean(existing) && existing?.id !== ignoreId;
  });
}

function normaliseImages(images: ProductInput["images"]) {
  if (images.length === 0) return [];
  const hasPrimary = images.some((image) => image.isPrimary);
  return images.map((image, index) => ({
    key: image.key,
    alt: image.alt ?? null,
    sortOrder: image.sortOrder ?? index,
    isPrimary: hasPrimary ? image.isPrimary : index === 0,
    width: image.width ?? null,
    height: image.height ?? null,
    size: image.size ?? null,
    mimeType: image.mimeType ?? null,
  }));
}

export async function createProduct(
  input: ProductInput,
  userId: string,
): Promise<Product> {
  const slug = await resolveSlug(input.name, input.slug);
  const opening = input.openingStock ? qty(input.openingStock) : D(0);

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name: input.name,
        sku: input.sku,
        barcode: input.barcode,
        slug,
        description: input.description,
        categoryId: input.categoryId,
        brandId: input.brandId,
        unit: input.unit,
        purchaseCost: unitMoney(input.purchaseCost),
        sellingPrice: unitMoney(input.sellingPrice),
        stock: opening,
        minStock: qty(input.minStock),
        maxStock: input.maxStock ? qty(input.maxStock) : null,
        isActive: input.isActive,
        isPublic: input.isPublic,
        createdById: userId,
        images: { create: normaliseImages(input.images) },
      },
    });

    if (opening.greaterThan(0)) {
      const branchId = input.branchId ?? (await defaultBranchId(tx));

      await tx.stockLevel.create({
        data: {
          productId: product.id,
          branchId,
          quantity: opening,
          minStock: qty(input.minStock),
        },
      });

      await tx.stockMovement.create({
        data: {
          productId: product.id,
          branchId,
          quantity: opening,
          balanceAfter: opening,
          unitCost: unitMoney(input.purchaseCost),
          type: "OPENING",
          referenceType: "OPENING",
          reason: "Opening stock",
          userId,
        },
      });
    }

    return product;
  }, TX_OPTIONS);
}

export async function updateProduct(
  id: string,
  input: ProductUpdateInput,
): Promise<Product> {
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { images: true },
  });
  if (!existing) throw new NotFoundError("Product not found.");

  const slug =
    input.slug !== undefined || (input.name && input.name !== existing.name)
      ? await resolveSlug(input.name ?? existing.name, input.slug, id)
      : undefined;

  return prisma.$transaction(async (tx) => {
    if (input.images) {
      const nextKeys = new Set(input.images.map((image) => image.key));
      const removed = existing.images.filter((image) => !nextKeys.has(image.key));

      await tx.productImage.deleteMany({ where: { productId: id } });
      const images = normaliseImages(input.images);
      if (images.length > 0) {
        await tx.productImage.createMany({
          data: images.map((image) => ({ ...image, productId: id })),
        });
      }

      // Only drop bytes we own — remote placeholder URLs are left alone.
      const orphans = removed
        .map((image) => image.key)
        .filter((key) => !/^https?:\/\//i.test(key));
      if (orphans.length > 0) {
        await storage.deleteMany(orphans).catch(() => undefined);
      }
    }

    return tx.product.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(slug ? { slug } : {}),
        ...(input.sku !== undefined ? { sku: input.sku } : {}),
        ...(input.barcode !== undefined ? { barcode: input.barcode } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.brandId !== undefined ? { brandId: input.brandId } : {}),
        ...(input.unit !== undefined ? { unit: input.unit } : {}),
        ...(input.purchaseCost !== undefined
          ? { purchaseCost: unitMoney(input.purchaseCost) }
          : {}),
        ...(input.sellingPrice !== undefined
          ? { sellingPrice: unitMoney(input.sellingPrice) }
          : {}),
        ...(input.minStock !== undefined ? { minStock: qty(input.minStock) } : {}),
        ...(input.maxStock !== undefined
          ? { maxStock: input.maxStock ? qty(input.maxStock) : null }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
      },
    });
  }, TX_OPTIONS);
}

export async function archiveProduct(id: string, archived: boolean): Promise<Product> {
  return prisma.product.update({
    where: { id },
    data: {
      isArchived: archived,
      ...(archived ? { isActive: false, isPublic: false } : {}),
    },
  });
}

export async function deleteProduct(id: string): Promise<{ deleted: boolean }> {
  const usage = await prisma.product.findUnique({
    where: { id },
    select: {
      images: { select: { key: true } },
      _count: { select: { saleItems: true, purchaseItems: true, movements: true } },
    },
  });
  if (!usage) throw new NotFoundError("Product not found.");

  if (usage._count.saleItems > 0 || usage._count.purchaseItems > 0) {
    throw new ConflictError(
      "This product appears on sales or purchases, so it can only be archived.",
    );
  }

  await prisma.product.delete({ where: { id } });

  const keys = usage.images
    .map((image) => image.key)
    .filter((key) => !/^https?:\/\//i.test(key));
  if (keys.length > 0) await storage.deleteMany(keys).catch(() => undefined);

  return { deleted: true };
}

export async function runBulkAction(
  action: BulkAction,
): Promise<{ updated: number; action: string }> {
  const where: Prisma.ProductWhereInput = { id: { in: action.ids } };

  switch (action.action) {
    case "activate":
      return {
        action: action.action,
        updated: (await prisma.product.updateMany({ where, data: { isActive: true } }))
          .count,
      };
    case "deactivate":
      return {
        action: action.action,
        updated: (await prisma.product.updateMany({ where, data: { isActive: false } }))
          .count,
      };
    case "archive":
      return {
        action: action.action,
        updated: (
          await prisma.product.updateMany({
            where,
            data: { isArchived: true, isActive: false, isPublic: false },
          })
        ).count,
      };
    case "restore":
      return {
        action: action.action,
        updated: (
          await prisma.product.updateMany({
            where,
            data: { isArchived: false, isActive: true },
          })
        ).count,
      };
    case "make_public":
      return {
        action: action.action,
        updated: (
          await prisma.product.updateMany({
            where: { ...where, isArchived: false },
            data: { isPublic: true },
          })
        ).count,
      };
    case "make_private":
      return {
        action: action.action,
        updated: (await prisma.product.updateMany({ where, data: { isPublic: false } }))
          .count,
      };
    case "change_category": {
      if (action.categoryId) {
        const exists = await prisma.category.findUnique({
          where: { id: action.categoryId },
          select: { id: true },
        });
        if (!exists) throw new NotFoundError("Category not found.");
      }
      return {
        action: action.action,
        updated: (
          await prisma.product.updateMany({
            where,
            data: { categoryId: action.categoryId },
          })
        ).count,
      };
    }
    case "adjust_price": {
      const value = D(action.value);
      if (!value.isFinite()) throw new ValidationError("Enter a valid amount.");

      if (action.mode === "set") {
        if (value.isNegative()) throw new ValidationError("Price cannot be negative.");
        return {
          action: action.action,
          updated: (
            await prisma.product.updateMany({
              where,
              data: { [action.field]: unitMoney(value) },
            })
          ).count,
        };
      }

      const products = await prisma.product.findMany({
        where,
        select: { id: true, sellingPrice: true, purchaseCost: true },
      });
      const factor =
        action.mode === "increase_percent"
          ? D(100).add(value).div(100)
          : D(100).sub(value).div(100);
      if (factor.isNegative()) {
        throw new ValidationError("That reduction would make prices negative.");
      }

      await prisma.$transaction(
        products.map((product) =>
          prisma.product.update({
            where: { id: product.id },
            data: { [action.field]: unitMoney(product[action.field].mul(factor)) },
          }),
        ),
      );
      return { action: action.action, updated: products.length };
    }
  }
}
