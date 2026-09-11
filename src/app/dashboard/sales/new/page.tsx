import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { SaleFormView } from "@/modules/sales/components/sale-form-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "New sale" };

export default async function NewSalePage() {
  const user = await getSessionUser();
  if (!user?.permissions.includes("sale.create")) redirect("/dashboard/sales");

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <SaleFormView />
    </Suspense>
  );
}
