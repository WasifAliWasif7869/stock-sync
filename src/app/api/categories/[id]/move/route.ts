import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { categoryMoveSchema } from "@/modules/categories/schemas";
import { moveCategory } from "@/modules/categories/service";

type Params = { id: string };

export const POST = route<Params>(
  { permission: "category.manage" },
  async ({ params, request, user }) => {
    const input = await readBody(request, categoryMoveSchema);
    const category = await moveCategory(params.id, input.parentId, input.sortOrder);

    await recordAudit({
      userId: user.id,
      action: "category.moved",
      entity: "Category",
      entityId: category.id,
      summary: `Moved category ${category.name}`,
      metadata: { parentId: input.parentId },
    });

    return category;
  },
);
