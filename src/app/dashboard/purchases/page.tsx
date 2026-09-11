import { Suspense } from "react";
import { PurchasesView } from "@/modules/purchases/components/purchases-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Purchases" };

export default function PurchasesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PurchasesView />
    </Suspense>
  );
}
