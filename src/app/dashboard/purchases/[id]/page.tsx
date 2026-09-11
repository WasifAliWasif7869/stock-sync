import { PurchaseDetailView } from "@/modules/purchases/components/purchase-detail-view";

export const metadata = { title: "Purchase" };

export default async function PurchasePage({
  params,
}: PageProps<"/dashboard/purchases/[id]">) {
  const { id } = await params;
  return <PurchaseDetailView purchaseId={id} />;
}
