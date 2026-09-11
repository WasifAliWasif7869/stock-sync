import { z } from "zod";
import { readBody, readQuery, route } from "@/lib/http/route";
import { savedFilterSchema } from "@/modules/products/schemas";
import { createSavedFilter, listSavedFilters } from "@/modules/filters/service";

const querySchema = z.object({ module: z.string().default("products") });

export const GET = route({}, async ({ searchParams, user }) => {
  const query = readQuery(searchParams, querySchema);
  const rows = await listSavedFilters(query.module, user.id);
  return { rows };
});

export const POST = route({}, async ({ request, user, can }) => {
  const input = await readBody(request, savedFilterSchema);
  return createSavedFilter(input, user.id, can("role.manage") || can("user.manage"));
});
