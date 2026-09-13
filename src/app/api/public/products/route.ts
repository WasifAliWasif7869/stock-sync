import { z } from "zod";
import { publicRoute, readQuery } from "@/lib/http/route";
import { sessionCan } from "@/lib/auth/session";
import { listPublicProducts } from "@/modules/public/service";

const querySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  brand: z.string().trim().max(120).optional(),
  availability: z.enum(["all", "in_stock"]).default("all"),
  minPrice: z.string().optional(),
  maxPrice: z.string().optional(),
  sort: z.enum(["newest", "price_asc", "price_desc", "name"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(24),
});

export const GET = publicRoute(async ({ searchParams }) => {
  const query = readQuery(searchParams, querySchema);
  return listPublicProducts(query, await sessionCan("catalog.price"));
});
