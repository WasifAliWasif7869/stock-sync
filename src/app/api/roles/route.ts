import { route } from "@/lib/http/route";
import { listRoles } from "@/modules/users/service";

export const GET = route({ permission: "user.view" }, async () => {
  const rows = await listRoles();
  return { rows };
});
