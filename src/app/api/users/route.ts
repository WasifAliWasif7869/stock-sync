import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { userCreateSchema } from "@/modules/users/schemas";
import { createUser, listUsers } from "@/modules/users/service";

export const GET = route({}, async ({ can, assert }) => {
  if (!can("user.view")) assert("user.shopkeeper");
  const rows = await listUsers(can("user.view"));
  return { rows };
});

export const POST = route({}, async ({ request, user, can, assert }) => {
  if (!can("user.manage")) assert("user.shopkeeper");

  const input = await readBody(request, userCreateSchema);
  const created = await createUser(input, can("user.manage"));

  await recordAudit({
    userId: user.id,
    action: "user.created",
    entity: "User",
    entityId: created.id,
    summary: `Created user ${created.name} (${created.email})`,
  });

  return created;
});
