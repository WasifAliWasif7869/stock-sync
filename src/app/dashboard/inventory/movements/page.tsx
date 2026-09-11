import { Suspense } from "react";
import { MovementsView } from "@/modules/inventory/components/movements-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Stock movements" };

export default function MovementsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <MovementsView />
    </Suspense>
  );
}
