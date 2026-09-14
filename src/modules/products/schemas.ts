import { z } from "zod";
import { ProductUnit } from "@prisma/client";
import { filterGroupSchema } from "@/lib/filters/types";

const decimalString = (label: string, { min = 0 }: { min?: number } = {}) =>
  z
    .union([z.string(), z.number()])
    .transform((value) => (typeof value === "number" ? String(value) : value.trim()))
    .refine((value) => value !== "" && Number.isFinite(Number(value)), {
      message: `${label} must be a number.`,
    })
    .refine((value) => Number(value) >= min, {
      message: `${label} cannot be less than ${min}.`,
    });

const optionalDecimal = (label: string) =>
  z
    .union([z.string(), z.number(), z.null()])
    .optional()
    .transform((value) => {
      if (value === null || value === undefined) return null;
      const asString = typeof value === "number" ? String(value) : value.trim();
      return asString === "" ? null : asString;
    })
    .refine((value) => value === null || Number.isFinite(Number(value)), {
      message: `${label} must be a number.`,
    });

const optionalId = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((value) => (value ? value : null));

export const productImageInputSchema = z.object({
  key: z.string().min(1),
  alt: z.string().trim().max(160).optional().nullable(),
  sortOrder: z.number().int().min(0).default(0),
  isPrimary: z.boolean().default(false),
  width: z.number().int().positive().optional().nullable(),
  height: z.number().int().positive().optional().nullable(),
  size: z.number().int().positive().optional().nullable(),
  mimeType: z.string().optional().nullable(),
});

export const productSchema = z.object({
  branchId: z.string().optional().nullable(),
  name: z.string().trim().min(2, "Enter a product name.").max(160),
  sku: z
    .string()
    .trim()
    .min(1, "Enter a SKU.")
    .max(64)
    .regex(/^[A-Za-z0-9._\-/]+$/, "SKU can only contain letters, numbers, . _ - and /"),
  barcode: z
    .string()
    .trim()
    .max(64)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  slug: z.string().trim().max(90).optional().nullable(),
  description: z
    .string()
    .trim()
    .max(5000)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  categoryId: optionalId,
  brandId: optionalId,
  unit: z.nativeEnum(ProductUnit).default(ProductUnit.PCS),
  purchaseCost: decimalString("Purchase cost"),
  sellingPrice: decimalString("Selling price"),
  minStock: decimalString("Minimum stock"),
  maxStock: optionalDecimal("Maximum stock"),
  isActive: z.boolean().default(true),
  isPublic: z.boolean().default(false),
  images: z.array(productImageInputSchema).max(10).default([]),
  /** Only honoured on create — later changes must go through stock movements. */
  openingStock: optionalDecimal("Opening stock"),
});

export type ProductInput = z.output<typeof productSchema>;
export type ProductFormValues = z.input<typeof productSchema>;

export const productUpdateSchema = productSchema.partial().extend({
  images: z.array(productImageInputSchema).max(10).optional(),
});

export type ProductUpdateInput = z.output<typeof productUpdateSchema>;

export const PRODUCT_SORT_FIELDS = [
  "name",
  "sku",
  "sellingPrice",
  "purchaseCost",
  "stock",
  "createdAt",
  "updatedAt",
] as const;

export const productListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  sort: z.enum(PRODUCT_SORT_FIELDS).optional(),
  direction: z.enum(["asc", "desc"]).default("desc"),
  categoryId: z.string().optional(),
  brandId: z.string().optional(),
  branchId: z.string().optional(),
  status: z.enum(["active", "inactive", "archived", "all"]).default("active"),
  visibility: z.enum(["public", "private", "all"]).default("all"),
  stock: z.enum(["in_stock", "low_stock", "out_of_stock", "all"]).default("all"),
  /** base64url-encoded advanced filter tree */
  filter: z.string().optional(),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const productSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  branchId: z.string().optional(),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  includeInactive: z.coerce.boolean().default(false),
});

export const bulkActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("activate"), ids: z.array(z.string()).min(1) }),
  z.object({ action: z.literal("deactivate"), ids: z.array(z.string()).min(1) }),
  z.object({ action: z.literal("archive"), ids: z.array(z.string()).min(1) }),
  z.object({ action: z.literal("restore"), ids: z.array(z.string()).min(1) }),
  z.object({ action: z.literal("make_public"), ids: z.array(z.string()).min(1) }),
  z.object({ action: z.literal("make_private"), ids: z.array(z.string()).min(1) }),
  z.object({
    action: z.literal("change_category"),
    ids: z.array(z.string()).min(1),
    categoryId: z.string().nullable(),
  }),
  z.object({
    action: z.literal("adjust_price"),
    ids: z.array(z.string()).min(1),
    mode: z.enum(["set", "increase_percent", "decrease_percent"]),
    field: z.enum(["sellingPrice", "purchaseCost"]),
    value: z.union([z.string(), z.number()]),
  }),
]);

export type BulkAction = z.infer<typeof bulkActionSchema>;

export const savedFilterSchema = z.object({
  name: z.string().trim().min(1, "Give this filter a name.").max(80),
  module: z.string().trim().min(1).max(40).default("products"),
  filter: filterGroupSchema,
  isShared: z.boolean().default(false),
});

export type SavedFilterInput = z.infer<typeof savedFilterSchema>;
