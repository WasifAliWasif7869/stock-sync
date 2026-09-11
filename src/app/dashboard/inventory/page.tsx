import { Suspense } from "react";
import { InventoryView } from "@/modules/inventory/components/inventory-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Inventory" };

export default function InventoryPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <InventoryView />
    </Suspense>
  );
}
