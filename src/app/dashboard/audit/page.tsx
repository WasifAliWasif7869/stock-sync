import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { AuditView } from "@/modules/audit/components/audit-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  const user = await getSessionUser();
  if (!user?.permissions.includes("audit.view")) redirect("/dashboard");

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <AuditView />
    </Suspense>
  );
}
