import { prisma } from "@/lib/prisma";
import { ForbiddenError, NotFoundError } from "@/lib/http/errors";
import { filterGroupSchema, type FilterGroup } from "@/lib/filters/types";
import type { SavedFilterInput } from "@/modules/products/schemas";

export interface SavedFilterDto {
  id: string;
  name: string;
  module: string;
  filter: FilterGroup;
  isShared: boolean;
  isOwn: boolean;
  ownerName: string;
  createdAt: string;
}

export async function listSavedFilters(
  module: string,
  userId: string,
): Promise<SavedFilterDto[]> {
  const rows = await prisma.savedFilter.findMany({
    where: { module, OR: [{ userId }, { isShared: true }] },
    orderBy: [{ isShared: "desc" }, { name: "asc" }],
    include: { user: { select: { name: true } } },
  });

  return rows.flatMap((row) => {
    const parsed = filterGroupSchema.safeParse(row.filter);
    if (!parsed.success) return [];
    return [
      {
        id: row.id,
        name: row.name,
        module: row.module,
        filter: parsed.data,
        isShared: row.isShared,
        isOwn: row.userId === userId,
        ownerName: row.user.name,
        createdAt: row.createdAt.toISOString(),
      },
    ];
  });
}

export async function createSavedFilter(
  input: SavedFilterInput,
  userId: string,
  canShare: boolean,
) {
  return prisma.savedFilter.create({
    data: {
      name: input.name,
      module: input.module,
      filter: input.filter as never,
      isShared: canShare ? input.isShared : false,
      userId,
    },
  });
}

export async function updateSavedFilter(
  id: string,
  input: Partial<SavedFilterInput>,
  userId: string,
  canShare: boolean,
) {
  const existing = await prisma.savedFilter.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Saved filter not found.");
  if (existing.userId !== userId) {
    throw new ForbiddenError("You can only change filters you created.");
  }

  return prisma.savedFilter.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.filter !== undefined ? { filter: input.filter as never } : {}),
      ...(input.isShared !== undefined && canShare ? { isShared: input.isShared } : {}),
    },
  });
}

export async function deleteSavedFilter(id: string, userId: string, isAdmin: boolean) {
  const existing = await prisma.savedFilter.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Saved filter not found.");
  if (existing.userId !== userId && !isAdmin) {
    throw new ForbiddenError("You can only delete filters you created.");
  }
  await prisma.savedFilter.delete({ where: { id } });
  return { deleted: true };
}
