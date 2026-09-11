import type { StockMovementType } from "@prisma/client";
import { Badge } from "@/components/ui/badge";

const LABELS: Record<StockMovementType, string> = {
  PURCHASE: "Purchase",
  SALE: "Sale",
  PURCHASE_RETURN: "Purchase return",
  SALES_RETURN: "Sales return",
  ADJUSTMENT: "Adjustment",
  DAMAGED: "Damaged",
  MANUAL_IN: "Manual in",
  MANUAL_OUT: "Manual out",
  OPENING: "Opening",
};

const VARIANTS: Record<
  StockMovementType,
  "success" | "warning" | "destructive" | "info" | "outline" | "secondary"
> = {
  PURCHASE: "success",
  SALE: "info",
  PURCHASE_RETURN: "warning",
  SALES_RETURN: "success",
  ADJUSTMENT: "outline",
  DAMAGED: "destructive",
  MANUAL_IN: "success",
  MANUAL_OUT: "warning",
  OPENING: "secondary",
};

export const MOVEMENT_TYPE_LABELS = LABELS;

export function MovementTypeBadge({ type }: { type: StockMovementType }) {
  return (
    <Badge variant={VARIANTS[type]} className="text-[11px]">
      {LABELS[type]}
    </Badge>
  );
}
