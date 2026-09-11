import { CustomerDetailView } from "@/modules/customers/components/customer-detail-view";

export const metadata = { title: "Customer" };

export default async function CustomerPage({
  params,
}: PageProps<"/dashboard/customers/[id]">) {
  const { id } = await params;
  return <CustomerDetailView customerId={id} />;
}
