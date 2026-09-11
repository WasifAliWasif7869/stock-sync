import type { DashboardSummary } from "@/modules/dashboard/service";

export type { DashboardSummary, DashboardTotals } from "@/modules/dashboard/service";

export interface DashboardSummaryResponse extends DashboardSummary {
  financialsHidden?: boolean;
}

export interface WidgetProduct {
  id: string;
  name: string;
  sku: string;
  stock: string;
  minStock: string;
  unit: string;
}

export interface WidgetSale {
  id: string;
  number: string;
  date: string;
  total: string;
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
  customer: { id: string; name: string } | null;
}

export interface WidgetPurchase {
  id: string;
  number: string;
  date: string;
  total: string;
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
  vendor: { id: string; name: string };
}

export interface WidgetPayment {
  id: string;
  number: string;
  date: string;
  amount: string;
  direction: "INCOMING" | "OUTGOING";
  method: string;
  customer: { name: string } | null;
  vendor: { name: string } | null;
}

export interface WidgetActivity {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  summary: string | null;
  createdAt: string;
  user: { name: string } | null;
}

export interface DashboardWidgets {
  lowStock: WidgetProduct[];
  outOfStock: WidgetProduct[];
  recentSales: WidgetSale[];
  recentPurchases: WidgetPurchase[];
  recentPayments: WidgetPayment[];
  activity: WidgetActivity[];
}
