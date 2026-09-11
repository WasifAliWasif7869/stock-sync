import { route } from "@/lib/http/route";
import { visibleFields } from "@/lib/filters/registry";
import { OPERATORS_BY_KIND } from "@/lib/filters/types";
import { productFilterRegistry } from "@/modules/products/filter-fields";

export const GET = route({ permission: "product.view" }, async ({ user }) => {
  const fields = visibleFields(productFilterRegistry, new Set(user.permissions));
  return {
    fields: fields.map((field) => ({
      key: field.key,
      label: field.label,
      kind: field.kind,
      group: field.group ?? "Other",
      options: field.options ?? null,
      optionsSource: field.optionsSource ?? null,
      operators: field.operators ?? OPERATORS_BY_KIND[field.kind],
    })),
  };
});
