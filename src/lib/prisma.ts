import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/**
 * Options for interactive transactions.
 *
 * These transactions span many sequential round trips — a sale writes the sale,
 * its items, a stock movement per line, the invoice and the payment — and they
 * serialise on the document-number sequence row. Against a managed database in
 * another region a few hundred milliseconds of latency per round trip adds up
 * fast, and Prisma's 5s default kills otherwise healthy work under concurrency.
 */
export const TX_OPTIONS = { maxWait: 15_000, timeout: 30_000 } as const;

export type Tx = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;
