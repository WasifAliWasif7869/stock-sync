import { Prisma } from "@prisma/client";

export type DecimalInput = Prisma.Decimal | string | number;

export const D = (value: DecimalInput = 0): Prisma.Decimal =>
  new Prisma.Decimal(value ?? 0);

export const sum = (values: DecimalInput[]): Prisma.Decimal =>
  values.reduce<Prisma.Decimal>((acc, value) => acc.add(D(value)), D(0));

/** Rounds to 2dp — the precision used for every stored monetary column. */
export const money = (value: DecimalInput): Prisma.Decimal =>
  D(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

/** Rounds to 4dp — used for unit costs and unit prices. */
export const unitMoney = (value: DecimalInput): Prisma.Decimal =>
  D(value).toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);

/** Rounds to 3dp — used for quantities, which may be fractional (kg, litres). */
export const qty = (value: DecimalInput): Prisma.Decimal =>
  D(value).toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);

export const isZero = (value: DecimalInput): boolean => D(value).isZero();
export const isNegative = (value: DecimalInput): boolean => D(value).isNegative();

export const percentOf = (value: DecimalInput, rate: DecimalInput): Prisma.Decimal =>
  money(D(value).mul(D(rate)).div(100));

export function safeRatio(
  numerator: DecimalInput,
  denominator: DecimalInput,
): Prisma.Decimal {
  const d = D(denominator);
  if (d.isZero()) return D(0);
  return D(numerator).div(d);
}

export function marginPercent(
  profit: DecimalInput,
  revenue: DecimalInput,
): Prisma.Decimal {
  return safeRatio(profit, revenue).mul(100).toDecimalPlaces(2);
}
