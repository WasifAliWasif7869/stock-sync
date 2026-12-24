import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Boxes } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { getSiteBranding, sharePreview } from "@/lib/metadata";
import { storage } from "@/lib/storage";
import { getSettings } from "@/modules/settings/service";
import { listPublicCategories } from "@/modules/public/service";
import { PublicNav } from "@/modules/public/components/public-nav";
import { Button } from "@/components/ui/button";
import { RolePreviewBanner } from "@/components/layout/role-preview-banner";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  const description = `Browse the ${branding.siteName} catalog — genuine stock and live availability.`;

  return {
    title: { default: branding.siteName, template: `%s · ${branding.siteName}` },
    description,
    ...sharePreview(branding, { title: branding.siteName, description }),
  };
}

export default async function PublicLayout({ children }: LayoutProps<"/">) {
  const [settings, categories, user] = await Promise.all([
    getSettings(),
    listPublicCategories(),
    getSessionUser(),
  ]);

  const logoUrl = storage.getUrl(settings.logoKey);

  // Shop keepers have no back office, so their button goes to their account.
  const destination = !user
    ? { href: "/login", label: "Sign in" }
    : hasPermission(user.permissions, "dashboard.view")
      ? { href: "/dashboard", label: "Dashboard" }
      : { href: "/dashboard/account", label: "My account" };

  return (
    <div className="flex min-h-svh flex-col">
      {user?.previewingFrom ? <RolePreviewBanner roleLabel={user.role.label} /> : null}
      <header className="safe-top sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 px-4">
          <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold">
            {logoUrl ? (
              <span className="relative size-7 overflow-hidden rounded-md bg-muted">
                <Image
                  src={logoUrl}
                  alt=""
                  fill
                  sizes="28px"
                  className="object-contain"
                />
              </span>
            ) : (
              <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Boxes className="size-4" />
              </span>
            )}
            <span className="hidden sm:inline">{settings.businessName}</span>
          </Link>

          <PublicNav categories={categories} />

          <div className="ml-auto flex items-center gap-2">
            <Button size="sm" variant={user ? "default" : "outline"} asChild>
              <Link href={destination.href}>{destination.label}</Link>
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>

      <footer className="safe-bottom border-t">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {settings.legalName ?? settings.businessName}
          </p>
          <p className="flex flex-wrap gap-x-4">
            {settings.phone ? <span>{settings.phone}</span> : null}
            {settings.email ? <span>{settings.email}</span> : null}
            {settings.address ? (
              <span className="truncate">{settings.address}</span>
            ) : null}
          </p>
        </div>
      </footer>
    </div>
  );
}
