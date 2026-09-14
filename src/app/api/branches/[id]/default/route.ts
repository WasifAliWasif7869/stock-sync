import { route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { makeDefaultBranch } from "@/modules/branches/service";

type Params = { id: string };

export const POST = route<Params>(
  { permission: "branch.manage" },
  async ({ params, user }) => {
    const branch = await makeDefaultBranch(params.id);

    await recordAudit({
      userId: user.id,
      action: "branch.set_default",
      entity: "Branch",
      entityId: branch.id,
      summary: `Made ${branch.name} the head branch`,
    });

    return branch;
  },
);
