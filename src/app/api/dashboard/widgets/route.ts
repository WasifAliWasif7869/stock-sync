import { route } from "@/lib/http/route";
import { getDashboardWidgets } from "@/modules/dashboard/service";

export const GET = route({ permission: "dashboard.view" }, async ({ can }) => {
  const widgets = await getDashboardWidgets();

  if (can("dashboard.financial")) return widgets;

  return {
    ...widgets,
    recentSales: widgets.recentSales.map((sale) => ({ ...sale, total: "0" })),
    recentPurchases: widgets.recentPurchases.map((purchase) => ({
      ...purchase,
      total: "0",
    })),
    recentPayments: [],
  };
});
