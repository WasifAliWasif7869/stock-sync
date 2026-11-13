import { serviceRoute } from "@/lib/http/route";
import { listIntegrationBranches } from "@/modules/integration/service";

export const GET = serviceRoute(async () => ({ rows: await listIntegrationBranches() }));
