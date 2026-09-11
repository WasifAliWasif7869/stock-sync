import { readBody, route } from "@/lib/http/route";
import { expenseCategorySchema } from "@/modules/expenses/schemas";
import { createExpenseCategory, listExpenseCategories } from "@/modules/expenses/service";

export const GET = route({ permission: "expense.view" }, async () => {
  const rows = await listExpenseCategories();
  return {
    rows: rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      color: row.color,
      expenseCount: row._count.expenses,
    })),
  };
});

export const POST = route({ permission: "expense.manage" }, async ({ request }) => {
  const input = await readBody(request, expenseCategorySchema);
  return createExpenseCategory(input.name, input.color);
});
