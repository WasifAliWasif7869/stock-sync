"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useMemo } from "react";
import { Plus } from "lucide-react";
import {
  NAV_SECTIONS,
  QUICK_ACTIONS,
  canSeeNavItem,
} from "@/components/layout/nav-config";
import { useSession } from "@/components/layout/session-context";
import { CommandPalette } from "@/components/layout/command-palette";
import { BranchSwitcher } from "@/components/layout/branch-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

const LABEL_OVERRIDES: Record<string, string> = {
  dashboard: "Dashboard",
  new: "New",
  edit: "Edit",
  movements: "Stock movements",
};

function titleFor(segment: string, href: string): string {
  for (const section of NAV_SECTIONS) {
    const match = section.items.find((item) => item.href === href);
    if (match) return match.title;
  }
  return (
    LABEL_OVERRIDES[segment] ??
    segment.replace(/-/g, " ").replace(/^\w/, (char) => char.toUpperCase())
  );
}

export function AppHeader() {
  const pathname = usePathname();
  const { can } = useSession();

  const crumbs = useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    return segments.map((segment, index) => {
      const href = `/${segments.slice(0, index + 1).join("/")}`;
      // Record ids are long generated strings — show them shortened.
      const isId = segment.length > 20 && !segment.includes("-");
      return {
        href,
        label: isId ? `#${segment.slice(-6)}` : titleFor(segment, href),
        isLast: index === segments.length - 1,
      };
    });
  }, [pathname]);

  const actions = QUICK_ACTIONS.filter((item) => canSeeNavItem(item, can));

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 h-4" />

      <Breadcrumb className="min-w-0">
        <BreadcrumbList>
          {crumbs.map((crumb) => (
            <Fragment key={crumb.href}>
              <BreadcrumbItem className="hidden md:block">
                {crumb.isLast ? (
                  <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={crumb.href}>{crumb.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {crumb.isLast ? null : <BreadcrumbSeparator className="hidden md:block" />}
            </Fragment>
          ))}
          <BreadcrumbItem className="md:hidden">
            <BreadcrumbPage>{crumbs.at(-1)?.label ?? "Dashboard"}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ml-auto flex items-center gap-2">
        <BranchSwitcher className="hidden sm:flex" />
        <CommandPalette />
        {actions.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" className="gap-1.5">
                <Plus className="size-4" />
                <span className="hidden sm:inline">Create</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>Quick actions</DropdownMenuLabel>
              {actions.map((action) => (
                <DropdownMenuItem key={action.href} asChild>
                  <Link href={action.href}>
                    <action.icon className="size-4" />
                    {action.title}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        <ThemeToggle />
      </div>
    </header>
  );
}
