import { z } from "zod";
import { InvoiceStatus } from "@prisma/client";

export const invoiceListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(["all", ...Object.values(InvoiceStatus)]).default("all"),
  customerId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  sort: z
    .enum(["issueDate", "dueDate", "number", "total", "dueAmount"])
    .default("issueDate"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export type InvoiceListQuery = z.output<typeof invoiceListQuerySchema>;

export const invoiceUpdateSchema = z.object({
  status: z.nativeEnum(InvoiceStatus).optional(),
  dueDate: z.string().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  terms: z.string().trim().max(2000).optional().nullable(),
});

export type InvoiceUpdateInput = z.output<typeof invoiceUpdateSchema>;
