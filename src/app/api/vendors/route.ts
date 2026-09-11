import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { partyListQuerySchema, partySchema } from "@/modules/vendors/schemas";
import { createVendor, listVendors, searchVendors } from "@/modules/vendors/service";

export const GET = route({ permission: "vendor.view" }, async ({ searchParams }) => {
  if (searchParams.get("mode") === "search") {
    const rows = await searchVendors(searchParams.get("q") ?? undefined);
    return { rows };
  }
  const query = readQuery(searchParams, partyListQuerySchema);
  return listVendors(query);
});

export const POST = route({ permission: "vendor.manage" }, async ({ request, user }) => {
  const input = await readBody(request, partySchema);
  const vendor = await createVendor(input);

  await recordAudit({
    userId: user.id,
    action: "vendor.created",
    entity: "Vendor",
    entityId: vendor.id,
    summary: `Created vendor ${vendor.name}`,
  });

  return vendor;
});
