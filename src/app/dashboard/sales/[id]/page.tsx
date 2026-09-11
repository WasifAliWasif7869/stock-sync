import { SaleDetailView } from "@/modules/sales/components/sale-detail-view";

export const metadata = { title: "Sale" };

export default async function SalePage({ params }: PageProps<"/dashboard/sales/[id]">) {
  const { id } = await params;
  return <SaleDetailView saleId={id} />;
}
