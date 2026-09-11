import type { FilterFieldKind, FilterOperator } from "@/lib/filters/types";

export interface FilterFieldMeta {
  key: string;
  label: string;
  kind: FilterFieldKind;
  group: string;
  options: { value: string; label: string }[] | null;
  optionsSource: "categories" | "brands" | null;
  operators: FilterOperator[];
}

export const OPERATOR_LABELS: Record<FilterOperator, string> = {
  contains: "contains",
  not_contains: "does not contain",
  starts_with: "starts with",
  ends_with: "ends with",
  equals: "equals",
  not_equals: "does not equal",
  is_empty: "is empty",
  is_not_empty: "is not empty",
  gt: "greater than",
  gte: "greater than or equal",
  lt: "less than",
  lte: "less than or equal",
  between: "between",
  on: "on",
  before: "before",
  after: "after",
  is: "is",
  is_not: "is not",
  in: "is any of",
  not_in: "is none of",
  is_true: "is yes",
  is_false: "is no",
  descendant_of: "is inside",
  in_stock: "in stock",
  low_stock: "low stock",
  out_of_stock: "out of stock",
};
