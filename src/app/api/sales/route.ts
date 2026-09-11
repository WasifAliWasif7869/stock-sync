import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { saleListQuerySchema, saleSchema } from "@/modules/sales/schemas";
import { createSale, listSales } from "@/modules/sales/service";

export const GET = route({ permission: "sale.view" }, async ({ searchParams, can }) => {
  const query = readQuery(searchParams, saleListQuerySchema);
  return listSales(query, can("report.financial"));
});

export const POST = route(
  { permission: "sale.create" },
  async ({ request, user, can }) => {
    const input = await readBody(request, saleSchema);

    if (!can("invoice.create")) input.createInvoice = false;

    const sale = await createSale(input, user.id);

    await recordAudit({
      userId: user.id,
      action: "sale.created",
      entity: "Sale",
      entityId: sale.id,
      summary: `Created sale ${sale.number} for ${sale.total.toString()}`,
      metadata: { number: sale.number, items: input.items.length },
    });

    return sale;
  },
);
