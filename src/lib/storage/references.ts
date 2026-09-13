import { prisma } from "@/lib/prisma";

/**
 * Every column that can own a storage object. A key still listed in one of these
 * is live, so it must survive even when a form drops it from its local list —
 * the owning record's own update or delete is what releases the bytes.
 */
async function countReferences(key: string): Promise<number> {
  const counts = await Promise.all([
    prisma.productImage.count({ where: { key } }),
    prisma.category.count({ where: { imageKey: key } }),
    prisma.brand.count({ where: { logoKey: key } }),
    prisma.setting.count({ where: { logoKey: key } }),
    prisma.expense.count({ where: { attachmentKey: key } }),
    prisma.user.count({ where: { avatarKey: key } }),
  ]);
  return counts.reduce((total, count) => total + count, 0);
}

export const isKeyReferenced = async (key: string): Promise<boolean> =>
  (await countReferences(key)) > 0;

/** Every key currently owned by a record, for reconciling against the bucket. */
export async function listReferencedKeys(): Promise<Set<string>> {
  const [images, categories, brands, settings, expenses, users] = await Promise.all([
    prisma.productImage.findMany({ select: { key: true } }),
    prisma.category.findMany({
      where: { imageKey: { not: null } },
      select: { imageKey: true },
    }),
    prisma.brand.findMany({
      where: { logoKey: { not: null } },
      select: { logoKey: true },
    }),
    prisma.setting.findMany({
      where: { logoKey: { not: null } },
      select: { logoKey: true },
    }),
    prisma.expense.findMany({
      where: { attachmentKey: { not: null } },
      select: { attachmentKey: true },
    }),
    prisma.user.findMany({
      where: { avatarKey: { not: null } },
      select: { avatarKey: true },
    }),
  ]);

  const keys = [
    ...images.map((row) => row.key),
    ...categories.map((row) => row.imageKey),
    ...brands.map((row) => row.logoKey),
    ...settings.map((row) => row.logoKey),
    ...expenses.map((row) => row.attachmentKey),
    ...users.map((row) => row.avatarKey),
  ];

  return new Set(keys.filter((key): key is string => Boolean(key)));
}
