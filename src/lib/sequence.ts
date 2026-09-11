import type { Tx } from "@/lib/prisma";

/**
 * Atomically reserves the next number for a document type. Must be called inside
 * the same transaction as the document insert so numbers are never reused.
 */
export async function nextNumber(
  tx: Tx,
  key: string,
  prefix: string,
  padding = 5,
): Promise<string> {
  const sequence = await tx.sequence.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return `${prefix}${String(sequence.value).padStart(padding, "0")}`;
}
