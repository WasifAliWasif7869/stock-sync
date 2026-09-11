import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { invoiceUpdateSchema } from "@/modules/invoices/schemas";
import {
  deleteInvoice,
  getInvoiceDocument,
  updateInvoice,
} from "@/modules/invoices/service";

type Params = { id: string };

export const GET = route<Params>({ permission: "invoice.view" }, async ({ params }) =>
  getInvoiceDocument(params.id),
);

export const PATCH = route<Params>(
  { permission: "invoice.update" },
  async ({ params, request, user }) => {
    const input = await readBody(request, invoiceUpdateSchema);
    const invoice = await updateInvoice(params.id, input);

    await recordAudit({
      userId: user.id,
      action: "invoice.updated",
      entity: "Invoice",
      entityId: invoice.id,
      summary: `Updated invoice ${invoice.number}`,
    });

    return invoice;
  },
);

export const DELETE = route<Params>(
  { permission: "invoice.delete" },
  async ({ params, user }) => {
    const result = await deleteInvoice(params.id);

    await recordAudit({
      userId: user.id,
      action: "invoice.deleted",
      entity: "Invoice",
      entityId: params.id,
      summary: "Deleted invoice",
    });

    return result;
  },
);
