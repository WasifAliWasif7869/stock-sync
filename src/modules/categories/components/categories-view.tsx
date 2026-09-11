"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FolderTree, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { useSession } from "@/components/layout/session-context";
import { useCategoryTree, type CategoryNode } from "@/modules/categories/api";
import { CategoryFormDialog } from "@/modules/categories/components/category-form-dialog";
import { CategoryTree } from "@/modules/categories/components/category-tree";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

function filterTree(nodes: CategoryNode[], term: string): CategoryNode[] {
  if (!term) return nodes;
  const needle = term.toLowerCase();

  const walk = (node: CategoryNode): CategoryNode | null => {
    const children = node.children
      .map(walk)
      .filter((child): child is CategoryNode => child !== null);
    const matches =
      node.name.toLowerCase().includes(needle) || node.slug.includes(needle);
    if (!matches && children.length === 0) return null;
    return { ...node, children };
  };

  return nodes.map(walk).filter((node): node is CategoryNode => node !== null);
}

export function CategoriesView() {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const canManage = can("category.manage");

  const [term, setTerm] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [dialog, setDialog] = useState<
    | { mode: "create"; parentId: string | null }
    | { mode: "edit"; node: CategoryNode }
    | null
  >(null);
  const [pendingDelete, setPendingDelete] = useState<CategoryNode | null>(null);

  const query = useCategoryTree({ includeArchived });
  const tree = useMemo(
    () => filterTree(query.data?.tree ?? [], term),
    [query.data, term],
  );

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["categories"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  const remove = useMutation({
    mutationFn: (id: string) =>
      api.delete<{ deleted: boolean; archived: boolean }>(`/api/categories/${id}`),
    onSuccess: (result) => {
      toast.success(result.archived ? "Category archived" : "Category deleted");
      setPendingDelete(null);
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const move = useMutation({
    mutationFn: ({ id, parentId }: { id: string; parentId: string | null }) =>
      api.post(`/api/categories/${id}/move`, { parentId }),
    onSuccess: () => {
      toast.success("Category moved");
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const reorder = useMutation({
    mutationFn: (items: { id: string; sortOrder: number }[]) =>
      api.post("/api/categories/reorder", { items }),
    onSuccess: invalidate,
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Categories"
        description="Organise products into an unlimited hierarchy. Sub-categories inherit nothing — each product belongs to exactly one node."
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => setDialog({ mode: "create", parentId: null })}
            >
              <Plus className="size-4" />
              New category
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search categories…"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            className="pl-8"
          />
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="include-archived"
            checked={includeArchived}
            onCheckedChange={setIncludeArchived}
          />
          <Label htmlFor="include-archived" className="text-sm font-normal">
            Show archived
          </Label>
        </div>
      </div>

      {query.error ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Card>
          <CardContent className="px-2 py-1">
            {query.isLoading ? (
              <div className="space-y-2 p-3">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <Skeleton key={index} className="h-9 w-full" />
                ))}
              </div>
            ) : tree.length === 0 ? (
              <EmptyState
                icon={FolderTree}
                title={term ? "No categories matched" : "No categories yet"}
                description={
                  term
                    ? "Try a different search term."
                    : "Create your first category to start organising products."
                }
                action={
                  canManage && !term ? (
                    <Button
                      size="sm"
                      onClick={() => setDialog({ mode: "create", parentId: null })}
                    >
                      <Plus className="size-4" />
                      New category
                    </Button>
                  ) : null
                }
              />
            ) : (
              <CategoryTree
                key={term ? "search" : "browse"}
                nodes={tree}
                canManage={canManage}
                defaultExpanded={Boolean(term)}
                onAddChild={(parentId) => setDialog({ mode: "create", parentId })}
                onEdit={(node) => setDialog({ mode: "edit", node })}
                onDelete={setPendingDelete}
                onMove={(id, parentId) => move.mutate({ id, parentId })}
                onReorder={(items) => reorder.mutate(items)}
              />
            )}
          </CardContent>
        </Card>
      )}

      {dialog ? (
        <CategoryFormDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          mode={dialog.mode}
          parentId={dialog.mode === "create" ? dialog.parentId : null}
          category={dialog.mode === "edit" ? dialog.node : null}
          onSaved={invalidate}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.name}"?`}
        description={
          pendingDelete && pendingDelete.productCount > 0
            ? `${pendingDelete.productCount} product(s) use this category, so it will be archived instead of deleted. Existing records keep their classification.`
            : "This category has no products and will be permanently removed."
        }
        confirmLabel={
          pendingDelete && pendingDelete.productCount > 0 ? "Archive" : "Delete"
        }
        destructive
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
      />
    </div>
  );
}
