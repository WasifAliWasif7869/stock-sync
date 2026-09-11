import { readQuery, route } from "@/lib/http/route";
import { inventoryQuerySchema } from "@/modules/inventory/schemas";
import { listInventory } from "@/modules/inventory/service";

export const GET = route(
  { permission: "inventory.view" },
  async ({ searchParams, can }) => {
    const query = readQuery(searchParams, inventoryQuerySchema);
    const result = await listInventory(query);

    if (can("inventory.valuation")) return result;

    // Without valuation rights the quantities are visible but the money is not.
    return {
      ...result,
      rows: result.rows.map((row) => ({
        ...row,
        purchaseCost: "0",
        stockValue: "0",
        sellingValue: "0",
        potentialProfit: "0",
      })),
      summary: {
        totalUnits: result.summary.totalUnits,
        costValue: "0",
        sellingValue: "0",
        potentialProfit: "0",
      },
      valuationHidden: true,
    };
  },
);
