"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MoreHorizontal, Pencil, Plus, Search, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import { useBrands, type BrandDto } from "@/modules/brands/api";
import { BrandFormDialog } from "@/modules/brands/components/brand-form-dialog";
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

export function BrandsView() {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const canManage = can("brand.manage");

  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<BrandDto | null | "new">(null);
  const [pendingDelete, setPendingDelete] = useState<BrandDto | null>(null);

  const query = useBrands();
  const rows = (query.data?.rows ?? []).filter((brand) =>
    brand.name.toLowerCase().includes(term.trim().toLowerCase()),
  );

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/brands/${id}`),
    onSuccess: () => {
      toast.success("Brand deleted");
      setPendingDelete(null);
      queryClient.invalidateQueries({ queryKey: ["brands"] });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Brands"
        description="Group products by manufacturer or supplier brand."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus className="size-4" />
              New brand
            </Button>
          ) : null
        }
      />

      <div className="relative w-full sm:max-w-xs">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search brands…"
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
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-9 text-xs">Brand</TableHead>
                  <TableHead className="h-9 text-xs">Description</TableHead>
                  <TableHead className="h-9 text-right text-xs">Products</TableHead>
                  <TableHead className="h-9 text-xs">Status</TableHead>
                  <TableHead className="h-9 text-xs">Created</TableHead>
                  <TableHead className="h-9 w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.isLoading ? (
                  Array.from({ length: 6 }).map((_, index) => (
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
                        icon={Tags}
                        title={term ? "No brands matched" : "No brands yet"}
                        description={
                          term
                            ? "Try a different search."
                            : "Add brands so products can be grouped and filtered by manufacturer."
                        }
                        action={
                          canManage && !term ? (
                            <Button size="sm" onClick={() => setEditing("new")}>
                              <Plus className="size-4" />
                              New brand
                            </Button>
                          ) : null
                        }
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((brand) => (
                    <TableRow key={brand.id}>
                      <TableCell className="font-medium">
                        <Link
                          href={`/dashboard/products?brandId=${brand.id}`}
                          className="hover:underline"
                        >
                          {brand.name}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-sm truncate text-muted-foreground">
                        {brand.description ?? "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {brand.productCount}
                      </TableCell>
                      <TableCell>
                        <Badge variant={brand.isActive ? "success" : "outline"}>
                          {brand.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDate(brand.createdAt)}
                      </TableCell>
                      <TableCell>
                        {canManage ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="size-7">
                                <MoreHorizontal className="size-4" />
                                <span className="sr-only">Actions for {brand.name}</span>
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => setEditing(brand)}>
                                <Pencil className="size-4" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => setPendingDelete(brand)}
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

      {editing ? (
        <BrandFormDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          brand={editing === "new" ? null : editing}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ["brands"] })}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.name}"?`}
        description="Brands with products assigned cannot be deleted — deactivate them instead."
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
      />
    </div>
  );
}
