import Link from "next/link";
import { redirect } from "next/navigation";
import { Boxes } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { LoginForm } from "@/modules/auth/components/login-form";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/dashboard";

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-6 p-6 md:p-10">
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 font-medium">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Boxes className="size-4" />
            </div>
            StockSync
          </Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-sm">
            <LoginForm next={next} />
          </div>
        </div>
      </div>

      <div className="relative hidden border-l bg-muted/30 lg:block">
        <div className="absolute inset-0 flex flex-col justify-center gap-8 p-12">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight">
              Inventory, sales and money — in one place.
            </h2>
            <p className="max-w-md text-muted-foreground">
              Track stock down to the movement, invoice customers, settle vendors and see
              real gross and net profit without running a full ERP.
            </p>
          </div>
          <dl className="grid max-w-md grid-cols-2 gap-6 text-sm">
            {[
              ["Live stock", "Every movement is recorded and reversible."],
              ["True COGS", "Costs are snapshotted at the moment of sale."],
              ["Ledgers", "Customer and vendor balances stay reconciled."],
              ["Catalog", "Publish selected products to a public storefront."],
            ].map(([title, body]) => (
              <div key={title} className="space-y-1">
                <dt className="font-medium">{title}</dt>
                <dd className="text-muted-foreground">{body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
