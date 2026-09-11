import { route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { deletePurchase, getPurchase } from "@/modules/purchases/service";

type Params = { id: string };

export const GET = route<Params>({ permission: "purchase.view" }, async ({ params }) =>
  getPurchase(params.id),
);

export const DELETE = route<Params>(
  { permission: "purchase.delete" },
  async ({ params, user }) => {
    const result = await deletePurchase(params.id, user.id);

    await recordAudit({
      userId: user.id,
      action: "purchase.deleted",
      entity: "Purchase",
      entityId: params.id,
      summary: "Deleted purchase and reversed its stock",
    });

    return result;
  },
);
