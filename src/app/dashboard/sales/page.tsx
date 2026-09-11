import { Suspense } from "react";
import { SalesView } from "@/modules/sales/components/sales-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Sales" };

export default function SalesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <SalesView />
    </Suspense>
  );
}
