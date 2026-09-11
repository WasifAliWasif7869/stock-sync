import { z } from "zod";
import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { brandSchema } from "@/modules/brands/schemas";
import { createBrand, listBrands } from "@/modules/brands/service";

const querySchema = z.object({ includeInactive: z.coerce.boolean().default(true) });

export const GET = route({ permission: "brand.view" }, async ({ searchParams }) => {
  const query = readQuery(searchParams, querySchema);
  const rows = await listBrands(query.includeInactive);
  return { rows };
});

export const POST = route({ permission: "brand.manage" }, async ({ request, user }) => {
  const input = await readBody(request, brandSchema);
  const brand = await createBrand(input);

  await recordAudit({
    userId: user.id,
    action: "brand.created",
    entity: "Brand",
    entityId: brand.id,
    summary: `Created brand ${brand.name}`,
  });

  return brand;
});
