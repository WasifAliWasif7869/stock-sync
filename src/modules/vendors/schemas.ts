import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

export const partySchema = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(120),
  company: optionalText(120),
  phone: optionalText(40),
  email: z
    .union([z.string().trim().email("Enter a valid email address."), z.literal("")])
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  address: optionalText(300),
  notes: optionalText(1000),
  isActive: z.boolean().default(true),
  openingBalance: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => {
      if (value === undefined || value === null || value === "") return "0";
      return typeof value === "number" ? String(value) : value.trim();
    })
    .refine((value) => Number.isFinite(Number(value)), {
      message: "Opening balance must be a number.",
    }),
});

export type PartyInput = z.output<typeof partySchema>;
export type PartyFormValues = z.input<typeof partySchema>;

export const partyUpdateSchema = partySchema.partial();
export type PartyUpdateInput = z.output<typeof partyUpdateSchema>;

export const partyListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(["active", "inactive", "all"]).default("all"),
  balance: z.enum(["all", "outstanding", "settled"]).default("all"),
  sort: z.enum(["name", "createdAt", "outstanding", "total"]).default("name"),
  direction: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export type PartyListQuery = z.output<typeof partyListQuerySchema>;
