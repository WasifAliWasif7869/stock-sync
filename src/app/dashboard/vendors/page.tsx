import { Suspense } from "react";
import { VendorsView } from "@/modules/vendors/components/vendors-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Vendors" };

export default function VendorsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <VendorsView />
    </Suspense>
  );
}
