import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PurchaseFormView } from "@/modules/purchases/components/purchase-form-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "New purchase" };

export default async function NewPurchasePage() {
  const user = await getSessionUser();
  if (!user?.permissions.includes("purchase.create")) redirect("/dashboard/purchases");

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PurchaseFormView />
    </Suspense>
  );
}
