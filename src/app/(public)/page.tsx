import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, PackageSearch } from "lucide-react";
import { sessionCan } from "@/lib/auth/session";
import { getSiteBranding, sharePreview } from "@/lib/metadata";
import { getSettings } from "@/modules/settings/service";
import { listPublicCategories, listPublicProducts } from "@/modules/public/service";
import { PublicProductCard } from "@/modules/public/components/product-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  const description = `Browse the ${branding.siteName} catalog — genuine stock and live availability.`;

  return {
    title: { absolute: branding.siteName },
    description,
    ...sharePreview(branding, { title: branding.siteName, description, url: "/" }),
  };
}

export default async function PublicHomePage() {
  const showPrices = await sessionCan("catalog.price");
  const [settings, categories, latest] = await Promise.all([
    getSettings(),
    listPublicCategories(),
    listPublicProducts({ pageSize: 12, sort: "newest" }, showPrices),
  ]);

  return (
    <div className="space-y-10">
      <section className="rounded-lg border bg-gradient-to-br from-primary/10 via-background to-background p-8 sm:p-12">
        <div className="max-w-2xl space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {settings.businessName}
          </h1>
          <p className="text-muted-foreground">
            {showPrices
              ? "Genuine stock, current prices and live availability. Browse the catalog or search for what you need."
              : "Genuine stock and live availability. Sign in with your shop keeper account to see prices."}
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button asChild>
              <Link href="/products">
                Browse all products
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            {settings.phone ? (
              <Button variant="outline" asChild>
                <a href={`tel:${settings.phone.replace(/\s/g, "")}`}>{settings.phone}</a>
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      {categories.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">Shop by category</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <Card
                key={category.id}
                className="py-0 transition-colors hover:border-primary/40"
              >
                <Link href={`/products?category=${category.slug}`}>
                  <CardContent className="space-y-1 p-4">
                    <p className="font-medium">{category.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {category.productCount} product
                      {category.productCount === 1 ? "" : "s"}
                    </p>
                    {category.children.length > 0 ? (
                      <p className="line-clamp-2 pt-1 text-xs text-muted-foreground">
                        {category.children.map((child) => child.name).join(" · ")}
                      </p>
                    ) : null}
                  </CardContent>
                </Link>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Latest products</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/products">
              View all
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>

        {latest.rows.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="The catalog is empty"
            description="No products have been published yet. Please check back soon."
            className="rounded-lg border"
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {latest.rows.map((product) => (
              <PublicProductCard
                key={product.id}
                product={product}
                currencySymbol={settings.currencySymbol}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
