import { Suspense } from "react";
import type { Metadata } from "next";
import { sessionCan } from "@/lib/auth/session";
import { getSiteBranding, sharePreview } from "@/lib/metadata";
import { getSettings } from "@/modules/settings/service";
import {
  getPublicPriceBounds,
  listPublicBrands,
  listPublicCategories,
} from "@/modules/public/service";
import { PublicCatalog } from "@/modules/public/components/public-catalog";
import { Skeleton } from "@/components/ui/skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  const description = `Browse and search the full ${branding.siteName} product catalog.`;

  return {
    title: "Products",
    description,
    ...sharePreview(branding, { title: "Products", description, url: "/products" }),
  };
}

export default async function PublicProductsPage() {
  const showPrices = await sessionCan("catalog.price");
  const [settings, categories, brands, bounds] = await Promise.all([
    getSettings(),
    listPublicCategories(),
    listPublicBrands(),
    showPrices ? getPublicPriceBounds() : Promise.resolve(null),
  ]);

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PublicCatalog
        categories={categories}
        brands={brands}
        bounds={bounds}
        currencySymbol={settings.currencySymbol}
        showPrices={showPrices}
      />
    </Suspense>
  );
}
