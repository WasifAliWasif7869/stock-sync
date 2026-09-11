import { readQuery, route } from "@/lib/http/route";
import { productSearchQuerySchema } from "@/modules/products/schemas";
import { searchProducts } from "@/modules/products/service";

export const GET = route(
  { permission: "product.view" },
  async ({ searchParams, user }) => {
    const query = readQuery(searchParams, productSearchQuerySchema);
    const rows = await searchProducts(query, new Set(user.permissions));
    return { rows };
  },
);
