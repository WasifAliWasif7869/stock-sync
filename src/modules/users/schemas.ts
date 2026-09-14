import { z } from "zod";

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  phone: z
    .string()
    .trim()
    .max(40)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  password: z.string().min(8, "Use at least 8 characters.").max(128),
  roleId: z.string().min(1, "Choose a role."),
  branchId: z
    .string()
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  isActive: z.boolean().default(true),
});

export type UserCreateInput = z.output<typeof userCreateSchema>;
export type UserFormValues = z.input<typeof userCreateSchema>;

/**
 * Shared by the create and edit dialogs. An empty password means "unchanged"
 * when editing; the dialog enforces the minimum length when creating.
 */
export const userFormSchema = userCreateSchema.extend({
  password: z.string().max(128).optional().default(""),
});

export type UserFormInput = z.output<typeof userFormSchema>;
export type UserFormValuesInput = z.input<typeof userFormSchema>;

export const userUpdateSchema = userCreateSchema
  .partial()
  .extend({ password: z.string().min(8).max(128).optional().or(z.literal("")) });

export type UserUpdateInput = z.output<typeof userUpdateSchema>;
