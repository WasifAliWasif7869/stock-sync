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

export const saleItemSchema = z.object({
  productId: z.string().min(1, "Choose a product."),
  quantity: amount("Quantity", { min: 0.001 }),
  unitPrice: amount("Unit price"),
  discount: optionalAmount(),
  tax: optionalAmount(),
});

export const saleSchema = z.object({
  customerId: z
    .string()
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  branchId: z.string().optional().nullable(),
  date: z.string().min(1, "Choose a date."),
  status: z.nativeEnum(DocumentStatus).default(DocumentStatus.COMPLETED),
  items: z.array(saleItemSchema).min(1, "Add at least one line item."),
  discount: optionalAmount(),
  tax: optionalAmount(),
  paidAmount: optionalAmount(),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  paymentReference: z.string().trim().max(120).optional().nullable(),
  createInvoice: z.boolean().default(true),
  dueDays: z.coerce.number().int().min(0).max(365).default(14),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export type SaleInput = z.output<typeof saleSchema>;
export type SaleFormValues = z.input<typeof saleSchema>;

export const saleListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  customerId: z.string().optional(),
  status: z.enum(["all", "DRAFT", "COMPLETED", "CANCELLED"]).default("all"),
  paymentStatus: z.enum(["all", "UNPAID", "PARTIAL", "PAID"]).default("all"),
  from: z.string().optional(),
  to: z.string().optional(),
  sort: z.enum(["date", "number", "total", "dueAmount", "grossProfit"]).default("date"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export type SaleListQuery = z.output<typeof saleListQuerySchema>;
