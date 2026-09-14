import { z } from "zod";
import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { branchSchema } from "@/modules/branches/schemas";
import { createBranch, listBranches } from "@/modules/branches/service";

const querySchema = z.object({ includeInactive: z.coerce.boolean().default(true) });

export const GET = route({ permission: "branch.view" }, async ({ searchParams }) => {
  const query = readQuery(searchParams, querySchema);
  const rows = await listBranches(query.includeInactive);
  return { rows };
});

export const POST = route({ permission: "branch.manage" }, async ({ request, user }) => {
  const input = await readBody(request, branchSchema);
  const branch = await createBranch(input);

  await recordAudit({
    userId: user.id,
    action: "branch.created",
    entity: "Branch",
    entityId: branch.id,
    summary: `Created branch ${branch.name}`,
  });

  return branch;
});
