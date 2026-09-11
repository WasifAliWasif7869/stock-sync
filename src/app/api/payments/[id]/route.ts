import { route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { deletePayment } from "@/modules/payments/service";

type Params = { id: string };

export const DELETE = route<Params>(
  { permission: "payment.delete" },
  async ({ params, user }) => {
    const result = await deletePayment(params.id);

    await recordAudit({
      userId: user.id,
      action: "payment.deleted",
      entity: "Payment",
      entityId: params.id,
      summary: "Deleted payment and re-synced the related document",
    });

    return result;
  },
);
