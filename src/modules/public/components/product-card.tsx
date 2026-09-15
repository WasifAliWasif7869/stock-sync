import Link from "next/link";
import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { formatMoney } from "@/lib/format";
import type { PublicProduct } from "@/modules/products/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export function PublicProductCard({
  product,
  currencySymbol,
}: {
  product: PublicProduct;
  currencySymbol: string;
}) {
  const image = product.images[0];

  return (
    <Card className="group overflow-hidden py-0 transition-colors hover:border-primary/40">
      <Link href={`/products/${product.slug}`} className="block">
        <div className="relative aspect-square overflow-hidden bg-muted/40">
          {image ? (
            <Image
              src={image.url}
              alt={image.alt ?? product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 250px"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              unoptimized
            />
          ) : (
            <div className="flex size-full items-center justify-center">
              <ImageIcon className="size-8 text-muted-foreground" />
            </div>
          )}
          {!product.inStock ? (
            <Badge variant="destructive" className="absolute left-2 top-2">
              Out of stock
            </Badge>
          ) : null}
        </div>

        <CardContent className="space-y-1 p-3">
          {product.category ? (
            <p className="truncate text-xs text-muted-foreground">
              {product.category.name}
            </p>
          ) : null}
          <h3 className="line-clamp-2 text-sm font-medium leading-snug">
            {product.name}
          </h3>
          <div className="flex items-baseline justify-between gap-2 pt-1">
            {product.sellingPrice === null ? (
              <span className="text-xs text-muted-foreground">Sign in for price</span>
            ) : (
              <span className="font-semibold tabular-nums">
                {formatMoney(product.sellingPrice, currencySymbol)}
              </span>
            )}
            {product.brand ? (
              <span className="truncate text-xs text-muted-foreground">
                {product.brand.name}
              </span>
            ) : null}
          </div>
        </CardContent>
      </Link>
    </Card>
  );
}
