import { readQuery, serviceRoute } from "@/lib/http/route";
import { integrationDocumentsQuerySchema } from "@/modules/integration/schemas";
import { listIntegrationDocuments } from "@/modules/integration/service";

export const GET = serviceRoute(async ({ searchParams }) => {
  const query = readQuery(searchParams, integrationDocumentsQuerySchema);
  return listIntegrationDocuments(query);
});
