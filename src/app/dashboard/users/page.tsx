import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { hasAnyPermission } from "@/lib/permissions";
import { UsersView } from "@/modules/users/components/users-view";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  const user = await getSessionUser();
  if (!user || !hasAnyPermission(user.permissions, ["user.view", "user.shopkeeper"])) {
    redirect("/dashboard");
  }

  return <UsersView />;
}
