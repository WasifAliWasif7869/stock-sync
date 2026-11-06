import { z } from "zod";
import { ROLES } from "@/lib/permissions";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(128, "That password is too long."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "The two passwords do not match.",
    path: ["confirmPassword"],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
});

export type ProfileInput = z.infer<typeof profileSchema>;

export const PREVIEWABLE_ROLES = [
  ROLES.MANAGER.name,
  ROLES.STAFF.name,
  ROLES.SHOPKEEPER.name,
] as const;

export const previewRoleSchema = z.object({
  role: z.enum(PREVIEWABLE_ROLES),
});
