import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

export const settingsSchema = z.object({
  businessName: z.string().trim().min(2, "Enter a business name.").max(120),
  legalName: optionalText(160),
  logoKey: z.string().trim().optional().nullable(),
  address: optionalText(400),
  phone: optionalText(40),
  email: z
    .union([z.string().trim().email("Enter a valid email address."), z.literal("")])
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  website: optionalText(200),
  taxNumber: optionalText(60),
  currencyCode: z.string().trim().min(2).max(8).default("PKR"),
  currencySymbol: z.string().trim().min(1).max(8).default("Rs."),
  invoicePrefix: z.string().trim().min(1).max(12).default("INV-"),
  salePrefix: z.string().trim().min(1).max(12).default("SAL-"),
  purchasePrefix: z.string().trim().min(1).max(12).default("PUR-"),
  paymentPrefix: z.string().trim().min(1).max(12).default("PAY-"),
  expensePrefix: z.string().trim().min(1).max(12).default("EXP-"),
  invoiceTerms: optionalText(2000),
  invoiceNotes: optionalText(2000),
  defaultTaxRate: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => {
      if (value === undefined || value === null || value === "") return "0";
      return typeof value === "number" ? String(value) : value.trim();
    })
    .refine((value) => Number.isFinite(Number(value)) && Number(value) >= 0, {
      message: "Enter a valid tax rate.",
    }),
  lowStockAlert: z.boolean().default(true),
  publicCatalog: z.boolean().default(true),
});

export type SettingsInput = z.output<typeof settingsSchema>;
export type SettingsFormValues = z.input<typeof settingsSchema>;
