"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MoreHorizontal, Pencil, Plus, ShieldCheck, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { formatRelative, initials } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import {
  UserFormDialog,
  type UserRecord,
} from "@/modules/users/components/user-form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface RoleRow {
  id: string;
  name: string;
  label: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  permissions: { key: string; label: string; group: string }[];
}

export function UsersView() {
  const queryClient = useQueryClient();
  const { can, user: currentUser } = useSession();
  // Managers hold `user.shopkeeper` only; the API scopes both lists to shop
  // keepers for them, so the same screen serves both audiences.
  const canManageAll = can("user.manage");
  const canManage = canManageAll || can("user.shopkeeper");

  const [editing, setEditing] = useState<UserRecord | "new" | null>(null);
  const [pendingDelete, setPendingDelete] = useState<UserRecord | null>(null);

  const users = useQuery({
    queryKey: ["users"],
    queryFn: () => api.get<{ rows: UserRecord[] }>("/api/users"),
  });

  const roles = useQuery({
    queryKey: ["roles"],
    queryFn: () => api.get<{ rows: RoleRow[] }>("/api/roles"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/users/${id}`),
    onSuccess: () => {
      toast.success("User deleted");
      setPendingDelete(null);
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const toggleActive = useMutation({
    mutationFn: (user: UserRecord) =>
      api.patch(`/api/users/${user.id}`, { isActive: !user.isActive }),
    onSuccess: () => {
      toast.success("User updated");
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={canManageAll ? "Users & roles" : "Shop keepers"}
        description={
          canManageAll
            ? "Who can sign in, and exactly what each role is allowed to do."
            : "Trade accounts that can sign in to see catalog prices."
        }
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus className="size-4" />
              {canManageAll ? "New user" : "New shop keeper"}
            </Button>
          ) : null
        }
      />

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="roles">Roles & permissions</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4">
          {users.error ? (
            <ErrorState error={users.error} onRetry={() => users.refetch()} />
          ) : (
            <Card className="overflow-hidden py-0">
              <CardContent className="px-0">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="h-9 text-xs">User</TableHead>
                      <TableHead className="h-9 text-xs">Role</TableHead>
                      <TableHead className="h-9 text-xs">Status</TableHead>
                      <TableHead className="h-9 text-xs">Last sign in</TableHead>
                      <TableHead className="h-9 text-right text-xs">Sessions</TableHead>
                      <TableHead className="h-9 w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.isLoading ? (
                      Array.from({ length: 4 }).map((_, index) => (
                        <TableRow key={index}>
                          {Array.from({ length: 6 }).map((__, cell) => (
                            <TableCell key={cell}>
                              <Skeleton className="h-4 w-full max-w-28" />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : users.data?.rows.length === 0 ? (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={6} className="p-0">
                          <EmptyState icon={Users} title="No users" />
                        </TableCell>
                      </TableRow>
                    ) : (
                      users.data?.rows.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <Avatar className="size-8 rounded-md">
                                <AvatarFallback className="rounded-md text-xs">
                                  {initials(user.name)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex min-w-0 flex-col">
                                <span className="truncate font-medium">
                                  {user.name}
                                  {user.id === currentUser.id ? (
                                    <span className="ml-1.5 text-xs text-muted-foreground">
                                      (you)
                                    </span>
                                  ) : null}
                                </span>
                                <span className="truncate text-xs text-muted-foreground">
                                  {user.email}
                                </span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{user.role.label}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={user.isActive ? "success" : "secondary"}>
                              {user.isActive ? "Active" : "Disabled"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {user.lastLoginAt
                              ? formatRelative(user.lastLoginAt)
                              : "Never"}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {user.activeSessions}
                          </TableCell>
                          <TableCell>
                            {canManage ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="size-7">
                                    <MoreHorizontal className="size-4" />
                                    <span className="sr-only">
                                      Actions for {user.name}
                                    </span>
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onSelect={() => setEditing(user)}>
                                    <Pencil className="size-4" />
                                    Edit
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    disabled={user.id === currentUser.id}
                                    onSelect={() => toggleActive.mutate(user)}
                                  >
                                    <ShieldCheck className="size-4" />
                                    {user.isActive ? "Disable" : "Enable"}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    variant="destructive"
                                    disabled={user.id === currentUser.id}
                                    onSelect={() => setPendingDelete(user)}
                                  >
                                    <Trash2 className="size-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="roles" className="mt-4 space-y-4">
          {roles.isLoading ? (
            <Skeleton className="h-64" />
          ) : (
            roles.data?.rows.map((role) => (
              <Card key={role.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">{role.label}</CardTitle>
                    <Badge variant="outline">{role.userCount} users</Badge>
                    {role.isSystem ? (
                      <Badge variant="secondary">System role</Badge>
                    ) : null}
                  </div>
                  <CardDescription>{role.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {Object.entries(
                      role.permissions.reduce<Record<string, string[]>>(
                        (groups, entry) => {
                          groups[entry.group] = [
                            ...(groups[entry.group] ?? []),
                            entry.label,
                          ];
                          return groups;
                        },
                        {},
                      ),
                    ).map(([group, labels]) => (
                      <div key={group} className="space-y-1">
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {group}
                        </p>
                        <ul className="space-y-0.5 text-sm">
                          {labels.map((label) => (
                            <li key={label} className="text-muted-foreground">
                              {label}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                  {role.permissions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No permissions granted.
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            ))
          )}
          <p className="text-xs text-muted-foreground">
            Role permissions are enforced on the server for every request — hiding a menu
            item is never the only protection.
          </p>
        </TabsContent>
      </Tabs>

      <UserFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        user={editing && editing !== "new" ? editing : null}
        roles={roles.data?.rows ?? []}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ["users"] })}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete ${pendingDelete?.name}?`}
        description="Users with transaction history cannot be deleted — disable the account instead."
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
      />
    </div>
  );
}
