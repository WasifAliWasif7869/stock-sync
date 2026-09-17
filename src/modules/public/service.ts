import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { storage } from "@/lib/storage";
import { getDescendantIds } from "@/modules/categories/service";
import type { PublicProduct } from "@/modules/products/types";

/**
 * The only place public data is read from. Every query is anchored on this
 * clause so private products can never leak into a public response.
 */
const PUBLIC_SCOPE: Prisma.ProductWhereInput = {
  isPublic: true,
  isActive: true,
  isArchived: false,
};

const publicSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  sellingPrice: true,
  unit: true,
  stock: true,
  category: { select: { id: true, name: true, slug: true } },
  brand: { select: { id: true, name: true } },
  images: {
    orderBy: [{ isPrimary: "desc" as const }, { sortOrder: "asc" as const }],
    select: { key: true, alt: true },
  },
} satisfies Prisma.ProductSelect;

type PublicRow = Prisma.ProductGetPayload<{ select: typeof publicSelect }>;

/**
 * `showPrices` is the only thing that puts a price on the wire, so a visitor
 * without the `catalog.price` permission can never read one — not from a card,
 * not from a filter and not from a sort order.
 */
const toPublicProduct = (row: PublicRow, showPrices: boolean): PublicProduct => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  description: row.description,
  sellingPrice: showPrices ? row.sellingPrice.toString() : null,
  unit: row.unit,
  inStock: row.stock.greaterThan(0),
  images: row.images.map((image) => ({
    key: image.key,
    url: storage.getUrl(image.key) as string,
    alt: image.alt,
  })),
  category: row.category,
  brand: row.brand,
});

export interface PublicCatalogQuery {
  q?: string;
  category?: string;
  brand?: string;
  availability?: "all" | "in_stock";
  minPrice?: string;
  maxPrice?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "name";
  page?: number;
  pageSize?: number;
}

export async function listPublicProducts(query: PublicCatalogQuery, showPrices = false) {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, query.pageSize ?? 20));

  const clauses: Prisma.ProductWhereInput[] = [PUBLIC_SCOPE];

  if (query.q) {
    clauses.push({
      OR: [
        { name: { contains: query.q, mode: "insensitive" } },
        { description: { contains: query.q, mode: "insensitive" } },
        { brand: { name: { contains: query.q, mode: "insensitive" } } },
        { category: { name: { contains: query.q, mode: "insensitive" } } },
      ],
    });
  }

  if (query.category) {
    const category = await prisma.category.findUnique({
      where: { slug: query.category },
      select: { id: true },
    });
    if (!category) return emptyResult(page, pageSize);
    const ids = await getDescendantIds(category.id);
    clauses.push({ categoryId: { in: ids } });
  }

  if (query.brand) {
    const brand = await prisma.brand.findUnique({
      where: { slug: query.brand },
      select: { id: true },
    });
    if (!brand) return emptyResult(page, pageSize);
    clauses.push({ brandId: brand.id });
  }

  if (query.availability === "in_stock") clauses.push({ stock: { gt: 0 } });

  const min = showPrices && query.minPrice ? Number(query.minPrice) : undefined;
  const max = showPrices && query.maxPrice ? Number(query.maxPrice) : undefined;
  if (Number.isFinite(min) || Number.isFinite(max)) {
    clauses.push({
      sellingPrice: {
        ...(Number.isFinite(min) ? { gte: new Prisma.Decimal(min as number) } : {}),
        ...(Number.isFinite(max) ? { lte: new Prisma.Decimal(max as number) } : {}),
      },
    });
  }

  const where: Prisma.ProductWhereInput = { AND: clauses };
  const inStockWhere: Prisma.ProductWhereInput = {
    AND: [...clauses, { stock: { gt: 0 } }],
  };
  const outOfStockWhere: Prisma.ProductWhereInput = {
    AND: [...clauses, { stock: { lte: 0 } }],
  };

  const sort = showPrices ? query.sort : query.sort === "name" ? "name" : "newest";

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sort === "price_asc"
      ? { sellingPrice: "asc" }
      : sort === "price_desc"
        ? { sellingPrice: "desc" }
        : sort === "name"
          ? { name: "asc" }
          : { createdAt: "desc" };

  const skip = (page - 1) * pageSize;
  const [total, inStockTotal] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.count({ where: inStockWhere }),
  ]);

  const inStockTake = Math.min(pageSize, Math.max(0, inStockTotal - skip));
  const outOfStockTake = query.availability === "in_stock" ? 0 : pageSize - inStockTake;

  const [inStockRows, outOfStockRows] = await Promise.all([
    inStockTake > 0
      ? prisma.product.findMany({
          where: inStockWhere,
          select: publicSelect,
          orderBy,
          skip,
          take: inStockTake,
        })
      : [],
    outOfStockTake > 0
      ? prisma.product.findMany({
          where: outOfStockWhere,
          select: publicSelect,
          orderBy,
          skip: Math.max(0, skip - inStockTotal),
          take: outOfStockTake,
        })
      : [],
  ]);

  const rows = [...inStockRows, ...outOfStockRows];

  return {
    rows: rows.map((row) => toPublicProduct(row, showPrices)),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

const emptyResult = (page: number, pageSize: number) => ({
  rows: [] as PublicProduct[],
  total: 0,
  page,
  pageSize,
  pageCount: 1,
});

export async function getPublicProduct(
  slug: string,
  showPrices = false,
): Promise<PublicProduct | null> {
  const row = await prisma.product.findFirst({
    where: { ...PUBLIC_SCOPE, slug },
    select: publicSelect,
  });
  return row ? toPublicProduct(row, showPrices) : null;
}

export async function getRelatedProducts(
  product: PublicProduct,
  showPrices = false,
  take = 4,
): Promise<PublicProduct[]> {
  const rows = await prisma.product.findMany({
    where: {
      ...PUBLIC_SCOPE,
      id: { not: product.id },
      ...(product.category ? { categoryId: product.category.id } : {}),
    },
    select: publicSelect,
    orderBy: { updatedAt: "desc" },
    take,
  });
  return rows.map((row) => toPublicProduct(row, showPrices));
}

export interface PublicCategoryNode {
  id: string;
  name: string;
  slug: string;
  productCount: number;
  children: PublicCategoryNode[];
}

/** Category tree pruned to branches that actually contain public products. */
export async function listPublicCategories(): Promise<PublicCategoryNode[]> {
  const [categories, counts] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true, isArchived: false },
      orderBy: [{ depth: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true, parentId: true },
    }),
    prisma.product.groupBy({
      by: ["categoryId"],
      where: PUBLIC_SCOPE,
      _count: { _all: true },
    }),
  ]);

  const countByCategory = new Map(counts.map((row) => [row.categoryId, row._count._all]));

  const nodes = new Map<string, PublicCategoryNode & { parentId: string | null }>();
  for (const category of categories) {
    nodes.set(category.id, {
      id: category.id,
      name: category.name,
      slug: category.slug,
      parentId: category.parentId,
      productCount: countByCategory.get(category.id) ?? 0,
      children: [],
    });
  }

  const roots: (PublicCategoryNode & { parentId: string | null })[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }

  const prune = (node: PublicCategoryNode): PublicCategoryNode | null => {
    const children = node.children
      .map(prune)
      .filter((child): child is PublicCategoryNode => child !== null);
    const total =
      node.productCount + children.reduce((sum, c) => sum + c.productCount, 0);
    if (total === 0) return null;
    return { ...node, productCount: total, children };
  };

  return roots.map(prune).filter((node): node is PublicCategoryNode => node !== null);
}

export async function listPublicBrands() {
  const brands = await prisma.brand.findMany({
    where: { isActive: true, products: { some: PUBLIC_SCOPE } },
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { products: { where: PUBLIC_SCOPE } } },
    },
    orderBy: { name: "asc" },
  });

  return brands.map((brand) => ({
    id: brand.id,
    name: brand.name,
    slug: brand.slug,
    productCount: brand._count.products,
  }));
}

export async function getPublicPriceBounds() {
  const result = await prisma.product.aggregate({
    where: PUBLIC_SCOPE,
    _min: { sellingPrice: true },
    _max: { sellingPrice: true },
  });
  return {
    min: result._min.sellingPrice?.toString() ?? "0",
    max: result._max.sellingPrice?.toString() ?? "0",
  };
}
