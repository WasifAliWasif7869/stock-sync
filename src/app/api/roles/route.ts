import { route } from "@/lib/http/route";
import { listRoles } from "@/modules/users/service";

export const GET = route({}, async ({ can, assert }) => {
  if (!can("user.view")) assert("user.shopkeeper");
  const rows = await listRoles(can("user.view"));
  return { rows };
});
