import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { UsersView } from "@/modules/users/components/users-view";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  const user = await getSessionUser();
  if (!user?.permissions.includes("user.view")) redirect("/dashboard");

  return <UsersView />;
}
