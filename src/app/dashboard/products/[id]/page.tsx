import { ProductFormView } from "@/modules/products/components/product-form-view";

export const metadata = { title: "Product" };

export default async function ProductPage({
  params,
}: PageProps<"/dashboard/products/[id]">) {
  const { id } = await params;
  return <ProductFormView mode="edit" productId={id} />;
}
