import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { purchaseListQuerySchema, purchaseSchema } from "@/modules/purchases/schemas";
import { createPurchase, listPurchases } from "@/modules/purchases/service";

export const GET = route({ permission: "purchase.view" }, async ({ searchParams }) => {
  const query = readQuery(searchParams, purchaseListQuerySchema);
  return listPurchases(query);
});

export const POST = route(
  { permission: "purchase.create" },
  async ({ request, user }) => {
    const input = await readBody(request, purchaseSchema);
    const purchase = await createPurchase(input, user.id);

    await recordAudit({
      userId: user.id,
      action: "purchase.created",
      entity: "Purchase",
      entityId: purchase.id,
      summary: `Created purchase ${purchase.number} for ${purchase.total.toString()}`,
      metadata: { number: purchase.number, items: input.items.length },
    });

    return purchase;
  },
);
