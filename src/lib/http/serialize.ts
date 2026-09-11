import { Prisma } from "@prisma/client";

const isDecimal = (value: unknown): value is Prisma.Decimal =>
  Prisma.Decimal.isDecimal(value as never);

/**
 * Converts Prisma results into plain JSON-safe values. Decimals become strings so
 * no precision is lost crossing the network, Dates become ISO strings.
 */
export function serialize<T>(value: T): JsonSafe<T> {
  return convert(value) as JsonSafe<T>;
}

function convert(value: unknown): unknown {
  if (value === null || value === undefined) return value ?? null;
  if (isDecimal(value)) return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(convert);
  if (value instanceof Buffer) return value.toString("base64");
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      out[key] = convert(val);
    }
    return out;
  }
  return value;
}

export type JsonSafe<T> = T extends Prisma.Decimal
  ? string
  : T extends Date
    ? string
    : T extends (infer U)[]
      ? JsonSafe<U>[]
      : T extends object
        ? { [K in keyof T]: JsonSafe<T[K]> }
        : T;
