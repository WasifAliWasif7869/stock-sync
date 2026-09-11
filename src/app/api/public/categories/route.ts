import { publicRoute } from "@/lib/http/route";
import { listPublicBrands, listPublicCategories } from "@/modules/public/service";

export const GET = publicRoute(async () => {
  const [categories, brands] = await Promise.all([
    listPublicCategories(),
    listPublicBrands(),
  ]);
  return { categories, brands };
});
