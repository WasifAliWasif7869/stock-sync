import type { FilterFieldKind, FilterOperator } from "@/lib/filters/types";
import { OPERATORS_BY_KIND } from "@/lib/filters/types";
import type { PermissionKey } from "@/lib/permissions";

export interface FilterFieldOption {
  value: string;
  label: string;
}

export interface FilterFieldDef {
  key: string;
  label: string;
  kind: FilterFieldKind;
  group?: string;
  /** Prisma column this maps to; defaults to `key`. */
  column?: string;
  /** Static options for enum fields. */
  options?: FilterFieldOption[];
  /** Endpoint the UI can query for options (categories, brands…). */
  optionsSource?: "categories" | "brands";
  /** Viewing/filtering by this field requires a permission. */
  permission?: PermissionKey;
  operators?: readonly FilterOperator[];
}

export type FilterRegistry = Record<string, FilterFieldDef>;

export function buildRegistry(fields: FilterFieldDef[]): FilterRegistry {
  return Object.fromEntries(
    fields.map((field) => [
      field.key,
      { ...field, operators: field.operators ?? OPERATORS_BY_KIND[field.kind] },
    ]),
  );
}

/** Registry entries the given permission set is allowed to see, for the UI. */
export function visibleFields(
  registry: FilterRegistry,
  granted: Set<string>,
): FilterFieldDef[] {
  return Object.values(registry).filter(
    (field) => !field.permission || granted.has(field.permission),
  );
}
