import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { ForbiddenError } from "@/lib/http/errors";
import { bulkActionSchema } from "@/modules/products/schemas";
import { runBulkAction } from "@/modules/products/service";

export const POST = route(
  { permission: "product.bulk" },
  async ({ request, user, can }) => {
    const input = await readBody(request, bulkActionSchema);

    if (input.action === "archive" && !can("product.delete")) {
      throw new ForbiddenError("You cannot archive products.");
    }
    if (
      input.action === "adjust_price" &&
      input.field === "purchaseCost" &&
      !can("product.cost")
    ) {
      throw new ForbiddenError("You cannot change purchase costs.");
    }

    const result = await runBulkAction(input);

    await recordAudit({
      userId: user.id,
      action: `product.bulk_${input.action}`,
      entity: "Product",
      summary: `Bulk ${input.action.replace(/_/g, " ")} on ${result.updated} products`,
      metadata: { ids: input.ids, action: input.action },
    });

    return result;
  },
);
