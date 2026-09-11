import { prisma } from "@/lib/prisma";
import type { Setting } from "@prisma/client";

/**
 * Business settings live in a single row. It is created on first read so a fresh
 * database never returns null.
 */
export async function getSettings(): Promise<Setting> {
  const existing = await prisma.setting.findUnique({ where: { id: "singleton" } });
  if (existing) return existing;
  return prisma.setting.upsert({
    where: { id: "singleton" },
    create: { id: "singleton" },
    update: {},
  });
}
