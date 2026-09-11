import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { SettingsView } from "@/modules/settings/components/settings-view";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user?.permissions.includes("settings.view")) redirect("/dashboard");

  return <SettingsView />;
}
