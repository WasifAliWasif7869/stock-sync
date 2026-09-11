import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { userCreateSchema } from "@/modules/users/schemas";
import { createUser, listUsers } from "@/modules/users/service";

export const GET = route({ permission: "user.view" }, async () => {
  const rows = await listUsers();
  return { rows };
});

export const POST = route({ permission: "user.manage" }, async ({ request, user }) => {
  const input = await readBody(request, userCreateSchema);
  const created = await createUser(input);

  await recordAudit({
    userId: user.id,
    action: "user.created",
    entity: "User",
    entityId: created.id,
    summary: `Created user ${created.name} (${created.email})`,
  });

  return created;
});
