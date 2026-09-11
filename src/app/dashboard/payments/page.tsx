import { Suspense } from "react";
import { PaymentsView } from "@/modules/payments/components/payments-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Payments" };

export default function PaymentsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PaymentsView />
    </Suspense>
  );
}
