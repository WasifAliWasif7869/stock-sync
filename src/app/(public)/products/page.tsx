import { Suspense } from "react";
import { getSettings } from "@/modules/settings/service";
import {
  getPublicPriceBounds,
  listPublicBrands,
  listPublicCategories,
} from "@/modules/public/service";
import { PublicCatalog } from "@/modules/public/components/public-catalog";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Products",
  description: "Browse and search the full product catalog.",
};

export default async function PublicProductsPage() {
  const [settings, categories, brands, bounds] = await Promise.all([
    getSettings(),
    listPublicCategories(),
    listPublicBrands(),
    getPublicPriceBounds(),
  ]);

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PublicCatalog
        categories={categories}
        brands={brands}
        bounds={bounds}
        currencySymbol={settings.currencySymbol}
      />
    </Suspense>
  );
}
