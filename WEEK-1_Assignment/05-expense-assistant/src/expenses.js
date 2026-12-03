export const expenses = Object.freeze([
  Object.freeze({ id: 1, category: "food", amount: 450 }),
  Object.freeze({ id: 2, category: "travel", amount: 1200 }),
  Object.freeze({ id: 3, category: "shopping", amount: 2500 }),
  Object.freeze({ id: 4, category: "food", amount: 800 }),
  Object.freeze({ id: 5, category: "entertainment", amount: 1500 }),
  Object.freeze({ id: 6, category: "travel", amount: 600 }),
  Object.freeze({ id: 7, category: "food", amount: 950 }),
  Object.freeze({ id: 8, category: "shopping", amount: 3000 }),
  Object.freeze({ id: 9, category: "utilities", amount: 1800 }),
  Object.freeze({ id: 10, category: "entertainment", amount: 700 }),
]);

export const monthlyBudget = 20000;

function validateExpenses(records) {
  if (!Array.isArray(records)) {
    throw new TypeError("expenses must be an array.");
  }

  for (const record of records) {
    if (
      record === null ||
      typeof record !== "object" ||
      typeof record.category !== "string" ||
      record.category.trim() === "" ||
      typeof record.amount !== "number" ||
      !Number.isFinite(record.amount) ||
      record.amount < 0
    ) {
      throw new TypeError("Each expense must have a category and finite non-negative amount.");
    }
  }
}

export function getTotalExpenses(records = expenses) {
  validateExpenses(records);
  return {
    total: records.reduce((sum, expense) => sum + expense.amount, 0),
    currency: "INR",
  };
}

export function getCategoryExpenses(category, records = expenses) {
  if (typeof category !== "string" || category.trim() === "") {
    throw new TypeError("category must be a non-empty string.");
  }
  validateExpenses(records);

  const normalizedCategory = category.trim().toLowerCase();
  const matchingExpenses = records.filter(
    (expense) => expense.category.trim().toLowerCase() === normalizedCategory,
  );

  return {
    category: normalizedCategory,
    found: matchingExpenses.length > 0,
    total: matchingExpenses.reduce((sum, expense) => sum + expense.amount, 0),
    currency: "INR",
  };
}

export function getExpenseBreakdown(records = expenses) {
  validateExpenses(records);

  const categoryTotals = new Map();
  for (const expense of records) {
    const category = expense.category.trim().toLowerCase();
    categoryTotals.set(
      category,
      (categoryTotals.get(category) ?? 0) + expense.amount,
    );
  }

  return {
    categories: Object.fromEntries(
      [...categoryTotals.entries()].sort(([left], [right]) =>
        left.localeCompare(right),
      ),
    ),
    total: records.reduce((sum, expense) => sum + expense.amount, 0),
    currency: "INR",
  };
}

export function getBudgetStatus({
  proposedAmount,
  records = expenses,
  budget = monthlyBudget,
} = {}) {
  if (typeof budget !== "number" || !Number.isFinite(budget) || budget < 0) {
    throw new TypeError("budget must be a finite non-negative number.");
  }
  if (
    proposedAmount !== undefined &&
    (typeof proposedAmount !== "number" ||
      !Number.isFinite(proposedAmount) ||
      proposedAmount < 0)
  ) {
    throw new TypeError("proposedAmount must be a finite non-negative number.");
  }

  const total = getTotalExpenses(records).total;
  const remaining = budget - total;
  const status = {
    budget,
    totalExpenses: total,
    remaining,
    currency: "INR",
  };

  if (proposedAmount !== undefined) {
    status.proposedAmount = proposedAmount;
    status.withinBudget = proposedAmount <= remaining;
    status.remainingAfterPurchase = remaining - proposedAmount;
    status.exceedsBudgetBy = Math.max(0, proposedAmount - remaining);
  }

  return status;
}

// Bonus: an in-memory store for the add_expense tool. It starts from a copy of
// the starter data, so the frozen starter array is never modified. Added
// expenses live only in this process and are lost when the server restarts.
export function createExpenseStore(initialRecords = expenses) {
  validateExpenses(initialRecords);
  const records = initialRecords.map((expense) => ({ ...expense }));

  return {
    get records() {
      return records;
    },
    add({ category, amount }) {
      if (typeof category !== "string" || category.trim() === "") {
        throw new TypeError("category must be a non-empty string.");
      }
      if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
        throw new TypeError("amount must be a finite positive number.");
      }

      const expense = {
        id: records.reduce((max, record) => Math.max(max, record.id ?? 0), 0) + 1,
        category: category.trim().toLowerCase(),
        amount,
      };
      records.push(expense);
      return { ...expense };
    },
  };
}
