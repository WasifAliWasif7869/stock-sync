import { z } from "zod";
import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { categorySchema } from "@/modules/categories/schemas";
import { createCategory, listCategoryTree } from "@/modules/categories/service";

const querySchema = z.object({
  includeInactive: z.coerce.boolean().default(true),
  includeArchived: z.coerce.boolean().default(false),
});

export const GET = route({ permission: "category.view" }, async ({ searchParams }) => {
  const query = readQuery(searchParams, querySchema);
  const tree = await listCategoryTree(query);
  return { tree };
});

export const POST = route(
  { permission: "category.manage" },
  async ({ request, user }) => {
    const input = await readBody(request, categorySchema);
    const category = await createCategory(input);

    await recordAudit({
      userId: user.id,
      action: "category.created",
      entity: "Category",
      entityId: category.id,
      summary: `Created category ${category.name}`,
    });

    return category;
  },
);
