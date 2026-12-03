import { tool } from "langchain";
import { z } from "zod";
import {
  createExpenseStore,
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
} from "./expenses.js";

function createLoggedTool({ name, description, schema, calculate }) {
  return tool(
    async (input) => {
      const serializedInput = JSON.stringify(input).replace(/[\r\n]/g, " ").slice(0, 200);
      console.info(`Expense tool executed: ${name} input=${serializedInput}`);
      return JSON.stringify(calculate(input));
    },
    { name, description, schema },
  );
}

export function createExpenseTools({ store = createExpenseStore() } = {}) {
  return [
    createLoggedTool({
      name: "get_total_expenses",
      description:
        "Return the exact total expenses in INR. Use for questions about overall spending.",
      schema: z.object({}),
      calculate: () => getTotalExpenses(store.records),
    }),
    createLoggedTool({
      name: "get_category_expenses",
      description:
        "Return exact spending for one category in INR. The result indicates when no records exist for that category.",
      schema: z.object({
        category: z
          .string()
          .trim()
          .min(1)
          .describe("Expense category to total, such as food or travel."),
      }),
      calculate: ({ category }) => getCategoryExpenses(category, store.records),
    }),
    createLoggedTool({
      name: "get_expense_breakdown",
      description:
        "Return exact expense totals grouped by category in INR. Use for highest-category comparisons and data-grounded suggestions.",
      schema: z.object({}),
      calculate: () => getExpenseBreakdown(store.records),
    }),
    createLoggedTool({
      name: "get_budget_status",
      description:
        "Return the monthly INR budget, spending, and remaining amount. Optionally provide a proposedAmount to calculate exactly whether a planned purchase fits and the exact overage.",
      schema: z.object({
        proposedAmount: z
          .number()
          .finite()
          .nonnegative()
          .optional()
          .describe("Optional proposed purchase amount in INR."),
      }),
      calculate: ({ proposedAmount }) =>
        getBudgetStatus({ proposedAmount, records: store.records }),
    }),
    createLoggedTool({
      name: "add_expense",
      description:
        "Bonus: record a new expense in memory. Only set userConfirmed to true when the user's current message explicitly authorizes adding this exact expense. Without that authorization the tool adds nothing and asks for confirmation. Added expenses reset when the server restarts.",
      schema: z.object({
        category: z.string().trim().min(1).describe("Expense category, such as food."),
        amount: z
          .number()
          .finite()
          .positive()
          .describe("Expense amount in INR; must be greater than zero."),
        userConfirmed: z
          .boolean()
          .describe("True only if the user explicitly authorized adding this expense."),
      }),
      calculate: ({ category, amount, userConfirmed }) => {
        if (userConfirmed !== true) {
          return {
            added: false,
            requiresConfirmation: true,
            message: `Ask the user to confirm adding INR ${amount} under ${category.trim().toLowerCase()}.`,
          };
        }
        return {
          added: true,
          expense: store.add({ category, amount }),
          note: "Stored in memory only; it resets when the server restarts.",
          newTotal: getTotalExpenses(store.records).total,
          currency: "INR",
        };
      },
    }),
  ];
}
