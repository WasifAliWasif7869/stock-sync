import { z } from "zod";
import { PaymentMethod } from "@prisma/client";

export const expenseSchema = z.object({
  title: z.string().trim().min(2, "Enter a title.").max(160),
  categoryId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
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
  description: z.string().trim().max(2000).optional().nullable(),
  reference: z.string().trim().max(120).optional().nullable(),
  attachmentKey: z.string().trim().optional().nullable(),
});

export type ExpenseInput = z.output<typeof expenseSchema>;
export type ExpenseFormValues = z.input<typeof expenseSchema>;

export const expenseUpdateSchema = expenseSchema.partial();
export type ExpenseUpdateInput = z.output<typeof expenseUpdateSchema>;

export const expenseListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  categoryId: z.string().optional(),
  method: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  sort: z.enum(["date", "amount", "title"]).default("date"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export type ExpenseListQuery = z.output<typeof expenseListQuerySchema>;

export const expenseCategorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  color: z.string().trim().max(20).optional().nullable(),
});
