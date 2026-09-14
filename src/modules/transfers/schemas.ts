import { z } from "zod";

const quantityField = z
  .union([z.string(), z.number()])
  .transform((value) => (typeof value === "number" ? String(value) : value.trim()))
  .refine((value) => value !== "" && Number.isFinite(Number(value)), {
    message: "Enter a quantity.",
  })
  .refine((value) => Number(value) > 0, {
    message: "Quantity must be greater than zero.",
  });

export const transferItemSchema = z.object({
  productId: z.string().min(1, "Choose a product."),
  quantity: quantityField,
});

export const transferSchema = z
  .object({
    fromBranchId: z.string().min(1, "Choose the branch to move stock from."),
    toBranchId: z.string().min(1, "Choose the branch to move stock to."),
    date: z.string().optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
    items: z.array(transferItemSchema).min(1, "Add at least one product."),
  })
  .refine((value) => value.fromBranchId !== value.toBranchId, {
    message: "Choose two different branches.",
    path: ["toBranchId"],
  });

export type TransferInput = z.output<typeof transferSchema>;
export type TransferFormValues = z.input<typeof transferSchema>;

export const transferQuerySchema = z.object({
  branchId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});
