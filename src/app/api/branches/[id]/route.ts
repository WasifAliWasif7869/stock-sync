import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { branchUpdateSchema } from "@/modules/branches/schemas";
import { deleteBranch, updateBranch } from "@/modules/branches/service";

type Params = { id: string };

export const PATCH = route<Params>(
  { permission: "branch.manage" },
  async ({ params, request, user }) => {
    const input = await readBody(request, branchUpdateSchema);
    const branch = await updateBranch(params.id, input);

    await recordAudit({
      userId: user.id,
      action: "branch.updated",
      entity: "Branch",
      entityId: branch.id,
      summary: `Updated branch ${branch.name}`,
    });

    return branch;
  },
);

export const DELETE = route<Params>(
  { permission: "branch.manage" },
  async ({ params, user }) => {
    const result = await deleteBranch(params.id);

    await recordAudit({
      userId: user.id,
      action: "branch.deleted",
      entity: "Branch",
      entityId: params.id,
      summary: "Deleted branch",
    });

    return result;
  },
);
