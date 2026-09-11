import { z } from "zod";

export const TEXT_OPERATORS = [
  "contains",
  "not_contains",
  "starts_with",
  "ends_with",
  "equals",
  "not_equals",
  "is_empty",
  "is_not_empty",
] as const;

export const NUMBER_OPERATORS = [
  "equals",
  "not_equals",
  "gt",
  "gte",
  "lt",
  "lte",
  "between",
] as const;

export const DATE_OPERATORS = ["on", "before", "after", "between"] as const;

export const ENUM_OPERATORS = [
  "is",
  "is_not",
  "in",
  "not_in",
  "is_empty",
  "is_not_empty",
] as const;

export const CATEGORY_OPERATORS = [
  "is",
  "is_not",
  "descendant_of",
  "in",
  "is_empty",
  "is_not_empty",
] as const;

export const BOOLEAN_OPERATORS = ["is_true", "is_false"] as const;

export const STOCK_OPERATORS = [
  "in_stock",
  "low_stock",
  "out_of_stock",
  "gt",
  "gte",
  "lt",
  "lte",
  "equals",
  "between",
] as const;

export const ALL_OPERATORS = [
  "contains",
  "not_contains",
  "starts_with",
  "ends_with",
  "equals",
  "not_equals",
  "is_empty",
  "is_not_empty",
  "gt",
  "gte",
  "lt",
  "lte",
  "between",
  "on",
  "before",
  "after",
  "is",
  "is_not",
  "in",
  "not_in",
  "is_true",
  "is_false",
  "descendant_of",
  "in_stock",
  "low_stock",
  "out_of_stock",
] as const;

export type FilterOperator = (typeof ALL_OPERATORS)[number];

export type FilterFieldKind =
  "text" | "number" | "money" | "date" | "enum" | "boolean" | "category" | "stock";

export const OPERATORS_BY_KIND: Record<FilterFieldKind, readonly FilterOperator[]> = {
  text: TEXT_OPERATORS,
  number: NUMBER_OPERATORS,
  money: NUMBER_OPERATORS,
  date: DATE_OPERATORS,
  enum: ENUM_OPERATORS,
  boolean: BOOLEAN_OPERATORS,
  category: CATEGORY_OPERATORS,
  stock: STOCK_OPERATORS,
};

/** Operators that take no value input at all. */
export const NULLARY_OPERATORS: readonly FilterOperator[] = [
  "is_empty",
  "is_not_empty",
  "is_true",
  "is_false",
  "in_stock",
  "low_stock",
  "out_of_stock",
];

/** Operators that take two value inputs. */
export const BINARY_OPERATORS: readonly FilterOperator[] = ["between"];

/** Operators that take a list of values. */
export const LIST_OPERATORS: readonly FilterOperator[] = ["in", "not_in"];

export const filterValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
  z.array(z.union([z.string(), z.number()])),
]);

export type FilterValue = z.infer<typeof filterValueSchema>;

export interface FilterCondition {
  type: "condition";
  id?: string;
  field: string;
  operator: FilterOperator;
  value?: FilterValue;
  value2?: FilterValue;
}

export interface FilterGroup {
  type: "group";
  id?: string;
  match: "ALL" | "ANY";
  rules: FilterNode[];
}

export type FilterNode = FilterCondition | FilterGroup;

const conditionSchema: z.ZodType<FilterCondition> = z.object({
  type: z.literal("condition"),
  id: z.string().optional(),
  field: z.string().min(1).max(64),
  operator: z.enum(ALL_OPERATORS as unknown as [FilterOperator, ...FilterOperator[]]),
  value: filterValueSchema.optional(),
  value2: filterValueSchema.optional(),
});

export const filterGroupSchema: z.ZodType<FilterGroup> = z.lazy(() =>
  z.object({
    type: z.literal("group"),
    id: z.string().optional(),
    match: z.enum(["ALL", "ANY"]),
    rules: z.array(z.union([conditionSchema, filterGroupSchema])).max(50),
  }),
);

export const filterNodeSchema: z.ZodType<FilterNode> = z.union([
  conditionSchema,
  filterGroupSchema,
]);

export const emptyGroup = (): FilterGroup => ({
  type: "group",
  match: "ALL",
  rules: [],
});

export const isGroup = (node: FilterNode): node is FilterGroup => node.type === "group";

export function countConditions(node: FilterNode | null | undefined): number {
  if (!node) return 0;
  if (!isGroup(node)) return 1;
  return node.rules.reduce((total, rule) => total + countConditions(rule), 0);
}
