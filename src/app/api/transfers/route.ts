import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { transferQuerySchema, transferSchema } from "@/modules/transfers/schemas";
import { createTransfer, listTransfers } from "@/modules/transfers/service";

export const GET = route({ permission: "inventory.view" }, async ({ searchParams }) => {
  const query = readQuery(searchParams, transferQuerySchema);
  return listTransfers(query);
});

export const POST = route(
  { permission: "inventory.transfer" },
  async ({ request, user }) => {
    const input = await readBody(request, transferSchema);
    const transfer = await createTransfer(input, user.id);

    await recordAudit({
      userId: user.id,
      action: "stock.transferred",
      entity: "StockTransfer",
      entityId: transfer.id,
      summary: `Transfer ${transfer.number} — ${transfer.items.length} product(s)`,
    });

    return transfer;
  },
);
