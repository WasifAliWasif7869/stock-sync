import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { sessionCan } from "@/lib/auth/session";
import { getSiteBranding, sharePreview } from "@/lib/metadata";
import { getSettings } from "@/modules/settings/service";
import { getCategoryPath } from "@/modules/categories/service";
import { getPublicProduct, getRelatedProducts } from "@/modules/public/service";
import { ProductGallery } from "@/modules/public/components/product-gallery";
import { PublicProductCard } from "@/modules/public/components/product-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [product, branding] = await Promise.all([
    getPublicProduct(slug),
    getSiteBranding(),
  ]);
  if (!product) return { title: "Product not found" };

  const description =
    product.description?.slice(0, 160) ?? `${product.name} — in our catalog.`;

  return {
    title: product.name,
    description,
    ...sharePreview(branding, {
      title: product.name,
      description,
      url: `/products/${product.slug}`,
      images: product.images.slice(0, 1),
    }),
  };
}

export default async function PublicProductPage({
  params,
}: PageProps<"/products/[slug]">) {
  const { slug } = await params;

  const showPrices = await sessionCan("catalog.price");
  const [product, settings] = await Promise.all([
    getPublicProduct(slug, showPrices),
    getSettings(),
  ]);
  if (!product) notFound();

  const [trail, related] = await Promise.all([
    product.category ? getCategoryPath(product.category.id) : Promise.resolve([]),
    getRelatedProducts(product, showPrices),
  ]);

  return (
    <div className="space-y-10">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm">
        <Link href="/products" className="text-muted-foreground hover:text-foreground">
          Products
        </Link>
        {trail.map((entry) => (
          <span key={entry.id} className="flex items-center gap-1">
            <ChevronRight className="size-3.5 text-muted-foreground" />
            <Link
              href={`/products?category=${entry.slug}`}
              className="text-muted-foreground hover:text-foreground"
            >
              {entry.name}
            </Link>
          </span>
        ))}
        <ChevronRight className="size-3.5 text-muted-foreground" />
        <span className="truncate font-medium">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <ProductGallery images={product.images} name={product.name} />

        <div className="space-y-5">
          <div className="space-y-2">
            {product.brand ? (
              <p className="text-sm text-muted-foreground">{product.brand.name}</p>
            ) : null}
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={product.inStock ? "success" : "secondary"}>
                {product.inStock ? "In stock" : "Out of stock"}
              </Badge>
              {product.category ? (
                <Badge variant="outline">{product.category.name}</Badge>
              ) : null}
            </div>
          </div>

          {product.sellingPrice === null ? (
            <p className="text-sm text-muted-foreground">
              Prices are shown to signed-in shop keepers.{" "}
              <Link
                href={`/login?next=/products/${product.slug}`}
                className="font-medium text-foreground underline underline-offset-4"
              >
                Sign in
              </Link>{" "}
              to see the price per {product.unit.toLowerCase()}.
            </p>
          ) : (
            <p className="text-3xl font-semibold tabular-nums">
              {formatMoney(product.sellingPrice, settings.currencySymbol)}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                per {product.unit.toLowerCase()}
              </span>
            </p>
          )}

          <Separator />

          {product.description ? (
            <div className="space-y-2">
              <h2 className="text-sm font-medium">Description</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {product.description}
              </p>
            </div>
          ) : null}

          <div className="rounded-lg border bg-muted/30 p-4">
            <h2 className="text-sm font-medium">Interested in this product?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Contact {settings.businessName} to check availability and place an order.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {settings.phone ? (
                <Button size="sm" asChild>
                  <a href={`tel:${settings.phone.replace(/\s/g, "")}`}>
                    Call {settings.phone}
                  </a>
                </Button>
              ) : null}
              {settings.email ? (
                <Button size="sm" variant="outline" asChild>
                  <a
                    href={`mailto:${settings.email}?subject=${encodeURIComponent(
                      `Enquiry: ${product.name}`,
                    )}`}
                  >
                    Email us
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">Related products</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {related.map((entry) => (
              <PublicProductCard
                key={entry.id}
                product={entry}
                currencySymbol={settings.currencySymbol}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
