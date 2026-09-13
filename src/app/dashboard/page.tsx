import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { DashboardView } from "@/modules/dashboard/components/dashboard-view";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (user && !hasPermission(user.permissions, "dashboard.view")) {
    redirect("/products");
  }

  return <DashboardView />;
}
