import { z } from "zod";
import { PaymentDirection, PaymentMethod } from "@prisma/client";

export const paymentSchema = z
  .object({
    direction: z.nativeEnum(PaymentDirection),
    amount: z
      .union([z.string(), z.number()])
      .transform((value) => (typeof value === "number" ? String(value) : value.trim()))
      .refine((value) => value !== "" && Number.isFinite(Number(value)), {
        message: "Enter an amount.",
      })
      .refine((value) => Number(value) > 0, {
        message: "The amount must be greater than zero.",
      }),
    method: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
    date: z.string().min(1, "Choose a date."),
    reference: z.string().trim().max(120).optional().nullable(),
    notes: z.string().trim().max(1000).optional().nullable(),
    customerId: z.string().optional().nullable(),
    vendorId: z.string().optional().nullable(),
    saleId: z.string().optional().nullable(),
    purchaseId: z.string().optional().nullable(),
    invoiceId: z.string().optional().nullable(),
  })
  .refine(
    (data) =>
      data.direction === "INCOMING"
        ? Boolean(data.customerId || data.saleId || data.invoiceId)
        : Boolean(data.vendorId || data.purchaseId),
    {
      message: "Choose who this payment is with.",
      path: ["customerId"],
    },
  );

export type PaymentInput = z.output<typeof paymentSchema>;
export type PaymentFormValues = z.input<typeof paymentSchema>;

export const paymentListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  direction: z.enum(["all", "INCOMING", "OUTGOING"]).default("all"),
  method: z.string().optional(),
  customerId: z.string().optional(),
  vendorId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  sort: z.enum(["date", "amount", "number"]).default("date"),
  direction_sort: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export type PaymentListQuery = z.output<typeof paymentListQuerySchema>;
