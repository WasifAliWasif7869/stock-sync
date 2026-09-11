import { readQuery, route } from "@/lib/http/route";
import { invoiceListQuerySchema } from "@/modules/invoices/schemas";
import { listInvoices, markOverdueInvoices } from "@/modules/invoices/service";

export const GET = route({ permission: "invoice.view" }, async ({ searchParams }) => {
  await markOverdueInvoices();
  const query = readQuery(searchParams, invoiceListQuerySchema);
  return listInvoices(query);
});
