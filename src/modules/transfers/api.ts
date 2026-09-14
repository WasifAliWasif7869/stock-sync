"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface TransferItemDto {
  id: string;
  quantity: string;
  product: { id: string; name: string; sku: string; unit: string };
}

export interface TransferDto {
  id: string;
  number: string;
  date: string;
  notes: string | null;
  fromBranch: { id: string; name: string; code: string };
  toBranch: { id: string; name: string; code: string };
  createdBy: { id: string; name: string } | null;
  items: TransferItemDto[];
}

export interface TransferListResponse {
  rows: TransferDto[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export function useTransfers(query: Record<string, string | number | undefined>) {
  return useQuery({
    queryKey: ["transfers", query],
    queryFn: () => api.get<TransferListResponse>("/api/transfers", query),
    placeholderData: (previous) => previous,
  });
}
