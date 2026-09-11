import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { userUpdateSchema } from "@/modules/users/schemas";
import { deleteUser, updateUser } from "@/modules/users/service";

type Params = { id: string };

export const PATCH = route<Params>(
  { permission: "user.manage" },
  async ({ params, request, user }) => {
    const input = await readBody(request, userUpdateSchema);
    const updated = await updateUser(params.id, input, user.id);

    await recordAudit({
      userId: user.id,
      action: "user.updated",
      entity: "User",
      entityId: updated.id,
      summary: `Updated user ${updated.name}`,
      metadata: { fields: Object.keys(input).filter((key) => key !== "password") },
    });

    return updated;
  },
);

export const DELETE = route<Params>(
  { permission: "user.manage" },
  async ({ params, user }) => {
    const result = await deleteUser(params.id, user.id);

    await recordAudit({
      userId: user.id,
      action: "user.deleted",
      entity: "User",
      entityId: params.id,
      summary: "Deleted user",
    });

    return result;
  },
);
