import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { REPORT_TYPES, type ReportType } from "@/modules/reports/service";
import { ReportView } from "@/modules/reports/components/report-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Reports" };

export default async function ReportPage({
  params,
}: PageProps<"/dashboard/reports/[type]">) {
  const { type } = await params;
  if (!REPORT_TYPES.includes(type as ReportType)) notFound();

  // Profit & loss is a financial report; send anyone without the right elsewhere
  // rather than showing them an error page.
  const user = await getSessionUser();
  if (type === "profit" && !user?.permissions.includes("report.financial")) {
    redirect("/dashboard/reports/sales");
  }

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ReportView type={type as ReportType} />
    </Suspense>
  );
}
