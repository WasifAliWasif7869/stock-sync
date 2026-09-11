import { route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { cancelPurchase } from "@/modules/purchases/service";

type Params = { id: string };

export const POST = route<Params>(
  { permission: "purchase.delete" },
  async ({ params, user }) => {
    const purchase = await cancelPurchase(params.id, user.id);

    await recordAudit({
      userId: user.id,
      action: "purchase.cancelled",
      entity: "Purchase",
      entityId: purchase.id,
      summary: `Cancelled purchase ${purchase.number}`,
    });

    return purchase;
  },
);
