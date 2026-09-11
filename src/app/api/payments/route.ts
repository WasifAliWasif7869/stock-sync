import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { ForbiddenError } from "@/lib/http/errors";
import { paymentListQuerySchema, paymentSchema } from "@/modules/payments/schemas";
import { createPayment, listPayments } from "@/modules/payments/service";

export const GET = route({ permission: "payment.view" }, async ({ searchParams }) => {
  const query = readQuery(searchParams, paymentListQuerySchema);
  return listPayments(query);
});

export const POST = route(
  { permission: "payment.create" },
  async ({ request, user, can }) => {
    const input = await readBody(request, paymentSchema);

    if (input.direction === "OUTGOING" && !can("purchase.view")) {
      throw new ForbiddenError("You cannot record vendor payments.");
    }

    const payment = await createPayment(input, user.id);

    await recordAudit({
      userId: user.id,
      action: "payment.created",
      entity: "Payment",
      entityId: payment.id,
      summary: `Recorded ${payment.direction.toLowerCase()} payment ${payment.number} of ${payment.amount.toString()}`,
    });

    return payment;
  },
);
