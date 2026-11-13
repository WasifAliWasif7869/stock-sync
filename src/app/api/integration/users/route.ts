import { serviceRoute } from "@/lib/http/route";
import { listIntegrationUsers } from "@/modules/integration/service";

export const GET = serviceRoute(async () => ({ rows: await listIntegrationUsers() }));
