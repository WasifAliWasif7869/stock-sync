import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { userUpdateSchema } from "@/modules/users/schemas";
import { deleteUser, updateUser } from "@/modules/users/service";

type Params = { id: string };

export const PATCH = route<Params>({}, async ({ params, request, user, can, assert }) => {
  if (!can("user.manage")) assert("user.shopkeeper");

  const input = await readBody(request, userUpdateSchema);
  const updated = await updateUser(params.id, input, user.id, can("user.manage"));

  await recordAudit({
    userId: user.id,
    action: "user.updated",
    entity: "User",
    entityId: updated.id,
    summary: `Updated user ${updated.name}`,
    metadata: { fields: Object.keys(input).filter((key) => key !== "password") },
  });

  return updated;
});

export const DELETE = route<Params>({}, async ({ params, user, can, assert }) => {
  if (!can("user.manage")) assert("user.shopkeeper");

  const result = await deleteUser(params.id, user.id, can("user.manage"));

  await recordAudit({
    userId: user.id,
    action: "user.deleted",
    entity: "User",
    entityId: params.id,
    summary: "Deleted user",
  });

  return result;
});
