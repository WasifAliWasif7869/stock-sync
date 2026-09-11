import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { stockCountSchema } from "@/modules/inventory/schemas";
import { recordStockCount } from "@/modules/inventory/service";

export const POST = route(
  { permission: "inventory.adjust" },
  async ({ request, user }) => {
    const input = await readBody(request, stockCountSchema);
    const movement = await recordStockCount(input, user.id);

    await recordAudit({
      userId: user.id,
      action: "inventory.counted",
      entity: "Product",
      entityId: input.productId,
      summary: `Stock counted at ${input.countedQuantity}`,
      metadata: { countedQuantity: input.countedQuantity },
    });

    return movement ?? { ok: true, unchanged: true };
  },
);
