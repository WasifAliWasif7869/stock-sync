import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { customerListQuerySchema, customerSchema } from "@/modules/customers/schemas";
import {
  createCustomer,
  listCustomers,
  searchCustomers,
} from "@/modules/customers/service";

export const GET = route({ permission: "customer.view" }, async ({ searchParams }) => {
  if (searchParams.get("mode") === "search") {
    const rows = await searchCustomers(searchParams.get("q") ?? undefined);
    return { rows };
  }
  const query = readQuery(searchParams, customerListQuerySchema);
  return listCustomers(query);
});

export const POST = route(
  { permission: "customer.manage" },
  async ({ request, user }) => {
    const input = await readBody(request, customerSchema);
    const customer = await createCustomer(input);

    await recordAudit({
      userId: user.id,
      action: "customer.created",
      entity: "Customer",
      entityId: customer.id,
      summary: `Created customer ${customer.name}`,
    });

    return customer;
  },
);
