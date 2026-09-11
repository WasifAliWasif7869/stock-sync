import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { ProductFormView } from "@/modules/products/components/product-form-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  const user = await getSessionUser();
  if (!user?.permissions.includes("product.create")) redirect("/dashboard/products");

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ProductFormView mode="create" />
    </Suspense>
  );
}
