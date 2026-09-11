import { readBody, route } from "@/lib/http/route";
import { categoryReorderSchema } from "@/modules/categories/schemas";
import { reorderCategories } from "@/modules/categories/service";

export const POST = route({ permission: "category.manage" }, async ({ request }) => {
  const input = await readBody(request, categoryReorderSchema);
  await reorderCategories(input.items);
  return { ok: true };
});
