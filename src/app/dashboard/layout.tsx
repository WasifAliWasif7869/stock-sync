import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getSettings } from "@/modules/settings/service";
import { SessionProvider } from "@/components/layout/session-context";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppHeader } from "@/components/layout/app-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard");

  const settings = await getSettings();

  return (
    <SessionProvider user={user} currencySymbol={settings.currencySymbol}>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <AppHeader />
          <main className="flex flex-1 flex-col gap-4 p-4 md:gap-6 md:p-6">
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </SessionProvider>
  );
}
