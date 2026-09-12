import type { Category } from "@prisma/client";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { AppError, ConflictError, NotFoundError } from "@/lib/http/errors";
import { slugify, uniqueSlug } from "@/lib/slug";
import { storage } from "@/lib/storage";
import type { CategoryInput, CategoryUpdateInput } from "@/modules/categories/schemas";

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
  depth: number;
  path: string;
  sortOrder: number;
  isActive: boolean;
  isArchived: boolean;
  productCount: number;
  /** Products in this category and everything below it. */
  totalProductCount: number;
  children: CategoryNode[];
}

const pathFor = (parent: { path: string } | null, id: string): string =>
  `${parent ? parent.path : "/"}${id}/`;

async function ensureSlug(name: string, requested?: string | null, ignoreId?: string) {
  const base = requested?.trim() ? requested : name;
  return uniqueSlug(base, async (candidate) => {
    const existing = await prisma.category.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    return Boolean(existing) && existing?.id !== ignoreId;
  });
}

export async function listCategoryTree(
  options: {
    includeInactive?: boolean;
    includeArchived?: boolean;
  } = {},
): Promise<CategoryNode[]> {
  const categories = await prisma.category.findMany({
    where: {
      ...(options.includeArchived ? {} : { isArchived: false }),
      ...(options.includeInactive ? {} : { isActive: true }),
    },
    orderBy: [{ depth: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
  });

  const counts = await prisma.product.groupBy({
    by: ["categoryId"],
    where: { isArchived: false },
    _count: { _all: true },
  });
  const countByCategory = new Map(counts.map((row) => [row.categoryId, row._count._all]));

  const nodes = new Map<string, CategoryNode>();
  for (const category of categories) {
    nodes.set(category.id, {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      imageUrl: storage.getUrl(category.imageKey),
      parentId: category.parentId,
      depth: category.depth,
      path: category.path,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
      isArchived: category.isArchived,
      productCount: countByCategory.get(category.id) ?? 0,
      totalProductCount: 0,
      children: [],
    });
  }

  const roots: CategoryNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }

  const rollUp = (node: CategoryNode): number => {
    node.totalProductCount =
      node.productCount + node.children.reduce((sum, child) => sum + rollUp(child), 0);
    return node.totalProductCount;
  };
  for (const root of roots) rollUp(root);

  return roots;
}

export async function getCategoryPath(
  categoryId: string,
): Promise<{ id: string; name: string; slug: string }[]> {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { path: true },
  });
  if (!category) return [];

  const ids = category.path.split("/").filter(Boolean);
  if (ids.length === 0) return [];

  const ancestors = await prisma.category.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, slug: true },
  });
  const byId = new Map(ancestors.map((entry) => [entry.id, entry]));
  return ids
    .map((id) => byId.get(id))
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
}

/** Every category id in the subtree rooted at `categoryId`, including itself. */
export async function getDescendantIds(categoryId: string): Promise<string[]> {
  const root = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { path: true },
  });
  if (!root) return [];
  const rows = await prisma.category.findMany({
    where: { path: { startsWith: root.path } },
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const parent = input.parentId
    ? await prisma.category.findUnique({ where: { id: input.parentId } })
    : null;
  if (input.parentId && !parent) throw new NotFoundError("Parent category not found.");

  const slug = await ensureSlug(input.name, input.slug);

  const created = await prisma.category.create({
    data: {
      name: input.name,
      slug,
      description: input.description ?? null,
      imageKey: input.imageKey ?? null,
      parentId: parent?.id ?? null,
      depth: parent ? parent.depth + 1 : 0,
      path: "/",
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    },
  });

  return prisma.category.update({
    where: { id: created.id },
    data: { path: pathFor(parent, created.id) },
  });
}

/**
 * Moves a subtree under a new parent, rewriting the materialised path of every
 * descendant so subtree queries stay correct.
 */
export async function moveCategory(
  id: string,
  parentId: string | null,
  sortOrder?: number,
): Promise<Category> {
  const category = await prisma.category.findUnique({ where: { id } });
  if (!category) throw new NotFoundError("Category not found.");

  const parent = parentId
    ? await prisma.category.findUnique({ where: { id: parentId } })
    : null;
  if (parentId && !parent) throw new NotFoundError("Parent category not found.");

  if (parent) {
    if (parent.id === category.id) {
      throw new ConflictError("A category cannot be its own parent.");
    }
    if (parent.path.startsWith(category.path)) {
      throw new ConflictError(
        "That would place the category inside one of its own sub-categories.",
      );
    }
  }

  const oldPath = category.path;
  const newPath = pathFor(parent, category.id);
  const depthShift = (parent ? parent.depth + 1 : 0) - category.depth;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.category.update({
      where: { id },
      data: {
        parentId: parent?.id ?? null,
        depth: parent ? parent.depth + 1 : 0,
        path: newPath,
        ...(sortOrder !== undefined ? { sortOrder } : {}),
      },
    });

    const descendants = await tx.category.findMany({
      where: { path: { startsWith: oldPath }, id: { not: id } },
      select: { id: true, path: true, depth: true },
    });

    for (const descendant of descendants) {
      await tx.category.update({
        where: { id: descendant.id },
        data: {
          path: `${newPath}${descendant.path.slice(oldPath.length)}`,
          depth: descendant.depth + depthShift,
        },
      });
    }

    return updated;
  }, TX_OPTIONS);
}

export async function updateCategory(
  id: string,
  input: CategoryUpdateInput,
): Promise<Category> {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Category not found.");

  if (input.parentId !== undefined && input.parentId !== existing.parentId) {
    await moveCategory(id, input.parentId, input.sortOrder);
  }

  const slug =
    input.slug !== undefined || (input.name && input.name !== existing.name)
      ? await ensureSlug(input.name ?? existing.name, input.slug, id)
      : undefined;

  if (
    input.imageKey !== undefined &&
    existing.imageKey &&
    input.imageKey !== existing.imageKey
  ) {
    await storage.delete(existing.imageKey).catch(() => undefined);
  }

  return prisma.category.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(slug ? { slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.imageKey !== undefined ? { imageKey: input.imageKey } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function reorderCategories(
  items: { id: string; sortOrder: number }[],
): Promise<void> {
  await prisma.$transaction(
    items.map((item) =>
      prisma.category.update({
        where: { id: item.id },
        data: { sortOrder: item.sortOrder },
      }),
    ),
  );
}

/**
 * Deletes a leaf category with no products; otherwise archives it so historical
 * records keep their classification.
 */
export async function removeCategory(
  id: string,
): Promise<{ deleted: boolean; archived: boolean }> {
  const category = await prisma.category.findUnique({
    where: { id },
    select: {
      id: true,
      path: true,
      imageKey: true,
      _count: { select: { children: true, products: true } },
    },
  });
  if (!category) throw new NotFoundError("Category not found.");

  if (category._count.children > 0) {
    throw new AppError("Move or remove the sub-categories first.", 409, "has_children");
  }

  if (category._count.products > 0) {
    await prisma.category.update({
      where: { id },
      data: { isArchived: true, isActive: false },
    });
    return { deleted: false, archived: true };
  }

  await prisma.category.delete({ where: { id } });
  if (category.imageKey) await storage.delete(category.imageKey).catch(() => undefined);
  return { deleted: true, archived: false };
}

export const categorySlugify = slugify;
