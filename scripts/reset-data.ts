/**
 * Wipes all business data while keeping the things that make the app usable:
 * permissions, roles, user accounts, settings and expense categories.
 *
 * For clearing demo or test data before going live.
 *
 *   npm run db:reset-data -- --yes
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  if (!process.argv.includes("--yes")) {
    console.error(
      "This permanently deletes every product, sale, purchase, invoice,\n" +
        "payment, expense, customer, vendor and stock movement.\n\n" +
        "Accounts, roles and settings are kept.\n\n" +
        "Re-run with --yes to confirm.",
    );
    process.exit(1);
  }

  // Children before parents.
  const [
    auditLogs,
    payments,
    invoices,
    saleItems,
    sales,
    purchaseItems,
    purchases,
    movements,
    images,
    products,
    categories,
    brands,
    expenses,
    customers,
    vendors,
    filters,
    sequences,
  ] = await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.invoice.deleteMany(),
    prisma.saleItem.deleteMany(),
    prisma.sale.deleteMany(),
    prisma.purchaseItem.deleteMany(),
    prisma.purchase.deleteMany(),
    prisma.stockMovement.deleteMany(),
    prisma.productImage.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.brand.deleteMany(),
    prisma.expense.deleteMany(),
    prisma.customer.deleteMany(),
    prisma.vendor.deleteMany(),
    prisma.savedFilter.deleteMany(),
    // Document numbering restarts from 1.
    prisma.sequence.deleteMany(),
  ]);

  console.log("Deleted:");
  for (const [label, result] of [
    ["products", products],
    ["categories", categories],
    ["brands", brands],
    ["product images", images],
    ["stock movements", movements],
    ["sales", sales],
    ["sale items", saleItems],
    ["purchases", purchases],
    ["purchase items", purchaseItems],
    ["invoices", invoices],
    ["payments", payments],
    ["expenses", expenses],
    ["customers", customers],
    ["vendors", vendors],
    ["saved filters", filters],
    ["audit entries", auditLogs],
    ["number sequences", sequences],
  ] as const) {
    if (result.count > 0) console.log(`  ${label.padEnd(18)} ${result.count}`);
  }

  const [users, roles, permissions, expenseCategories] = await Promise.all([
    prisma.user.count(),
    prisma.role.count(),
    prisma.permission.count(),
    prisma.expenseCategory.count(),
  ]);
  console.log(
    `\nKept: ${users} user(s), ${roles} roles, ${permissions} permissions, ` +
      `${expenseCategories} expense categories, settings.`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
