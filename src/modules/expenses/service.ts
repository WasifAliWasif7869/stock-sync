import { Prisma } from "@prisma/client";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { NotFoundError } from "@/lib/http/errors";
import { money } from "@/lib/money";
import { nextNumber } from "@/lib/sequence";
import { slugify } from "@/lib/slug";
import { storage } from "@/lib/storage";
import { getSettings } from "@/modules/settings/service";
import type {
  ExpenseInput,
  ExpenseListQuery,
  ExpenseUpdateInput,
} from "@/modules/expenses/schemas";

export async function listExpenseCategories() {
  return prisma.expenseCategory.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { expenses: true } } },
  });
}

export async function createExpenseCategory(name: string, color?: string | null) {
  return prisma.expenseCategory.create({
    data: { name, slug: slugify(name), color: color ?? null },
  });
}

export async function listExpenses(query: ExpenseListQuery) {
  const where: Prisma.ExpenseWhereInput = {
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.method && query.method !== "all"
      ? { method: query.method as Prisma.EnumPaymentMethodFilter["equals"] }
      : {}),
    ...(query.from || query.to
      ? {
          date: {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          },
        }
      : {}),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q, mode: "insensitive" } },
            { description: { contains: query.q, mode: "insensitive" } },
            { reference: { contains: query.q, mode: "insensitive" } },
            { number: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [rows, total, aggregate, byCategory] = await Promise.all([
    prisma.expense.findMany({
      where,
      orderBy: { [query.sort]: query.direction },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        category: { select: { id: true, name: true, color: true } },
        createdBy: { select: { name: true } },
      },
    }),
    prisma.expense.count({ where }),
    prisma.expense.aggregate({ where, _sum: { amount: true } }),
    prisma.expense.groupBy({
      by: ["categoryId"],
      where,
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
    }),
  ]);

  const categories = await prisma.expenseCategory.findMany({
    select: { id: true, name: true, color: true },
  });
  const categoryById = new Map(categories.map((category) => [category.id, category]));

  return {
    rows: rows.map((row) => ({
      id: row.id,
      number: row.number,
      title: row.title,
      amount: row.amount.toString(),
      method: row.method,
      date: row.date.toISOString(),
      description: row.description,
      reference: row.reference,
      attachmentUrl: storage.getUrl(row.attachmentKey),
      category: row.category,
      createdBy: row.createdBy,
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    summary: {
      total: money(aggregate._sum.amount ?? 0).toString(),
      byCategory: byCategory.map((entry) => ({
        categoryId: entry.categoryId,
        name: entry.categoryId
          ? (categoryById.get(entry.categoryId)?.name ?? "Unknown")
          : "Uncategorised",
        color: entry.categoryId
          ? (categoryById.get(entry.categoryId)?.color ?? null)
          : null,
        amount: money(entry._sum.amount ?? 0).toString(),
      })),
    },
  };
}

export async function createExpense(input: ExpenseInput, userId: string) {
  const settings = await getSettings();

  return prisma.$transaction(async (tx) => {
    const number = await nextNumber(tx, "expense", settings.expensePrefix);
    return tx.expense.create({
      data: {
        number,
        title: input.title,
        categoryId: input.categoryId,
        amount: money(input.amount),
        method: input.method,
        date: new Date(input.date),
        description: input.description ?? null,
        reference: input.reference ?? null,
        attachmentKey: input.attachmentKey ?? null,
        createdById: userId,
      },
    });
  }, TX_OPTIONS);
}

export async function updateExpense(id: string, input: ExpenseUpdateInput) {
  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Expense not found.");

  if (
    input.attachmentKey !== undefined &&
    existing.attachmentKey &&
    input.attachmentKey !== existing.attachmentKey
  ) {
    await storage.delete(existing.attachmentKey).catch(() => undefined);
  }

  return prisma.expense.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.amount !== undefined ? { amount: money(input.amount) } : {}),
      ...(input.method !== undefined ? { method: input.method } : {}),
      ...(input.date !== undefined ? { date: new Date(input.date) } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.reference !== undefined ? { reference: input.reference } : {}),
      ...(input.attachmentKey !== undefined
        ? { attachmentKey: input.attachmentKey }
        : {}),
    },
  });
}

export async function deleteExpense(id: string) {
  const expense = await prisma.expense.findUnique({
    where: { id },
    select: { attachmentKey: true },
  });
  if (!expense) throw new NotFoundError("Expense not found.");

  await prisma.expense.delete({ where: { id } });
  if (expense.attachmentKey) {
    await storage.delete(expense.attachmentKey).catch(() => undefined);
  }
  return { deleted: true };
}
