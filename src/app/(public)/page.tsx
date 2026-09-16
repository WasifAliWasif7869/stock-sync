import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  FolderTree,
  Layers,
  LockKeyhole,
  Package,
  PackageSearch,
  Phone,
  Tag,
} from "lucide-react";
import { sessionCan } from "@/lib/auth/session";
import { formatNumber } from "@/lib/format";
import { getSiteBranding, sharePreview } from "@/lib/metadata";
import { getSettings } from "@/modules/settings/service";
import {
  listPublicBrands,
  listPublicCategories,
  listPublicProducts,
} from "@/modules/public/service";
import { PublicProductCard } from "@/modules/public/components/product-card";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  const [settings, categories, brands, latest] = await Promise.all([
    getSettings(),
    listPublicCategories(),
    listPublicBrands(),
    listPublicProducts({ pageSize: 12, sort: "newest" }, showPrices),
  ]);

  return (
    <div className="space-y-12">
      <section className="overflow-hidden rounded-xl border bg-linear-to-br from-primary/10 via-background to-background">
        <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.5fr_1fr] lg:items-center">
          <div className="space-y-4">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              {settings.businessName}
            </h1>
            <p className="max-w-xl text-muted-foreground">
              Genuine stock and live availability, straight from our shelves. Browse the
              catalog by category or search for exactly what you need.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="lg" asChild>
                <Link href="/products">
                  Browse all products
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/products?availability=in_stock">In stock now</Link>
              </Button>
              {settings.phone ? (
                <Button size="lg" variant="ghost" asChild>
                  <a href={`tel:${settings.phone.replace(/\s/g, "")}`}>
                    <Phone className="size-4" />
                    {settings.phone}
                  </a>
                </Button>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">
            <StatCard
              label="Products"
              value={formatNumber(latest.total)}
              icon={Package}
            />
            <StatCard
              label="Categories"
              value={formatNumber(categories.length)}
              icon={FolderTree}
            />
            <StatCard label="Brands" value={formatNumber(brands.length)} icon={Tag} />
          </div>
        </div>
      </section>

      {showPrices ? null : (
        <Alert>
          <LockKeyhole />
          <AlertTitle>Prices are reserved for shop keepers</AlertTitle>
          <AlertDescription>
            <Link href="/login">Sign in</Link> with your shop keeper account to see prices
            across the catalog.
          </AlertDescription>
        </Alert>
      )}

      {categories.length > 0 ? (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight">Shop by category</h2>
            <p className="text-sm text-muted-foreground">
              Every product sits in exactly one category — pick a branch to narrow the
              catalog.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {categories.map((category) => (
              <Card
                key={category.id}
                className="group h-full py-0 transition-colors hover:border-primary/40"
              >
                <CardContent className="flex h-full flex-col gap-3 p-4">
                  <Link
                    href={`/products?category=${category.slug}`}
                    className="flex items-start justify-between gap-2"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Layers className="size-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {category.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {formatNumber(category.productCount)} product
                          {category.productCount === 1 ? "" : "s"}
                        </span>
                      </span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </Link>

                  {category.children.length > 0 ? (
                    <div className="mt-auto hidden flex-wrap gap-1 sm:flex">
                      {category.children.slice(0, 3).map((child) => (
                        <Link
                          key={child.id}
                          href={`/products?category=${child.slug}`}
                          className="max-w-full truncate rounded-full border px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                        >
                          {child.name}
                        </Link>
                      ))}
                      {category.children.length > 3 ? (
                        <span className="px-1 py-0.5 text-xs text-muted-foreground">
                          +{category.children.length - 3} more
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {brands.length > 0 ? (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight">Shop by brand</h2>
            <p className="text-sm text-muted-foreground">
              Jump straight to the makes we stock.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {brands.slice(0, 18).map((brand) => (
              <Button
                key={brand.id}
                variant="outline"
                size="sm"
                className="rounded-full"
                asChild
              >
                <Link href={`/products?brand=${brand.slug}`}>
                  {brand.name}
                  <span className="text-xs text-muted-foreground">
                    {brand.productCount}
                  </span>
                </Link>
              </Button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">Latest products</h2>
          <p className="text-sm text-muted-foreground">
            The newest additions to the catalog.
          </p>
        </div>

        {latest.rows.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="The catalog is empty"
            description="No products have been published yet. Please check back soon."
            className="rounded-lg border"
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {latest.rows.map((product) => (
                <PublicProductCard
                  key={product.id}
                  product={product}
                  currencySymbol={settings.currencySymbol}
                />
              ))}
            </div>

            <div className="flex items-center gap-4 pt-4">
              <span className="h-px flex-1 bg-border" />
              <Button
                size="lg"
                variant="outline"
                className="group rounded-full px-6 shadow-xs"
                asChild
              >
                <Link href="/products">
                  View all {formatNumber(latest.total)} products
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>
              <span className="h-px flex-1 bg-border" />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
