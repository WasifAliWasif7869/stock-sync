"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ChevronsUpDown,
  ExternalLink,
  Eye,
  LogOut,
  Settings2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { initials } from "@/lib/format";
import { ROLES } from "@/lib/permissions";
import { PREVIEWABLE_ROLES } from "@/modules/auth/schemas";
import { useSession } from "@/components/layout/session-context";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

export function UserMenu() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const { isMobile } = useSidebar();

  const logout = useMutation({
    mutationFn: () => api.post("/api/auth/logout"),
    onSuccess: () => {
      router.replace("/login");
      router.refresh();
    },
    onError: () => toast.error("Could not sign you out. Please try again."),
  });

  const previewRole = useMutation({
    mutationFn: (role: (typeof PREVIEWABLE_ROLES)[number]) =>
      api.post("/api/auth/preview-role", { role }),
    onSuccess: () => {
      queryClient.clear();
      router.replace("/dashboard");
      router.refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const canPreviewRoles = user.role.name === ROLES.ADMIN.name && !user.previewingFrom;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="size-8 rounded-md">
                <AvatarFallback className="rounded-md text-xs">
                  {initials(user.name)}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.role.label}
                </span>
              </div>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-56"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={8}
          >
            <DropdownMenuLabel className="font-normal">
              <div className="grid gap-0.5 text-sm">
                <span className="font-medium">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.email}
                </span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/dashboard/account">
                <UserRound className="size-4" />
                Account
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/dashboard/settings">
                <Settings2 className="size-4" />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/products" target="_blank">
                <ExternalLink className="size-4" />
                Public catalog
              </Link>
            </DropdownMenuItem>
            {canPreviewRoles ? (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Eye className="size-4" />
                  View as role
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {PREVIEWABLE_ROLES.map((role) => (
                    <DropdownMenuItem
                      key={role}
                      disabled={previewRole.isPending}
                      onSelect={() => previewRole.mutate(role)}
                    >
                      {ROLES[role].label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              disabled={logout.isPending}
              onSelect={(event) => {
                event.preventDefault();
                logout.mutate();
              }}
            >
              <LogOut className="size-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
