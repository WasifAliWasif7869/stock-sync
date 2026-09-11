import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { categoryUpdateSchema } from "@/modules/categories/schemas";
import { removeCategory, updateCategory } from "@/modules/categories/service";

type Params = { id: string };

export const PATCH = route<Params>(
  { permission: "category.manage" },
  async ({ params, request, user }) => {
    const input = await readBody(request, categoryUpdateSchema);
    const category = await updateCategory(params.id, input);

    await recordAudit({
      userId: user.id,
      action: "category.updated",
      entity: "Category",
      entityId: category.id,
      summary: `Updated category ${category.name}`,
    });

    return category;
  },
);

export const DELETE = route<Params>(
  { permission: "category.manage" },
  async ({ params, user }) => {
    const result = await removeCategory(params.id);

    await recordAudit({
      userId: user.id,
      action: result.archived ? "category.archived" : "category.deleted",
      entity: "Category",
      entityId: params.id,
      summary: result.archived ? "Archived category" : "Deleted category",
    });

    return result;
  },
);
