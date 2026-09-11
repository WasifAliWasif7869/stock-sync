import { formatQuantity } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import type { StockStatus } from "@/modules/products/types";

const LABELS: Record<StockStatus, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
};

const VARIANTS: Record<StockStatus, "success" | "warning" | "destructive"> = {
  in_stock: "success",
  low_stock: "warning",
  out_of_stock: "destructive",
};

export function StockBadge({
  status,
  stock,
  showQuantity = false,
}: {
  status: StockStatus;
  stock?: string;
  showQuantity?: boolean;
}) {
  return (
    <Badge variant={VARIANTS[status]} className="text-[11px]">
      {showQuantity && stock !== undefined
        ? `${formatQuantity(stock)} · ${LABELS[status]}`
        : LABELS[status]}
    </Badge>
  );
}
