import { route } from "@/lib/http/route";
import { getProductMovements } from "@/modules/inventory/service";

type Params = { id: string };

export const GET = route<Params>({ permission: "inventory.view" }, async ({ params }) => {
  const rows = await getProductMovements(params.id, 30);
  return { rows };
});
