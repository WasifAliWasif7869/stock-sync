import { Suspense } from "react";
import { InvoicesView } from "@/modules/invoices/components/invoices-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Invoices" };

export default function InvoicesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <InvoicesView />
    </Suspense>
  );
}
