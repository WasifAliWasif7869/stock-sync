import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { brandUpdateSchema } from "@/modules/brands/schemas";
import { deleteBrand, updateBrand } from "@/modules/brands/service";

type Params = { id: string };

export const PATCH = route<Params>(
  { permission: "brand.manage" },
  async ({ params, request, user }) => {
    const input = await readBody(request, brandUpdateSchema);
    const brand = await updateBrand(params.id, input);

    await recordAudit({
      userId: user.id,
      action: "brand.updated",
      entity: "Brand",
      entityId: brand.id,
      summary: `Updated brand ${brand.name}`,
    });

    return brand;
  },
);

export const DELETE = route<Params>(
  { permission: "brand.manage" },
  async ({ params, user }) => {
    const result = await deleteBrand(params.id);

    await recordAudit({
      userId: user.id,
      action: "brand.deleted",
      entity: "Brand",
      entityId: params.id,
      summary: "Deleted brand",
    });

    return result;
  },
);
