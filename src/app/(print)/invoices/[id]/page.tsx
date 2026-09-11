import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getInvoiceDocument } from "@/modules/invoices/service";
import { InvoiceDocument } from "@/modules/invoices/components/invoice-document";
import { PrintTrigger } from "@/modules/invoices/components/print-trigger";

export const metadata = { title: "Invoice" };

export default async function InvoicePrintPage({ params }: PageProps<"/invoices/[id]">) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.permissions.includes("invoice.view")) redirect("/dashboard");

  const { id } = await params;

  const data = await getInvoiceDocument(id).catch(() => null);
  if (!data) notFound();

  return (
    <div className="min-h-svh bg-neutral-100 py-8 print:bg-white print:py-0">
      <PrintTrigger />
      <InvoiceDocument data={data} />
    </div>
  );
}
