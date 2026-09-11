import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export type Pagination = z.infer<typeof paginationSchema>;

export const sortSchema = z.object({
  sort: z.string().optional(),
  direction: z.enum(["asc", "desc"]).default("desc"),
});

export interface Paginated<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export function paginate<T>(
  rows: T[],
  total: number,
  { page, pageSize }: Pagination,
): Paginated<T> {
  return {
    rows,
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function skipTake({ page, pageSize }: Pagination) {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

/** Picks a safe orderBy clause from an allow-list of sortable columns. */
export function orderByFrom<T extends string>(
  sort: string | undefined,
  direction: "asc" | "desc",
  allowed: readonly T[],
  fallback: Record<string, unknown>,
): Record<string, unknown> {
  if (!sort || !allowed.includes(sort as T)) return fallback;
  if (sort.includes(".")) {
    const [relation, column] = sort.split(".");
    return { [relation]: { [column]: direction } };
  }
  return { [sort]: direction };
}

export const dateRangeSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
});

export function resolveDateRange(input: { from?: string; to?: string }): {
  from: Date;
  to: Date;
} {
  const to = input.to ? new Date(input.to) : new Date();
  const from = input.from
    ? new Date(input.from)
    : new Date(to.getFullYear(), to.getMonth(), 1);
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  return { from, to };
}
