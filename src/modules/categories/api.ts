"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { CategoryNode } from "@/modules/categories/service";

export type { CategoryNode };

export interface FlatCategory extends Omit<CategoryNode, "children"> {
  label: string;
  trail: string;
}

export function flattenCategories(
  nodes: CategoryNode[],
  trail: string[] = [],
): FlatCategory[] {
  return nodes.flatMap((node) => {
    const nextTrail = [...trail, node.name];
    const { children, ...rest } = node;
    return [
      {
        ...rest,
        label: `${"— ".repeat(node.depth)}${node.name}`,
        trail: nextTrail.join(" › "),
      },
      ...flattenCategories(children, nextTrail),
    ];
  });
}

export function useCategoryTree(options: { includeArchived?: boolean } = {}) {
  return useQuery({
    queryKey: ["categories", options.includeArchived ?? false],
    queryFn: () =>
      api.get<{ tree: CategoryNode[] }>("/api/categories", {
        includeInactive: "true",
        includeArchived: options.includeArchived ? "true" : "false",
      }),
    staleTime: 60_000,
  });
}
