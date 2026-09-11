import { NextResponse } from "next/server";
import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { productUpdateSchema } from "@/modules/products/schemas";
import {
  archiveProduct,
  deleteProduct,
  getProduct,
  updateProduct,
} from "@/modules/products/service";

type Params = { id: string };

export const GET = route<Params>(
  { permission: "product.view" },
  async ({ params, user }) => getProduct(params.id, new Set(user.permissions)),
);

export const PATCH = route<Params>(
  { permission: "product.update" },
  async ({ params, request, user, can }) => {
    const input = await readBody(request, productUpdateSchema);

    // Cost is a protected field even for users who may otherwise edit products.
    if (input.purchaseCost !== undefined && !can("product.cost")) {
      delete input.purchaseCost;
    }

    const product = await updateProduct(params.id, input);

    await recordAudit({
      userId: user.id,
      action: "product.updated",
      entity: "Product",
      entityId: product.id,
      summary: `Updated product ${product.name}`,
      metadata: { fields: Object.keys(input) },
    });

    return product;
  },
);

export const DELETE = route<Params>(
  { permission: "product.delete" },
  async ({ params, request, user }) => {
    const url = new URL(request.url);
    const hard = url.searchParams.get("hard") === "true";

    if (hard) {
      const result = await deleteProduct(params.id);
      await recordAudit({
        userId: user.id,
        action: "product.deleted",
        entity: "Product",
        entityId: params.id,
        summary: "Deleted product",
      });
      return result;
    }

    const product = await archiveProduct(params.id, true);
    await recordAudit({
      userId: user.id,
      action: "product.archived",
      entity: "Product",
      entityId: product.id,
      summary: `Archived product ${product.name}`,
    });
    return NextResponse.json({ archived: true });
  },
);
