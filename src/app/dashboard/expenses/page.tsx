import { Suspense } from "react";
import { ExpensesView } from "@/modules/expenses/components/expenses-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Expenses" };

export default function ExpensesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ExpensesView />
    </Suspense>
  );
}
