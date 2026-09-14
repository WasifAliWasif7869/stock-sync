import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Boxes,
  Building2,
  ClipboardList,
  CreditCard,
  FileText,
  FolderTree,
  LayoutDashboard,
  Package,
  Receipt,
  ScrollText,
  Settings,
  ShoppingCart,
  Store,
  Tags,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Warehouse,
} from "lucide-react";
import type { PermissionKey } from "@/lib/permissions";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  /** A list is satisfied by any one of the keys. */
  permission?: PermissionKey | PermissionKey[];
  /** Matches child routes too when true (the default). */
  exact?: boolean;
}

export function canSeeNavItem(
  item: NavItem,
  can: (permission: PermissionKey) => boolean,
): boolean {
  if (!item.permission) return true;
  const keys = Array.isArray(item.permission) ? item.permission : [item.permission];
  return keys.some(can);
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        permission: "dashboard.view",
        exact: true,
      },
    ],
  },
  {
    title: "Catalog",
    items: [
      {
        title: "Products",
        href: "/dashboard/products",
        icon: Package,
        permission: "product.view",
      },
      {
        title: "Categories",
        href: "/dashboard/categories",
        icon: FolderTree,
        permission: "category.view",
      },
      {
        title: "Brands",
        href: "/dashboard/brands",
        icon: Tags,
        permission: "brand.view",
      },
      {
        title: "Branches",
        href: "/dashboard/branches",
        icon: Building2,
        permission: "branch.view",
      },
    ],
  },
  {
    title: "Inventory",
    items: [
      {
        title: "Stock",
        href: "/dashboard/inventory",
        icon: Warehouse,
        permission: "inventory.view",
        exact: true,
      },
      {
        title: "Transfers",
        href: "/dashboard/transfers",
        icon: ArrowLeftRight,
        permission: "inventory.view",
      },
      {
        title: "Stock movements",
        href: "/dashboard/inventory/movements",
        icon: ArrowLeftRight,
        permission: "inventory.view",
      },
    ],
  },
  {
    title: "Buying",
    items: [
      {
        title: "Purchases",
        href: "/dashboard/purchases",
        icon: ShoppingCart,
        permission: "purchase.view",
      },
      {
        title: "Vendors",
        href: "/dashboard/vendors",
        icon: Truck,
        permission: "vendor.view",
      },
    ],
  },
  {
    title: "Selling",
    items: [
      { title: "Sales", href: "/dashboard/sales", icon: Store, permission: "sale.view" },
      {
        title: "Invoices",
        href: "/dashboard/invoices",
        icon: FileText,
        permission: "invoice.view",
      },
      {
        title: "Customers",
        href: "/dashboard/customers",
        icon: Users,
        permission: "customer.view",
      },
    ],
  },
  {
    title: "Money",
    items: [
      {
        title: "Payments",
        href: "/dashboard/payments",
        icon: CreditCard,
        permission: "payment.view",
      },
      {
        title: "Expenses",
        href: "/dashboard/expenses",
        icon: Receipt,
        permission: "expense.view",
      },
      {
        title: "Reports",
        href: "/dashboard/reports",
        icon: TrendingUp,
        permission: "report.view",
      },
    ],
  },
  {
    title: "Administration",
    items: [
      {
        title: "Users",
        href: "/dashboard/users",
        icon: Building2,
        permission: ["user.view", "user.shopkeeper"],
      },
      {
        title: "Audit log",
        href: "/dashboard/audit",
        icon: ScrollText,
        permission: "audit.view",
      },
      {
        title: "Settings",
        href: "/dashboard/settings",
        icon: Settings,
        permission: "settings.view",
      },
    ],
  },
];

export const BRAND = { name: "StockSync", icon: Boxes, tagline: "Business manager" };

export const QUICK_ACTIONS: NavItem[] = [
  {
    title: "New sale",
    href: "/dashboard/sales/new",
    icon: Store,
    permission: "sale.create",
  },
  {
    title: "New purchase",
    href: "/dashboard/purchases/new",
    icon: ShoppingCart,
    permission: "purchase.create",
  },
  {
    title: "New product",
    href: "/dashboard/products/new",
    icon: Package,
    permission: "product.create",
  },
  {
    title: "Record expense",
    href: "/dashboard/expenses?new=1",
    icon: Receipt,
    permission: "expense.manage",
  },
  {
    title: "Stock adjustment",
    href: "/dashboard/inventory?adjust=1",
    icon: ClipboardList,
    permission: "inventory.adjust",
  },
  {
    title: "Record payment",
    href: "/dashboard/payments?new=1",
    icon: Wallet,
    permission: "payment.create",
  },
];
