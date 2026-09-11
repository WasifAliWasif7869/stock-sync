import { InvoiceDetailView } from "@/modules/invoices/components/invoice-detail-view";

export const metadata = { title: "Invoice" };

export default async function InvoicePage({
  params,
}: PageProps<"/dashboard/invoices/[id]">) {
  const { id } = await params;
  return <InvoiceDetailView invoiceId={id} />;
}
