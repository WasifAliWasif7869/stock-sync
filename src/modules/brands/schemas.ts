import { z } from "zod";

export const brandSchema = z.object({
  name: z.string().trim().min(2, "Enter a brand name.").max(80),
  slug: z.string().trim().max(90).optional().nullable(),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  logoKey: z.string().trim().optional().nullable(),
  isActive: z.boolean().default(true),
});

export type BrandInput = z.output<typeof brandSchema>;
export type BrandFormValues = z.input<typeof brandSchema>;
export const brandUpdateSchema = brandSchema.partial();
export type BrandUpdateInput = z.infer<typeof brandUpdateSchema>;
