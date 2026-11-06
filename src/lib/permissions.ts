export const PERMISSIONS = {
  "dashboard.view": { group: "Dashboard", label: "View dashboard" },
  "dashboard.financial": {
    group: "Dashboard",
    label: "View financial dashboard figures",
  },

  "product.view": { group: "Products", label: "View products" },
  "product.create": { group: "Products", label: "Create products" },
  "product.update": { group: "Products", label: "Update products" },
  "product.delete": { group: "Products", label: "Delete / archive products" },
  "product.bulk": { group: "Products", label: "Run bulk product actions" },
  "product.cost": { group: "Products", label: "View product cost & margin" },

  "category.view": { group: "Catalog", label: "View categories" },
  "category.manage": { group: "Catalog", label: "Manage categories" },
  "brand.view": { group: "Catalog", label: "View brands" },
  "brand.manage": { group: "Catalog", label: "Manage brands" },

  "branch.view": { group: "Branches", label: "View branches" },
  "branch.manage": { group: "Branches", label: "Manage branches" },
  "inventory.transfer": { group: "Branches", label: "Transfer stock between branches" },

  "catalog.price": {
    group: "Storefront",
    label: "See selling prices on the public catalog",
  },

  "inventory.view": { group: "Inventory", label: "View inventory & stock movements" },
  "inventory.adjust": { group: "Inventory", label: "Adjust stock" },
  "inventory.valuation": { group: "Inventory", label: "View inventory valuation" },

  "purchase.view": { group: "Purchases", label: "View purchases" },
  "purchase.create": { group: "Purchases", label: "Create purchases" },
  "purchase.update": { group: "Purchases", label: "Update purchases" },
  "purchase.delete": { group: "Purchases", label: "Cancel / delete purchases" },

  "vendor.view": { group: "Vendors", label: "View vendors" },
  "vendor.manage": { group: "Vendors", label: "Manage vendors" },
  "vendor.delete": { group: "Vendors", label: "Delete vendors" },

  "sale.view": { group: "Sales", label: "View sales" },
  "sale.create": { group: "Sales", label: "Create sales" },
  "sale.update": { group: "Sales", label: "Update sales" },
  "sale.delete": { group: "Sales", label: "Cancel / delete sales" },

  "customer.view": { group: "Customers", label: "View customers" },
  "customer.manage": { group: "Customers", label: "Manage customers" },
  "customer.delete": { group: "Customers", label: "Delete customers" },

  "invoice.view": { group: "Invoices", label: "View invoices" },
  "invoice.create": { group: "Invoices", label: "Create invoices" },
  "invoice.update": { group: "Invoices", label: "Update invoices" },
  "invoice.delete": { group: "Invoices", label: "Delete invoices" },

  "payment.view": { group: "Payments", label: "View payments" },
  "payment.create": { group: "Payments", label: "Record payments" },
  "payment.delete": { group: "Payments", label: "Delete payments" },

  "expense.view": { group: "Expenses", label: "View expenses" },
  "expense.manage": { group: "Expenses", label: "Manage expenses" },
  "expense.delete": { group: "Expenses", label: "Delete expenses" },

  "report.view": { group: "Reports", label: "View operational reports" },
  "report.financial": {
    group: "Reports",
    label: "View financial reports (profit, margins)",
  },
  "report.export": { group: "Reports", label: "Export report data" },

  "user.view": { group: "Administration", label: "View users" },
  "user.manage": { group: "Administration", label: "Manage users" },
  "user.shopkeeper": {
    group: "Administration",
    label: "Manage manager, staff & shop keeper accounts",
  },
  "role.manage": { group: "Administration", label: "Manage roles & permissions" },
  "settings.view": { group: "Administration", label: "View settings" },
  "settings.manage": { group: "Administration", label: "Manage settings" },
  "audit.view": { group: "Administration", label: "View audit log" },
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as PermissionKey[];

export const ROLES = {
  ADMIN: { name: "ADMIN", label: "Admin", description: "Full, unrestricted access." },
  MANAGER: {
    name: "MANAGER",
    label: "Manager",
    description: "Runs day-to-day operations but cannot administer the system.",
  },
  STAFF: {
    name: "STAFF",
    label: "Staff",
    description: "Front-desk operations: sales, invoices and stock look-ups.",
  },
  SHOPKEEPER: {
    name: "SHOPKEEPER",
    label: "Shop keeper",
    description:
      "Trade customer: browses the public catalog and sees selling prices. No back-office access.",
  },
} as const;

export type RoleName = keyof typeof ROLES;

const MANAGER_PERMISSIONS: PermissionKey[] = [
  "dashboard.view",
  "dashboard.financial",
  "product.view",
  "product.create",
  "product.update",
  "product.delete",
  "product.bulk",
  "product.cost",
  "category.view",
  "category.manage",
  "brand.view",
  "brand.manage",
  "branch.view",
  "branch.manage",
  "inventory.transfer",
  "catalog.price",
  "inventory.view",
  "inventory.adjust",
  "inventory.valuation",
  "purchase.view",
  "purchase.create",
  "purchase.update",
  "purchase.delete",
  "vendor.view",
  "vendor.manage",
  "vendor.delete",
  "sale.view",
  "sale.create",
  "sale.update",
  "sale.delete",
  "customer.view",
  "customer.manage",
  "customer.delete",
  "invoice.view",
  "invoice.create",
  "invoice.update",
  "invoice.delete",
  "payment.view",
  "payment.create",
  "payment.delete",
  "expense.view",
  "expense.manage",
  "expense.delete",
  "report.view",
  "report.financial",
  "report.export",
  "settings.view",
  "user.shopkeeper",
];

const STAFF_PERMISSIONS: PermissionKey[] = [
  "dashboard.view",
  "product.view",
  "category.view",
  "brand.view",
  "branch.view",
  "catalog.price",
  "inventory.view",
  "inventory.adjust",
  "sale.view",
  "sale.create",
  "customer.view",
  "customer.manage",
  "invoice.view",
  "invoice.create",
  "payment.view",
  "payment.create",
  "report.view",
];

const SHOPKEEPER_PERMISSIONS: PermissionKey[] = ["catalog.price"];

export const ROLE_PERMISSIONS: Record<RoleName, PermissionKey[]> = {
  ADMIN: ALL_PERMISSIONS,
  MANAGER: MANAGER_PERMISSIONS,
  STAFF: STAFF_PERMISSIONS,
  SHOPKEEPER: SHOPKEEPER_PERMISSIONS,
};

export const hasPermission = (
  granted: readonly string[] | Set<string>,
  permission: PermissionKey,
): boolean =>
  granted instanceof Set ? granted.has(permission) : granted.includes(permission);

export const hasAnyPermission = (
  granted: readonly string[] | Set<string>,
  permissions: readonly PermissionKey[],
): boolean => permissions.some((p) => hasPermission(granted, p));
