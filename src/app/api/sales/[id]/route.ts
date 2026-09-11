import { route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { deleteSale, getSale } from "@/modules/sales/service";

type Params = { id: string };

export const GET = route<Params>({ permission: "sale.view" }, async ({ params, can }) =>
  getSale(params.id, can("report.financial")),
);

export const DELETE = route<Params>(
  { permission: "sale.delete" },
  async ({ params, user }) => {
    const result = await deleteSale(params.id, user.id);

    await recordAudit({
      userId: user.id,
      action: "sale.deleted",
      entity: "Sale",
      entityId: params.id,
      summary: "Deleted sale and returned its stock",
    });

    return result;
  },
);
