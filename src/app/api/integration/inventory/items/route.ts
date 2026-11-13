import { readQuery, serviceRoute } from "@/lib/http/route";
import { inventoryQuerySchema } from "@/modules/inventory/schemas";
import { listInventory } from "@/modules/inventory/service";

export const GET = serviceRoute(async ({ searchParams }) => {
  const query = readQuery(searchParams, inventoryQuerySchema);
  return listInventory(query);
});
