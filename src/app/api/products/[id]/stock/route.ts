import { route } from "@/lib/http/route";
import { listProductStockByBranch } from "@/modules/inventory/service";

type Params = { id: string };

export const GET = route<Params>(
  { permission: "inventory.view" },
  async ({ params }) => ({ rows: await listProductStockByBranch(params.id) }),
);
