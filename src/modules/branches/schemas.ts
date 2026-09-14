import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

export const branchSchema = z.object({
  name: z.string().trim().min(2, "Enter a branch name.").max(80),
  code: z
    .string()
    .trim()
    .max(12, "Use 12 characters or fewer.")
    .optional()
    .nullable()
    .transform((value) => (value ? value.toUpperCase() : null)),
  address: optionalText(300),
  phone: optionalText(40),
  email: optionalText(120),
  isActive: z.boolean().default(true),
});

export type BranchInput = z.output<typeof branchSchema>;
export type BranchFormValues = z.input<typeof branchSchema>;
export const branchUpdateSchema = branchSchema.partial();
export type BranchUpdateInput = z.infer<typeof branchUpdateSchema>;
