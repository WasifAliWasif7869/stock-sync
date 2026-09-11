import { ProductUnit } from "@prisma/client";
import { buildRegistry, type FilterFieldDef } from "@/lib/filters/registry";

const UNIT_OPTIONS = Object.values(ProductUnit).map((unit) => ({
  value: unit,
  label: unit.charAt(0) + unit.slice(1).toLowerCase(),
}));

export const PRODUCT_FILTER_FIELDS: FilterFieldDef[] = [
  { key: "name", label: "Name", kind: "text", group: "Details" },
  { key: "sku", label: "SKU", kind: "text", group: "Details" },
  { key: "barcode", label: "Barcode", kind: "text", group: "Details" },
  { key: "description", label: "Description", kind: "text", group: "Details" },
  {
    key: "categoryId",
    label: "Category",
    kind: "category",
    group: "Classification",
    optionsSource: "categories",
  },
  {
    key: "brandId",
    label: "Brand",
    kind: "enum",
    group: "Classification",
    optionsSource: "brands",
  },
  {
    key: "unit",
    label: "Unit",
    kind: "enum",
    group: "Classification",
    options: UNIT_OPTIONS,
  },
  {
    key: "sellingPrice",
    label: "Selling price",
    kind: "money",
    group: "Pricing",
  },
  {
    key: "purchaseCost",
    label: "Purchase cost",
    kind: "money",
    group: "Pricing",
    permission: "product.cost",
  },
  { key: "stock", label: "Stock", kind: "stock", group: "Inventory" },
  { key: "minStock", label: "Minimum stock", kind: "number", group: "Inventory" },
  { key: "isActive", label: "Active", kind: "boolean", group: "Status" },
  { key: "isPublic", label: "Public", kind: "boolean", group: "Status" },
  { key: "isArchived", label: "Archived", kind: "boolean", group: "Status" },
  { key: "createdAt", label: "Created", kind: "date", group: "Dates" },
  { key: "updatedAt", label: "Updated", kind: "date", group: "Dates" },
];

export const productFilterRegistry = buildRegistry(PRODUCT_FILTER_FIELDS);
