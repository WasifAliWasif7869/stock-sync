"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { ProductDetail, ProductListResponse } from "@/modules/products/types";

export function useProducts(query: Record<string, string | number | undefined>) {
  return useQuery({
    queryKey: ["products", query],
    queryFn: () => api.get<ProductListResponse>("/api/products", query),
    placeholderData: (previous) => previous,
  });
}

export function useProduct(id: string | null) {
  return useQuery({
    queryKey: ["product", id],
    queryFn: () => api.get<ProductDetail>(`/api/products/${id}`),
    enabled: Boolean(id),
  });
}
