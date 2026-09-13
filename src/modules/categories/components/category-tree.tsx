"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  CornerUpLeft,
  FolderOpen,
  FolderTree,
  MoreHorizontal,
  MoveVertical,
  Package,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import type { CategoryNode } from "@/modules/categories/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface CategoryTreeProps {
  nodes: CategoryNode[];
  canManage: boolean;
  defaultExpanded?: boolean;
  onAddChild: (parentId: string) => void;
  onEdit: (node: CategoryNode) => void;
  onDelete: (node: CategoryNode) => void;
  onMove: (id: string, parentId: string | null) => void;
  onReorder: (items: { id: string; sortOrder: number }[]) => void;
}

const collectIds = (nodes: CategoryNode[], into = new Set<string>()): Set<string> => {
  for (const node of nodes) {
    into.add(node.id);
    collectIds(node.children, into);
  }
  return into;
};

export function CategoryTree(props: CategoryTreeProps) {
  // Seeded once; the parent remounts this tree (via `key`) when a search starts
  // or ends, which is when the default expansion should change. Top-level nodes
  // open by default so the hierarchy is visible without a click.
  const [expanded, setExpanded] = useState<Set<string>>(() =>
    props.defaultExpanded
      ? collectIds(props.nodes)
      : new Set(props.nodes.map((node) => node.id)),
  );

  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div role="tree" className="py-1">
      <TreeLevel {...props} nodes={props.nodes} expanded={expanded} toggle={toggle} />
    </div>
  );
}

function TreeLevel({
  nodes,
  expanded,
  toggle,
  canManage,
  onAddChild,
  onEdit,
  onDelete,
  onMove,
  onReorder,
}: CategoryTreeProps & { expanded: Set<string>; toggle: (id: string) => void }) {
  // Narrow screens indent less, so a deep branch still leaves room for the name.
  const isMobile = useIsMobile();
  const indent = isMobile ? 12 : 20;

  const shift = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= nodes.length) return;
    const reordered = [...nodes];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    onReorder(reordered.map((node, position) => ({ id: node.id, sortOrder: position })));
  };

  return (
    <>
      {nodes.map((node, index) => {
        const isOpen = expanded.has(node.id);
        const hasChildren = node.children.length > 0;

        return (
          <div
            key={node.id}
            role="treeitem"
            aria-expanded={hasChildren ? isOpen : undefined}
          >
            <div
              className={cn(
                "group flex items-center gap-1 rounded-md px-1 py-1 transition-colors hover:bg-muted/60",
                node.isArchived && "opacity-60",
              )}
              style={{ paddingLeft: `${node.depth * indent + 4}px` }}
            >
              <Button
                variant="ghost"
                size="icon"
                className={cn("size-8 shrink-0 md:size-6", !hasChildren && "invisible")}
                onClick={() => toggle(node.id)}
                aria-label={isOpen ? "Collapse" : "Expand"}
              >
                {isOpen ? (
                  <ChevronDown className="size-4" />
                ) : (
                  <ChevronRight className="size-4" />
                )}
              </Button>

              {hasChildren ? (
                <FolderOpen className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <FolderTree className="size-4 shrink-0 text-muted-foreground" />
              )}

              <Link
                href={`/dashboard/products?categoryId=${node.id}`}
                className="min-w-0 flex-1 truncate text-sm hover:underline"
              >
                {node.name}
              </Link>

              <div className="flex shrink-0 items-center gap-1.5">
                {!node.isActive ? (
                  <Badge variant="outline" className="text-[10px]">
                    inactive
                  </Badge>
                ) : null}
                {node.isArchived ? (
                  <Badge variant="secondary" className="text-[10px]">
                    archived
                  </Badge>
                ) : null}
                <span
                  className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground"
                  title={`${node.productCount} direct · ${node.totalProductCount} including sub-categories`}
                >
                  <Package className="size-3" />
                  {node.totalProductCount}
                </span>

                {canManage ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                          "size-8 shrink-0 transition-opacity md:size-6",
                          // Touch has no hover, so the menu would never appear.
                          // It is always visible below md and hover-revealed above.
                          "md:opacity-0 md:group-hover:opacity-100",
                          "focus-visible:opacity-100 data-[state=open]:opacity-100",
                        )}
                      >
                        <MoreHorizontal className="size-4" />
                        <span className="sr-only">Actions for {node.name}</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem onSelect={() => onAddChild(node.id)}>
                        <Plus className="size-4" />
                        Add sub-category
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onEdit(node)}>
                        <Pencil className="size-4" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        disabled={index === 0}
                        onSelect={() => shift(index, -1)}
                      >
                        <MoveVertical className="size-4" />
                        Move up
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={index === nodes.length - 1}
                        onSelect={() => shift(index, 1)}
                      >
                        <MoveVertical className="size-4" />
                        Move down
                      </DropdownMenuItem>
                      {node.parentId ? (
                        <DropdownMenuItem onSelect={() => onMove(node.id, null)}>
                          <CornerUpLeft className="size-4" />
                          Move to top level
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => onDelete(node)}
                      >
                        <Trash2 className="size-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>
            </div>

            {hasChildren && isOpen ? (
              <TreeLevel
                nodes={node.children}
                expanded={expanded}
                toggle={toggle}
                canManage={canManage}
                onAddChild={onAddChild}
                onEdit={onEdit}
                onDelete={onDelete}
                onMove={onMove}
                onReorder={onReorder}
              />
            ) : null}
          </div>
        );
      })}
    </>
  );
}
