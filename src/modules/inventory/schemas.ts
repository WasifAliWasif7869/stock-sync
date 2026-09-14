import { z } from "zod";
import { StockMovementType } from "@prisma/client";

const quantityField = z
  .union([z.string(), z.number()])
  .transform((value) => (typeof value === "number" ? String(value) : value.trim()))
  .refine((value) => value !== "" && Number.isFinite(Number(value)), {
    message: "Enter a quantity.",
  })
  .refine((value) => Number(value) > 0, {
    message: "Quantity must be greater than zero.",
  });

export const ADJUSTMENT_TYPES = [
  StockMovementType.MANUAL_IN,
  StockMovementType.MANUAL_OUT,
  StockMovementType.ADJUSTMENT,
  StockMovementType.DAMAGED,
  StockMovementType.SALES_RETURN,
  StockMovementType.PURCHASE_RETURN,
] as const;

export const stockAdjustmentSchema = z.object({
  productId: z.string().min(1, "Choose a product."),
  branchId: z.string().optional().nullable(),
  type: z.enum(ADJUSTMENT_TYPES),
  quantity: quantityField,
  reason: z.string().trim().max(300).optional().nullable(),
  unitCost: z
    .union([z.string(), z.number(), z.null()])
    .optional()
    .transform((value) => {
      if (value === null || value === undefined) return null;
      const asString = typeof value === "number" ? String(value) : value.trim();
      return asString === "" ? null : asString;
    }),
});

export type StockAdjustmentInput = z.output<typeof stockAdjustmentSchema>;
export type StockAdjustmentFormValues = z.input<typeof stockAdjustmentSchema>;

export const stockCountSchema = z.object({
  productId: z.string().min(1),
  branchId: z.string().optional().nullable(),
  countedQuantity: z
    .union([z.string(), z.number()])
    .transform((value) => (typeof value === "number" ? String(value) : value.trim()))
    .refine((value) => value !== "" && Number.isFinite(Number(value)), {
      message: "Enter the counted quantity.",
    }),
  reason: z.string().trim().max(300).optional().nullable(),
});

export type StockCountInput = z.output<typeof stockCountSchema>;

export const movementQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  productId: z.string().optional(),
  branchId: z.string().optional(),
  type: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export const inventoryQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  branchId: z.string().optional(),
  categoryId: z.string().optional(),
  stock: z.enum(["all", "in_stock", "low_stock", "out_of_stock"]).default("all"),
  sort: z
    .enum(["name", "sku", "stock", "stockValue", "sellingValue", "potentialProfit"])
    .default("stockValue"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});
