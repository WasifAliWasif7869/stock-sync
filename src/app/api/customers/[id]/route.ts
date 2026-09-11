import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { customerUpdateSchema } from "@/modules/customers/schemas";
import { deleteCustomer, getCustomer, updateCustomer } from "@/modules/customers/service";

type Params = { id: string };

export const GET = route<Params>(
  { permission: "customer.view" },
  async ({ params, can }) => getCustomer(params.id, can("report.financial")),
);

export const PATCH = route<Params>(
  { permission: "customer.manage" },
  async ({ params, request, user }) => {
    const input = await readBody(request, customerUpdateSchema);
    const customer = await updateCustomer(params.id, input);

    await recordAudit({
      userId: user.id,
      action: "customer.updated",
      entity: "Customer",
      entityId: customer.id,
      summary: `Updated customer ${customer.name}`,
    });

    return customer;
  },
);

export const DELETE = route<Params>(
  { permission: "customer.delete" },
  async ({ params, user }) => {
    const result = await deleteCustomer(params.id);

    await recordAudit({
      userId: user.id,
      action: "customer.deleted",
      entity: "Customer",
      entityId: params.id,
      summary: "Deleted customer",
    });

    return result;
  },
);
