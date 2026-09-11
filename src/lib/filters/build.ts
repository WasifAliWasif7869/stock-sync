import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ForbiddenError, ValidationError } from "@/lib/http/errors";
import type { FilterFieldDef, FilterRegistry } from "@/lib/filters/registry";
import {
  BINARY_OPERATORS,
  LIST_OPERATORS,
  NULLARY_OPERATORS,
  isGroup,
  type FilterCondition,
  type FilterNode,
  type FilterValue,
} from "@/lib/filters/types";

const MAX_DEPTH = 5;

export type Where = Record<string, unknown>;

export interface BuildOptions {
  registry: FilterRegistry;
  granted: Set<string>;
  /** Extra derived handlers for fields that are not plain columns. */
  resolvers?: Record<string, (condition: FilterCondition) => Where | Promise<Where>>;
  /** Where clause describing "at or below the reorder point" for stock filters. */
  lowStock?: Where;
}

const asString = (value: FilterValue | undefined, field: string): string => {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  throw new ValidationError(`Filter on "${field}" expects a text value.`);
};

const asNumber = (value: FilterValue | undefined, field: string): Prisma.Decimal => {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(parsed)) {
    throw new ValidationError(`Filter on "${field}" expects a numeric value.`);
  }
  return new Prisma.Decimal(parsed);
};

const asDate = (value: FilterValue | undefined, field: string): Date => {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new ValidationError(`Filter on "${field}" expects a date.`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError(`Filter on "${field}" expects a valid date.`);
  }
  return date;
};

const startOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());
const endOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const asList = (value: FilterValue | undefined, field: string): string[] => {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string")
    return value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  throw new ValidationError(`Filter on "${field}" expects a list of values.`);
};

function textWhere(condition: FilterCondition, column: string): Where {
  const { operator } = condition;
  const insensitive = Prisma.QueryMode.insensitive;
  switch (operator) {
    case "contains":
      return {
        [column]: { contains: asString(condition.value, column), mode: insensitive },
      };
    case "not_contains":
      return {
        NOT: {
          [column]: { contains: asString(condition.value, column), mode: insensitive },
        },
      };
    case "starts_with":
      return {
        [column]: { startsWith: asString(condition.value, column), mode: insensitive },
      };
    case "ends_with":
      return {
        [column]: { endsWith: asString(condition.value, column), mode: insensitive },
      };
    case "equals":
      return {
        [column]: { equals: asString(condition.value, column), mode: insensitive },
      };
    case "not_equals":
      return {
        NOT: {
          [column]: { equals: asString(condition.value, column), mode: insensitive },
        },
      };
    case "is_empty":
      return { OR: [{ [column]: null }, { [column]: "" }] };
    case "is_not_empty":
      return { AND: [{ [column]: { not: null } }, { NOT: { [column]: "" } }] };
    default:
      throw new ValidationError(`Operator "${operator}" is not valid for text fields.`);
  }
}

function numberWhere(condition: FilterCondition, column: string): Where {
  const { operator } = condition;
  switch (operator) {
    case "equals":
      return { [column]: asNumber(condition.value, column) };
    case "not_equals":
      return { [column]: { not: asNumber(condition.value, column) } };
    case "gt":
      return { [column]: { gt: asNumber(condition.value, column) } };
    case "gte":
      return { [column]: { gte: asNumber(condition.value, column) } };
    case "lt":
      return { [column]: { lt: asNumber(condition.value, column) } };
    case "lte":
      return { [column]: { lte: asNumber(condition.value, column) } };
    case "between":
      return {
        [column]: {
          gte: asNumber(condition.value, column),
          lte: asNumber(condition.value2, column),
        },
      };
    default:
      throw new ValidationError(`Operator "${operator}" is not valid for number fields.`);
  }
}

function dateWhere(condition: FilterCondition, column: string): Where {
  const { operator } = condition;
  switch (operator) {
    case "on": {
      const date = asDate(condition.value, column);
      return { [column]: { gte: startOfDay(date), lte: endOfDay(date) } };
    }
    case "before":
      return { [column]: { lt: startOfDay(asDate(condition.value, column)) } };
    case "after":
      return { [column]: { gt: endOfDay(asDate(condition.value, column)) } };
    case "between":
      return {
        [column]: {
          gte: startOfDay(asDate(condition.value, column)),
          lte: endOfDay(asDate(condition.value2, column)),
        },
      };
    default:
      throw new ValidationError(`Operator "${operator}" is not valid for date fields.`);
  }
}

function enumWhere(condition: FilterCondition, column: string): Where {
  const { operator } = condition;
  switch (operator) {
    case "is":
      return { [column]: asString(condition.value, column) };
    case "is_not":
      return { [column]: { not: asString(condition.value, column) } };
    case "in":
      return { [column]: { in: asList(condition.value, column) } };
    case "not_in":
      return { [column]: { notIn: asList(condition.value, column) } };
    case "is_empty":
      return { [column]: null };
    case "is_not_empty":
      return { [column]: { not: null } };
    default:
      throw new ValidationError(`Operator "${operator}" is not valid for this field.`);
  }
}

function booleanWhere(condition: FilterCondition, column: string): Where {
  if (condition.operator === "is_true") return { [column]: true };
  if (condition.operator === "is_false") return { [column]: false };
  throw new ValidationError(
    `Operator "${condition.operator}" is not valid for switches.`,
  );
}

async function categoryWhere(condition: FilterCondition, column: string): Promise<Where> {
  const { operator } = condition;
  if (operator === "is_empty") return { [column]: null };
  if (operator === "is_not_empty") return { [column]: { not: null } };
  if (operator === "in") return { [column]: { in: asList(condition.value, column) } };
  if (operator === "is") return { [column]: asString(condition.value, column) };
  if (operator === "is_not")
    return { [column]: { not: asString(condition.value, column) } };

  if (operator === "descendant_of") {
    const rootId = asString(condition.value, column);
    const root = await prisma.category.findUnique({
      where: { id: rootId },
      select: { path: true },
    });
    if (!root) return { [column]: "__no_match__" };
    const ids = await prisma.category.findMany({
      where: { path: { startsWith: root.path } },
      select: { id: true },
    });
    return { [column]: { in: ids.map((c) => c.id) } };
  }

  throw new ValidationError(`Operator "${operator}" is not valid for categories.`);
}

function stockWhere(condition: FilterCondition, column: string, lowStock?: Where): Where {
  switch (condition.operator) {
    case "in_stock":
      return { [column]: { gt: 0 } };
    case "out_of_stock":
      return { [column]: { lte: 0 } };
    case "low_stock": {
      if (!lowStock) {
        throw new ValidationError("Low stock filtering is not available here.");
      }
      return lowStock;
    }
    default:
      return numberWhere(condition, column);
  }
}

function validateArity(condition: FilterCondition): void {
  const { operator, field } = condition;
  if (NULLARY_OPERATORS.includes(operator)) return;
  const hasValue =
    condition.value !== undefined && condition.value !== null && condition.value !== "";
  if (!hasValue && !LIST_OPERATORS.includes(operator)) {
    throw new ValidationError(`Filter on "${field}" is missing a value.`);
  }
  if (BINARY_OPERATORS.includes(operator)) {
    const hasValue2 =
      condition.value2 !== undefined &&
      condition.value2 !== null &&
      condition.value2 !== "";
    if (!hasValue2) {
      throw new ValidationError(
        `Filter on "${field}" needs both a start and an end value.`,
      );
    }
  }
}

async function conditionWhere(
  condition: FilterCondition,
  options: BuildOptions,
): Promise<Where | null> {
  const field: FilterFieldDef | undefined = options.registry[condition.field];
  if (!field) {
    throw new ValidationError(`Unknown filter field "${condition.field}".`);
  }
  if (field.permission && !options.granted.has(field.permission)) {
    throw new ForbiddenError(`You cannot filter by ${field.label}.`);
  }
  if (field.operators && !field.operators.includes(condition.operator)) {
    throw new ValidationError(
      `Operator "${condition.operator}" is not allowed on ${field.label}.`,
    );
  }

  validateArity(condition);

  const resolver = options.resolvers?.[field.key];
  if (resolver) return (await resolver(condition)) as Where;

  const column = field.column ?? field.key;

  switch (field.kind) {
    case "text":
      return textWhere(condition, column);
    case "number":
    case "money":
      return numberWhere(condition, column);
    case "date":
      return dateWhere(condition, column);
    case "enum":
      return enumWhere(condition, column);
    case "boolean":
      return booleanWhere(condition, column);
    case "category":
      return categoryWhere(condition, column);
    case "stock":
      return stockWhere(condition, column, options.lowStock);
    default:
      return null;
  }
}

/**
 * Turns a validated filter tree into a Prisma `where` object. Field names and
 * operators are checked against the registry, so nothing the client sends is ever
 * interpolated into a query directly.
 */
export async function buildWhere(
  node: FilterNode | null | undefined,
  options: BuildOptions,
  depth = 0,
): Promise<Where | null> {
  if (!node) return null;
  if (depth > MAX_DEPTH) {
    throw new ValidationError("Filter groups are nested too deeply.");
  }

  if (!isGroup(node)) return conditionWhere(node, options);

  const parts: Where[] = [];
  for (const rule of node.rules) {
    const built = await buildWhere(rule, options, depth + 1);
    if (built) parts.push(built);
  }

  if (parts.length === 0) return null;
  if (parts.length === 1 && node.match === "ALL") return parts[0];
  return node.match === "ALL" ? { AND: parts } : { OR: parts };
}
