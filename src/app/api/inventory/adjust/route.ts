import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { stockAdjustmentSchema } from "@/modules/inventory/schemas";
import { adjustStock } from "@/modules/inventory/service";

export const POST = route(
  { permission: "inventory.adjust" },
  async ({ request, user }) => {
    const input = await readBody(request, stockAdjustmentSchema);
    const movement = await adjustStock(input, user.id);

    await recordAudit({
      userId: user.id,
      action: "inventory.adjusted",
      entity: "Product",
      entityId: input.productId,
      summary: `Stock ${input.type.toLowerCase().replace(/_/g, " ")} of ${input.quantity}`,
      metadata: { type: input.type, quantity: input.quantity, reason: input.reason },
    });

    return movement;
  },
);
