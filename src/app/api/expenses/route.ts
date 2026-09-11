import { readBody, readQuery, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { expenseListQuerySchema, expenseSchema } from "@/modules/expenses/schemas";
import { createExpense, listExpenses } from "@/modules/expenses/service";

export const GET = route({ permission: "expense.view" }, async ({ searchParams }) => {
  const query = readQuery(searchParams, expenseListQuerySchema);
  return listExpenses(query);
});

export const POST = route({ permission: "expense.manage" }, async ({ request, user }) => {
  const input = await readBody(request, expenseSchema);
  const expense = await createExpense(input, user.id);

  await recordAudit({
    userId: user.id,
    action: "expense.created",
    entity: "Expense",
    entityId: expense.id,
    summary: `Recorded expense ${expense.number}: ${expense.title}`,
  });

  return expense;
});
