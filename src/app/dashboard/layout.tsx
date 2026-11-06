import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { storage } from "@/lib/storage";
import { getSettings } from "@/modules/settings/service";
import { SessionProvider } from "@/components/layout/session-context";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppHeader } from "@/components/layout/app-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { OfflineIndicator } from "@/components/pwa/offline-indicator";
import { InstallPromptProvider } from "@/components/pwa/install-prompt-provider";
import { BranchProvider } from "@/components/layout/branch-context";
import { RolePreviewBanner } from "@/components/layout/role-preview-banner";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard");

  const settings = await getSettings();

  return (
    <SessionProvider
      user={user}
      currencySymbol={settings.currencySymbol}
      branding={{
        name: settings.businessName,
        logoUrl: storage.getUrl(settings.logoKey),
      }}
    >
      <BranchProvider>
        <InstallPromptProvider>
          <SidebarProvider>
            <AppSidebar />
            <SidebarInset className="h-svh min-w-0 overflow-hidden">
              <div className="safe-top z-30 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                <OfflineIndicator />
                {user.previewingFrom ? (
                  <RolePreviewBanner roleLabel={user.role.label} />
                ) : null}
                <AppHeader />
              </div>
              {/* Bottom padding clears the mobile tab bar and the iOS home indicator. */}
              <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:gap-6 md:p-6 md:pb-6">
                {children}
              </main>
              <MobileNav />
            </SidebarInset>
          </SidebarProvider>
        </InstallPromptProvider>
      </BranchProvider>
    </SessionProvider>
  );
}
