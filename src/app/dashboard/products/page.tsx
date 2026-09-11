import { Suspense } from "react";
import { ProductsView } from "@/modules/products/components/products-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Products" };

export default function ProductsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ProductsView />
    </Suspense>
  );
}
