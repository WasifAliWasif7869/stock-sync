import { z } from "zod";
import { readQuery, serviceRoute } from "@/lib/http/route";
import { branchValuation } from "@/modules/integration/service";

const querySchema = z.object({ branchId: z.string().min(1) });

export const GET = serviceRoute(async ({ searchParams }) => {
  const { branchId } = readQuery(searchParams, querySchema);
  return branchValuation(branchId);
});
