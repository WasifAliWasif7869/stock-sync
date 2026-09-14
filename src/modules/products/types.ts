import type { ProductUnit } from "@prisma/client";

export interface ProductImageDto {
  id: string;
  key: string;
  url: string;
  alt: string | null;
  sortOrder: number;
  isPrimary: boolean;
  width: number | null;
  height: number | null;
}

export interface ProductListItem {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  slug: string;
  unit: ProductUnit;
  sellingPrice: string;
  purchaseCost: string | null;
  stock: string;
  /** Quantity at the branch being viewed, or null when viewing every branch. */
  branchStock: string | null;
  minStock: string;
  maxStock: string | null;
  isActive: boolean;
  isPublic: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  primaryImageUrl: string | null;
  category: { id: string; name: string } | null;
  brand: { id: string; name: string } | null;
  stockStatus: StockStatus;
  stockValue: string | null;
  potentialProfit: string | null;
}

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export interface ProductDetail extends ProductListItem {
  description: string | null;
  images: ProductImageDto[];
  categoryPath: { id: string; name: string; slug: string }[];
  createdBy: { id: string; name: string } | null;
}

export interface ProductSearchResult {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  unit: ProductUnit;
  stock: string;
  /** Quantity at the requested branch, when one was given. */
  branchStock: string | null;
  sellingPrice: string;
  purchaseCost: string | null;
  primaryImageUrl: string | null;
  category: string | null;
  brand: string | null;
}

export interface ProductListResponse {
  rows: ProductListItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  canSeeCost: boolean;
}

export interface PublicProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  /** Null when the viewer is not allowed to see catalog prices. */
  sellingPrice: string | null;
  unit: ProductUnit;
  inStock: boolean;
  images: { key: string; url: string; alt: string | null }[];
  category: { id: string; name: string; slug: string } | null;
  brand: { id: string; name: string } | null;
}
