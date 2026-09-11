import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { readQuery, route } from "@/lib/http/route";

const querySchema = z.object({
  q: z.string().trim().max(120).optional(),
  entity: z.string().optional(),
  action: z.string().optional(),
  userId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

export const GET = route({ permission: "audit.view" }, async ({ searchParams }) => {
  const query = readQuery(searchParams, querySchema);

  const where: Prisma.AuditLogWhereInput = {
    ...(query.entity && query.entity !== "all" ? { entity: query.entity } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.action ? { action: { contains: query.action } } : {}),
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
            { summary: { contains: query.q, mode: "insensitive" } },
            { action: { contains: query.q, mode: "insensitive" } },
            { entity: { contains: query.q, mode: "insensitive" } },
            { user: { name: { contains: query.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [rows, total, entities] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        summary: true,
        metadata: true,
        ip: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.groupBy({ by: ["entity"], _count: true, orderBy: { entity: "asc" } }),
  ]);

  return {
    rows,
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    entities: entities.map((entry) => ({ entity: entry.entity, count: entry._count })),
  };
});
