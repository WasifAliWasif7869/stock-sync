import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { partyUpdateSchema } from "@/modules/vendors/schemas";
import { deleteVendor, getVendor, updateVendor } from "@/modules/vendors/service";

type Params = { id: string };

export const GET = route<Params>({ permission: "vendor.view" }, async ({ params }) =>
  getVendor(params.id),
);

export const PATCH = route<Params>(
  { permission: "vendor.manage" },
  async ({ params, request, user }) => {
    const input = await readBody(request, partyUpdateSchema);
    const vendor = await updateVendor(params.id, input);

    await recordAudit({
      userId: user.id,
      action: "vendor.updated",
      entity: "Vendor",
      entityId: vendor.id,
      summary: `Updated vendor ${vendor.name}`,
    });

    return vendor;
  },
);

export const DELETE = route<Params>(
  { permission: "vendor.delete" },
  async ({ params, user }) => {
    const result = await deleteVendor(params.id);

    await recordAudit({
      userId: user.id,
      action: "vendor.deleted",
      entity: "Vendor",
      entityId: params.id,
      summary: "Deleted vendor",
    });

    return result;
  },
);
