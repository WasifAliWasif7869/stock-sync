import { VendorDetailView } from "@/modules/vendors/components/vendor-detail-view";

export const metadata = { title: "Vendor" };

export default async function VendorPage({
  params,
}: PageProps<"/dashboard/vendors/[id]">) {
  const { id } = await params;
  return <VendorDetailView vendorId={id} />;
}
