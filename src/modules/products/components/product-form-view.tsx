"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ProductUnit } from "@prisma/client";
import { ArrowLeft, ExternalLink, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { formatMoney, formatPercent, toNumber } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import { useProduct } from "@/modules/products/api";
import {
  productSchema,
  type ProductFormValues,
  type ProductInput,
} from "@/modules/products/schemas";
import { CategoryCombobox } from "@/modules/categories/components/category-combobox";
import { BrandCombobox } from "@/modules/brands/components/brand-combobox";
import { ProductStockPanel } from "@/modules/products/components/product-stock-panel";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { ImageUploader, type UploadedImage } from "@/components/shared/image-uploader";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const UNIT_OPTIONS = Object.values(ProductUnit);

const EMPTY_FORM: ProductFormValues = {
  name: "",
  sku: "",
  barcode: "",
  slug: "",
  description: "",
  categoryId: null,
  brandId: null,
  unit: ProductUnit.PCS,
  purchaseCost: "",
  sellingPrice: "",
  minStock: "0",
  maxStock: "",
  isActive: true,
  isPublic: false,
  images: [],
  openingStock: "",
};

interface ProductFormViewProps {
  mode: "create" | "edit";
  productId?: string;
}

export function ProductFormView({ mode, productId }: ProductFormViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { can, currencySymbol } = useSession();

  const duplicateFrom = searchParams.get("duplicateFrom");
  const sourceId = mode === "edit" ? productId : duplicateFrom;
  const source = useProduct(sourceId ?? null);

  const canSeeCost = can("product.cost");
  const canEdit = mode === "create" ? can("product.create") : can("product.update");

  const form = useForm<ProductFormValues, unknown, ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: EMPTY_FORM,
  });

  useEffect(() => {
    const product = source.data;
    if (!product) return;

    const duplicating = mode === "create";
    form.reset({
      name: duplicating ? `${product.name} (copy)` : product.name,
      sku: duplicating ? `${product.sku}-COPY` : product.sku,
      barcode: duplicating ? "" : (product.barcode ?? ""),
      slug: duplicating ? "" : product.slug,
      description: product.description ?? "",
      categoryId: product.category?.id ?? null,
      brandId: product.brand?.id ?? null,
      unit: product.unit,
      purchaseCost: product.purchaseCost ?? "0",
      sellingPrice: product.sellingPrice,
      minStock: product.minStock,
      maxStock: product.maxStock ?? "",
      isActive: product.isActive,
      isPublic: duplicating ? false : product.isPublic,
      images: product.images.map((image) => ({
        key: image.key,
        alt: image.alt,
        sortOrder: image.sortOrder,
        isPrimary: image.isPrimary,
        width: image.width,
        height: image.height,
      })),
      openingStock: "",
    });
  }, [source.data, mode, form]);

  const save = useMutation({
    mutationFn: (values: ProductInput) =>
      mode === "edit" && productId
        ? api.patch<{ id: string }>(`/api/products/${productId}`, values)
        : api.post<{ id: string }>("/api/products", values),
    onSuccess: (product) => {
      toast.success(mode === "edit" ? "Product saved" : "Product created");
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product", product.id] });
      if (mode === "create") router.push(`/dashboard/products/${product.id}`);
    },
    onError: (error) => toast.error(error.message),
  });

  const cost = toNumber(form.watch("purchaseCost") as string);
  const price = toNumber(form.watch("sellingPrice") as string);
  const margin = price > 0 ? ((price - cost) / price) * 100 : 0;

  const imageValue = useMemo<UploadedImage[]>(() => {
    const images = form.watch("images") ?? [];
    return images.map((image) => ({
      key: image.key,
      url: /^https?:\/\//i.test(image.key) ? image.key : `/api/files/${image.key}`,
      alt: image.alt ?? null,
      sortOrder: image.sortOrder ?? 0,
      isPrimary: image.isPrimary ?? false,
      width: image.width ?? null,
      height: image.height ?? null,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.watch("images")]);

  if (mode === "edit" && source.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-96 lg:col-span-2" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (mode === "edit" && source.error) {
    return <ErrorState error={source.error} onRetry={() => source.refetch()} />;
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
      noValidate
    >
      <PageHeader
        title={mode === "edit" ? (source.data?.name ?? "Product") : "New product"}
        description={
          mode === "edit"
            ? `SKU ${source.data?.sku ?? ""}`
            : "Create a product to track its stock, cost and selling price."
        }
        actions={
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" asChild>
              <Link href="/dashboard/products">
                <ArrowLeft className="size-4" />
                Back
              </Link>
            </Button>
            {mode === "edit" && source.data?.isPublic ? (
              <Button type="button" variant="outline" size="sm" asChild>
                <Link href={`/products/${source.data.slug}`} target="_blank">
                  <ExternalLink className="size-4" />
                  View public page
                </Link>
              </Button>
            ) : null}
            {canEdit ? (
              <Button type="submit" size="sm" disabled={save.isPending}>
                {save.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                {mode === "edit" ? "Save changes" : "Create product"}
              </Button>
            ) : null}
          </div>
        }
      />

      <fieldset disabled={!canEdit || save.isPending} className="contents">
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Details</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                <Field>
                  <FieldLabel htmlFor="name">Product name</FieldLabel>
                  <Input id="name" autoFocus {...form.register("name")} />
                  <FieldError errors={[form.formState.errors.name]} />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="sku">SKU</FieldLabel>
                    <Input id="sku" className="font-mono" {...form.register("sku")} />
                    <FieldError errors={[form.formState.errors.sku]} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="barcode">Barcode</FieldLabel>
                    <Input
                      id="barcode"
                      className="font-mono"
                      placeholder="Scan or type"
                      {...form.register("barcode")}
                    />
                    <FieldError errors={[form.formState.errors.barcode]} />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="category">Category</FieldLabel>
                    <Controller
                      control={form.control}
                      name="categoryId"
                      render={({ field }) => (
                        <CategoryCombobox
                          id="category"
                          value={field.value ?? null}
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="brand">Brand</FieldLabel>
                    <Controller
                      control={form.control}
                      name="brandId"
                      render={({ field }) => (
                        <BrandCombobox
                          id="brand"
                          value={field.value ?? null}
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="description">Description</FieldLabel>
                  <Textarea id="description" rows={4} {...form.register("description")} />
                  <FieldDescription>
                    Shown on the public catalog page when the product is public.
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel htmlFor="slug">Slug</FieldLabel>
                  <Input
                    id="slug"
                    placeholder="Generated from the name"
                    {...form.register("slug")}
                  />
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Images</CardTitle>
                <CardDescription>
                  The first image is used as the thumbnail across the app and catalog.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Controller
                  control={form.control}
                  name="images"
                  render={({ field }) => (
                    <ImageUploader
                      folder="products"
                      value={imageValue}
                      onChange={(images) =>
                        field.onChange(
                          images.map((image) => ({
                            key: image.key,
                            alt: image.alt ?? null,
                            sortOrder: image.sortOrder,
                            isPrimary: image.isPrimary,
                            width: image.width ?? null,
                            height: image.height ?? null,
                            size: image.size ?? null,
                            mimeType: image.mimeType ?? null,
                          })),
                        )
                      }
                    />
                  )}
                />
              </CardContent>
            </Card>

            {mode === "edit" && productId ? (
              <ProductStockPanel productId={productId} />
            ) : null}
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Pricing</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                {canSeeCost ? (
                  <Field>
                    <FieldLabel htmlFor="purchaseCost">Purchase cost</FieldLabel>
                    <Input
                      id="purchaseCost"
                      type="number"
                      step="0.0001"
                      min="0"
                      inputMode="decimal"
                      {...form.register("purchaseCost")}
                    />
                    <FieldError errors={[form.formState.errors.purchaseCost]} />
                  </Field>
                ) : null}

                <Field>
                  <FieldLabel htmlFor="sellingPrice">Selling price</FieldLabel>
                  <Input
                    id="sellingPrice"
                    type="number"
                    step="0.0001"
                    min="0"
                    inputMode="decimal"
                    {...form.register("sellingPrice")}
                  />
                  <FieldError errors={[form.formState.errors.sellingPrice]} />
                </Field>

                {canSeeCost && price > 0 ? (
                  <div className="rounded-md border bg-muted/40 p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Margin per unit</span>
                      <span className="font-medium tabular-nums">
                        {formatMoney(price - cost, currencySymbol)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-muted-foreground">Gross margin</span>
                      <span className="font-medium tabular-nums">
                        {formatPercent(margin)}
                      </span>
                    </div>
                  </div>
                ) : null}

                <Field>
                  <FieldLabel htmlFor="unit">Unit</FieldLabel>
                  <Controller
                    control={form.control}
                    name="unit"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="unit">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {UNIT_OPTIONS.map((unit) => (
                            <SelectItem key={unit} value={unit}>
                              {unit.charAt(0) + unit.slice(1).toLowerCase()}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Stock levels</CardTitle>
                <CardDescription>
                  {mode === "edit"
                    ? "Stock itself changes only through purchases, sales and adjustments."
                    : "Set the quantity you already hold."}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                {mode === "create" ? (
                  <Field>
                    <FieldLabel htmlFor="openingStock">Opening stock</FieldLabel>
                    <Input
                      id="openingStock"
                      type="number"
                      step="0.001"
                      min="0"
                      inputMode="decimal"
                      placeholder="0"
                      {...form.register("openingStock")}
                    />
                    <FieldDescription>
                      Recorded as an opening stock movement.
                    </FieldDescription>
                  </Field>
                ) : null}

                <Field>
                  <FieldLabel htmlFor="minStock">
                    Minimum stock (reorder point)
                  </FieldLabel>
                  <Input
                    id="minStock"
                    type="number"
                    step="0.001"
                    min="0"
                    inputMode="decimal"
                    {...form.register("minStock")}
                  />
                  <FieldError errors={[form.formState.errors.minStock]} />
                </Field>

                <Field>
                  <FieldLabel htmlFor="maxStock">Maximum stock</FieldLabel>
                  <Input
                    id="maxStock"
                    type="number"
                    step="0.001"
                    min="0"
                    inputMode="decimal"
                    placeholder="Optional"
                    {...form.register("maxStock")}
                  />
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Visibility</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                <Field orientation="horizontal">
                  <Controller
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <Switch
                        id="isActive"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                  <div className="grid gap-0.5">
                    <FieldLabel htmlFor="isActive" className="font-normal">
                      Active
                    </FieldLabel>
                    <FieldDescription>
                      Inactive products cannot be added to sales or purchases.
                    </FieldDescription>
                  </div>
                </Field>

                <Field orientation="horizontal">
                  <Controller
                    control={form.control}
                    name="isPublic"
                    render={({ field }) => (
                      <Switch
                        id="isPublic"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                  <div className="grid gap-0.5">
                    <FieldLabel htmlFor="isPublic" className="font-normal">
                      Show in public catalog
                    </FieldLabel>
                    <FieldDescription>
                      Public pages never expose cost, stock value or vendors.
                    </FieldDescription>
                  </div>
                </Field>
              </CardContent>
            </Card>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
