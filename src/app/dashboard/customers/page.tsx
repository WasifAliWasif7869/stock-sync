import { Suspense } from "react";
import { CustomersView } from "@/modules/customers/components/customers-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Customers" };

export default function CustomersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CustomersView />
    </Suspense>
  );
}
