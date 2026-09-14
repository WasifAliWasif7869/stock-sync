import { z } from "zod";
import { DocumentStatus, PaymentMethod } from "@prisma/client";

const amount = (label: string, { min = 0 }: { min?: number } = {}) =>
  z
    .union([z.string(), z.number()])
    .transform((value) => (typeof value === "number" ? String(value) : value.trim()))
    .refine((value) => value !== "" && Number.isFinite(Number(value)), {
      message: `${label} must be a number.`,
    })
    .refine((value) => Number(value) >= min, {
      message: `${label} cannot be less than ${min}.`,
    });

const optionalAmount = () =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => {
      if (value === undefined || value === null || value === "") return "0";
      return typeof value === "number" ? String(value) : value.trim();
    })
    .refine((value) => Number.isFinite(Number(value)), { message: "Must be a number." });

export const purchaseItemSchema = z.object({
  productId: z.string().min(1, "Choose a product."),
  quantity: amount("Quantity", { min: 0.001 }),
  unitCost: amount("Unit cost"),
  discount: optionalAmount(),
  tax: optionalAmount(),
});

export const purchaseSchema = z.object({
  vendorId: z.string().min(1, "Choose a vendor."),
  branchId: z.string().optional().nullable(),
  date: z.string().min(1, "Choose a date."),
  status: z.nativeEnum(DocumentStatus).default(DocumentStatus.COMPLETED),
  items: z.array(purchaseItemSchema).min(1, "Add at least one line item."),
  discount: optionalAmount(),
  tax: optionalAmount(),
  paidAmount: optionalAmount(),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  paymentReference: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export type PurchaseInput = z.output<typeof purchaseSchema>;
export type PurchaseFormValues = z.input<typeof purchaseSchema>;

export const purchaseListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  vendorId: z.string().optional(),
  status: z.enum(["all", "DRAFT", "COMPLETED", "CANCELLED"]).default("all"),
  paymentStatus: z.enum(["all", "UNPAID", "PARTIAL", "PAID"]).default("all"),
  from: z.string().optional(),
  to: z.string().optional(),
  sort: z.enum(["date", "number", "total", "dueAmount"]).default("date"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export type PurchaseListQuery = z.output<typeof purchaseListQuerySchema>;
