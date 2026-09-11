import { z } from "zod";

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Enter a category name.").max(80),
  slug: z.string().trim().max(90).optional().nullable(),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  parentId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  imageKey: z.string().trim().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export type CategoryInput = z.output<typeof categorySchema>;
export type CategoryFormValues = z.input<typeof categorySchema>;

export const categoryUpdateSchema = categorySchema.partial();
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;

export const categoryMoveSchema = z.object({
  parentId: z.string().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

export const categoryReorderSchema = z.object({
  items: z
    .array(z.object({ id: z.string(), sortOrder: z.number().int().min(0) }))
    .min(1)
    .max(500),
});
