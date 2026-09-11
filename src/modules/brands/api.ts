"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { BrandDto } from "@/modules/brands/service";

export type { BrandDto };

export function useBrands() {
  return useQuery({
    queryKey: ["brands"],
    queryFn: () => api.get<{ rows: BrandDto[] }>("/api/brands"),
    staleTime: 60_000,
  });
}
