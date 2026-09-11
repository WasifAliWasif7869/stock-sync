import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { productListQuerySchema, productSchema } from "@/modules/products/schemas";
import { createProduct, listProducts } from "@/modules/products/service";

export const GET = route(
  { permission: "product.view" },
  async ({ searchParams, user }) => {
    const query = readQuery(searchParams, productListQuerySchema);
    return listProducts(query, new Set(user.permissions));
  },
);

export const POST = route({ permission: "product.create" }, async ({ request, user }) => {
  const input = await readBody(request, productSchema);
  const product = await createProduct(input, user.id);

  await recordAudit({
    userId: user.id,
    action: "product.created",
    entity: "Product",
    entityId: product.id,
    summary: `Created product ${product.name}`,
    metadata: { sku: product.sku },
  });

  return product;
});
