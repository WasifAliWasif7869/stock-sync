"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { BranchDto } from "@/modules/branches/service";

export type { BranchDto };

export function useBranches() {
  return useQuery({
    queryKey: ["branches"],
    queryFn: () => api.get<{ rows: BranchDto[] }>("/api/branches"),
    staleTime: 60_000,
  });
}
