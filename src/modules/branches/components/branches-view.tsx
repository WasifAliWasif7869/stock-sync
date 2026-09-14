"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import { useBranches, type BranchDto } from "@/modules/branches/api";
import { BranchFormDialog } from "@/modules/branches/components/branch-form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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

export function BranchesView() {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const canManage = can("branch.manage");

  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<BranchDto | null | "new">(null);
  const [pendingDelete, setPendingDelete] = useState<BranchDto | null>(null);

  const query = useBranches();
  const needle = term.trim().toLowerCase();
  const rows = (query.data?.rows ?? []).filter(
    (branch) =>
      branch.name.toLowerCase().includes(needle) ||
      branch.code.toLowerCase().includes(needle),
  );

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["branches"] });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/branches/${id}`),
    onSuccess: () => {
      toast.success("Branch deleted");
      setPendingDelete(null);
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const makeDefault = useMutation({
    mutationFn: (id: string) => api.post(`/api/branches/${id}/default`, {}),
    onSuccess: () => {
      toast.success("Head branch updated");
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Branches"
        description="The locations your business trades from. Stock, sales and reports can be tracked per branch."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus className="size-4" />
              New branch
            </Button>
          ) : null
        }
      />

      <div className="relative w-full sm:max-w-xs">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search branches…"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          className="pl-8"
        />
      </div>

      {query.error ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Card className="overflow-hidden py-0">
          <CardContent className="px-0">
            <Table containerClassName="overflow-x-auto">
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-9 text-xs">Branch</TableHead>
                  <TableHead className="h-9 text-xs">Code</TableHead>
                  <TableHead className="h-9 text-xs">Contact</TableHead>
                  <TableHead className="h-9 text-xs">Status</TableHead>
                  <TableHead className="h-9 text-xs">Created</TableHead>
                  <TableHead className="h-9 w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.isLoading ? (
                  Array.from({ length: 3 }).map((_, index) => (
                    <TableRow key={index}>
                      {Array.from({ length: 6 }).map((__, cell) => (
                        <TableCell key={cell}>
                          <Skeleton className="h-4 w-full max-w-28" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : rows.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="p-0">
                      <EmptyState
                        icon={Building2}
                        title={term ? "No branches matched" : "No branches yet"}
                        description={
                          term
                            ? "Try a different search."
                            : "Add the shops or warehouses you trade from."
                        }
                        action={
                          canManage && !term ? (
                            <Button size="sm" onClick={() => setEditing("new")}>
                              <Plus className="size-4" />
                              New branch
                            </Button>
                          ) : null
                        }
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((branch) => (
                    <TableRow key={branch.id}>
                      <TableCell className="font-medium">
                        <div className="flex min-w-0 flex-col">
                          <span className="flex items-center gap-2">
                            <span className="truncate">{branch.name}</span>
                            {branch.isDefault ? (
                              <Badge variant="secondary" className="gap-1">
                                <Star className="size-3 fill-current" />
                                Head
                              </Badge>
                            ) : null}
                          </span>
                          {branch.address ? (
                            <span className="truncate text-xs text-muted-foreground">
                              {branch.address}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{branch.code}</TableCell>
                      <TableCell className="text-muted-foreground">
                        <div className="flex min-w-0 flex-col text-xs">
                          {branch.phone ? <span>{branch.phone}</span> : null}
                          {branch.email ? (
                            <span className="truncate">{branch.email}</span>
                          ) : null}
                          {!branch.phone && !branch.email ? <span>—</span> : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={branch.isActive ? "success" : "outline"}>
                          {branch.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDate(branch.createdAt)}
                      </TableCell>
                      <TableCell>
                        {canManage ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="size-7">
                                <MoreHorizontal className="size-4" />
                                <span className="sr-only">Actions for {branch.name}</span>
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => setEditing(branch)}>
                                <Pencil className="size-4" />
                                Edit
                              </DropdownMenuItem>
                              {!branch.isDefault ? (
                                <DropdownMenuItem
                                  disabled={makeDefault.isPending}
                                  onSelect={() => makeDefault.mutate(branch.id)}
                                >
                                  <Star className="size-4" />
                                  Make head branch
                                </DropdownMenuItem>
                              ) : null}
                              {!branch.isDefault ? (
                                <DropdownMenuItem
                                  variant="destructive"
                                  onSelect={() => setPendingDelete(branch)}
                                >
                                  <Trash2 className="size-4" />
                                  Delete
                                </DropdownMenuItem>
                              ) : null}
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

      {editing ? (
        <BranchFormDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          branch={editing === "new" ? null : editing}
          onSaved={refresh}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.name}"?`}
        description="This removes the branch. The head branch cannot be deleted."
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
      />
    </div>
  );
}
