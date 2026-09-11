import type { InvoiceStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";

const VARIANTS: Record<
  InvoiceStatus,
  "success" | "warning" | "destructive" | "info" | "outline" | "secondary"
> = {
  DRAFT: "outline",
  SENT: "info",
  PARTIAL: "warning",
  PAID: "success",
  OVERDUE: "destructive",
  CANCELLED: "secondary",
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <Badge variant={VARIANTS[status]} className="capitalize">
      {status.toLowerCase()}
    </Badge>
  );
}
