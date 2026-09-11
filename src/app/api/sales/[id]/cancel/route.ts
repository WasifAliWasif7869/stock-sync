import { route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { cancelSale } from "@/modules/sales/service";

type Params = { id: string };

export const POST = route<Params>(
  { permission: "sale.delete" },
  async ({ params, user }) => {
    const sale = await cancelSale(params.id, user.id);

    await recordAudit({
      userId: user.id,
      action: "sale.cancelled",
      entity: "Sale",
      entityId: sale.id,
      summary: `Cancelled sale ${sale.number}`,
    });

    return sale;
  },
);
