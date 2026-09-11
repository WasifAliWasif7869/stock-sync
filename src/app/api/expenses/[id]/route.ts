import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { expenseUpdateSchema } from "@/modules/expenses/schemas";
import { deleteExpense, updateExpense } from "@/modules/expenses/service";

type Params = { id: string };

export const PATCH = route<Params>(
  { permission: "expense.manage" },
  async ({ params, request, user }) => {
    const input = await readBody(request, expenseUpdateSchema);
    const expense = await updateExpense(params.id, input);

    await recordAudit({
      userId: user.id,
      action: "expense.updated",
      entity: "Expense",
      entityId: expense.id,
      summary: `Updated expense ${expense.number}`,
    });

    return expense;
  },
);

export const DELETE = route<Params>(
  { permission: "expense.delete" },
  async ({ params, user }) => {
    const result = await deleteExpense(params.id);

    await recordAudit({
      userId: user.id,
      action: "expense.deleted",
      entity: "Expense",
      entityId: params.id,
      summary: "Deleted expense",
    });

    return result;
  },
);
