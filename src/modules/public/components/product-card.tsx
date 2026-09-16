import Link from "next/link";
import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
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
    <Card className="group h-full overflow-hidden py-0 transition-all hover:border-primary/40 hover:shadow-md">
      <Link href={`/products/${product.slug}`} className="flex h-full flex-col">
        <div className="relative aspect-square overflow-hidden bg-muted/40">
          {image ? (
            <Image
              src={image.url}
              alt={image.alt ?? product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 250px"
              className={cn(
                "object-cover transition-transform duration-300 group-hover:scale-105",
                !product.inStock && "opacity-60",
              )}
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

        <CardContent className="flex flex-1 flex-col gap-1 p-3">
          {product.category ? (
            <p className="truncate text-xs text-muted-foreground">
              {product.category.name}
            </p>
          ) : null}
          <h3 className="line-clamp-2 text-sm font-medium leading-snug group-hover:text-primary">
            {product.name}
          </h3>
          <div className="mt-auto flex items-baseline justify-between gap-2 pt-2">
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
