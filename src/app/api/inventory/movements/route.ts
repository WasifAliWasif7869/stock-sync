import { readQuery, route } from "@/lib/http/route";
import { movementQuerySchema } from "@/modules/inventory/schemas";
import { listMovements } from "@/modules/inventory/service";

export const GET = route({ permission: "inventory.view" }, async ({ searchParams }) => {
  const query = readQuery(searchParams, movementQuerySchema);
  return listMovements(query);
});
