import { z } from "zod";

export const integrationLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const integrationDocumentsQuerySchema = z.object({
  type: z.enum(["purchase", "sale"]),
  id: z.string().optional(),
  branchId: z.string().optional(),
  since: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

export type IntegrationDocumentsQuery = z.output<typeof integrationDocumentsQuerySchema>;
