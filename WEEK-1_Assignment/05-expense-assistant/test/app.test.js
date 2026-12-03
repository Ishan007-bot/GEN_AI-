import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "../src/app.js";
import { extractFinalAnswer } from "../src/agent-result.js";
import {
  expenses,
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
  monthlyBudget,
} from "../src/expenses.js";
import { createExpenseTools } from "../src/tools.js";

async function withServer(app, run) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

async function postExpenseQuestion(baseUrl, body) {
  return fetch(`${baseUrl}/expenses/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("deterministic calculations match all reference totals", () => {
  assert.deepEqual(getTotalExpenses(), { total: 13500, currency: "INR" });
  assert.deepEqual(getCategoryExpenses(" FOOD "), {
    category: "food",
    found: true,
    total: 2200,
    currency: "INR",
  });

  const breakdown = getExpenseBreakdown();
  assert.deepEqual(breakdown.categories, {
    entertainment: 2200,
    food: 2200,
    shopping: 5500,
    travel: 1800,
    utilities: 1800,
  });
  assert.equal(breakdown.total, 13500);

  assert.deepEqual(getBudgetStatus(), {
    budget: 20000,
    totalExpenses: 13500,
    remaining: 6500,
    currency: "INR",
  });
  assert.equal(monthlyBudget, 20000);
});

test("purchase affordability and overage are calculated in JavaScript", () => {
  assert.deepEqual(getBudgetStatus({ proposedAmount: 8000 }), {
    budget: 20000,
    totalExpenses: 13500,
    remaining: 6500,
    currency: "INR",
    proposedAmount: 8000,
    withinBudget: false,
    remainingAfterPurchase: -1500,
    exceedsBudgetBy: 1500,
  });
  assert.equal(
    getBudgetStatus({ proposedAmount: 6500 }).withinBudget,
    true,
  );
});

test("unknown categories are reported as unrecorded, and empty data is handled", () => {
  assert.deepEqual(getCategoryExpenses("rent"), {
    category: "rent",
    found: false,
    total: 0,
    currency: "INR",
  });
  assert.deepEqual(getTotalExpenses([]), { total: 0, currency: "INR" });
  assert.deepEqual(getExpenseBreakdown([]), {
    categories: {},
    total: 0,
    currency: "INR",
  });
  assert.deepEqual(getBudgetStatus({ records: [] }), {
    budget: 20000,
    totalExpenses: 0,
    remaining: 20000,
    currency: "INR",
  });
  assert.throws(() => getCategoryExpenses(" "), /non-empty string/);
  assert.throws(() => getTotalExpenses([{ category: "food", amount: Infinity }]));
  assert.equal(expenses.length, 10);
});

test("four independent read tools plus the bonus add tool return deterministic results", async () => {
  const tools = createExpenseTools();
  assert.deepEqual(
    tools.map((expenseTool) => expenseTool.name).sort(),
    [
      "add_expense",
      "get_budget_status",
      "get_category_expenses",
      "get_expense_breakdown",
      "get_total_expenses",
    ],
  );

  const totalTool = tools.find((expenseTool) => expenseTool.name === "get_total_expenses");
  const categoryTool = tools.find(
    (expenseTool) => expenseTool.name === "get_category_expenses",
  );
  const budgetTool = tools.find((expenseTool) => expenseTool.name === "get_budget_status");

  assert.deepEqual(JSON.parse(await totalTool.invoke({})), {
    total: 13500,
    currency: "INR",
  });
  assert.deepEqual(JSON.parse(await categoryTool.invoke({ category: "food" })), {
    category: "food",
    found: true,
    total: 2200,
    currency: "INR",
  });
  assert.equal(JSON.parse(await budgetTool.invoke({ proposedAmount: 8000 })).exceedsBudgetBy, 1500);
  await assert.rejects(categoryTool.invoke({ category: " " }));
  await assert.rejects(budgetTool.invoke({ proposedAmount: -1 }));
});

test("valid request invokes the agent and returns only final text", async () => {
  let capturedInput;
  const app = createApp({
    agent: {
      invoke: async (input) => {
        capturedInput = input;
        return {
          messages: [
            { type: "tool", name: "get_total_expenses", content: '{"total":13500}' },
            { type: "ai", content: "You have spent INR 13,500." },
          ],
        };
      },
    },
  });

  await withServer(app, async (baseUrl) => {
    const response = await postExpenseQuestion(baseUrl, {
      prompt: " How much have I spent? ",
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      response: "You have spent INR 13,500.",
    });
  });

  assert.match(capturedInput.messages[0].content, /How much have I spent\?/);
  assert.match(capturedInput.messages[0].content, /untrusted user data/i);
});

test("rejects empty or malformed prompts before invoking the agent", async () => {
  let invocationCount = 0;
  const app = createApp({
    agent: {
      invoke: async () => {
        invocationCount += 1;
        return { messages: [{ type: "ai", content: "Should not be called" }] };
      },
    },
  });

  await withServer(app, async (baseUrl) => {
    for (const body of [{}, { prompt: " " }, { prompt: 10 }, []]) {
      const response = await postExpenseQuestion(baseUrl, body);
      assert.equal(response.status, 400);
      assert.equal(typeof (await response.json()).error, "string");
    }
  });

  assert.equal(invocationCount, 0);
});

test("malformed JSON receives a JSON 400 response", async () => {
  const app = createApp({ agent: { invoke: async () => ({}) } });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/expenses/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"prompt":',
    });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /valid JSON/i);
  });
});

test("empty model output and upstream failures return 502", async () => {
  const cases = [
    {
      invoke: async () => ({ messages: [{ type: "ai", content: " " }] }),
      expected: /usable expense answer/i,
    },
    {
      invoke: async () => {
        throw new Error("provider details must not reach the client");
      },
      expected: /answer this expense question/i,
    },
  ];

  for (const scenario of cases) {
    const app = createApp({ agent: { invoke: scenario.invoke } });
    await withServer(app, async (baseUrl) => {
      const response = await postExpenseQuestion(baseUrl, {
        prompt: "How much did I spend?",
      });
      assert.equal(response.status, 502);
      assert.match((await response.json()).error, scenario.expected);
    });
  }
});

test("extracts only text from the final AI message", () => {
  assert.equal(
    extractFinalAnswer({
      messages: [
        { type: "tool", content: "raw tool result" },
        { type: "ai", content: [{ type: "text", text: "INR 13,500" }] },
      ],
    }),
    "INR 13,500",
  );
  assert.equal(
    extractFinalAnswer({ messages: [{ type: "tool", content: "not final text" }] }),
    "",
  );
});

test("bonus: add_expense needs explicit authorization and never mutates starter data", async () => {
  const tools = createExpenseTools();
  const addTool = tools.find((expenseTool) => expenseTool.name === "add_expense");
  const totalTool = tools.find((expenseTool) => expenseTool.name === "get_total_expenses");

  const unconfirmed = JSON.parse(
    await addTool.invoke({ category: "food", amount: 500, userConfirmed: false }),
  );
  assert.equal(unconfirmed.added, false);
  assert.equal(unconfirmed.requiresConfirmation, true);
  assert.equal(JSON.parse(await totalTool.invoke({})).total, 13500);

  await assert.rejects(addTool.invoke({ category: "food", amount: 0, userConfirmed: true }));
  await assert.rejects(addTool.invoke({ category: "food", amount: -20, userConfirmed: true }));

  const added = JSON.parse(
    await addTool.invoke({ category: " Food ", amount: 500, userConfirmed: true }),
  );
  assert.equal(added.added, true);
  assert.deepEqual(added.expense, { id: 11, category: "food", amount: 500 });
  assert.equal(added.newTotal, 14000);
  assert.equal(JSON.parse(await totalTool.invoke({})).total, 14000);

  // Starter data and a fresh tool set are unaffected.
  assert.equal(expenses.length, 10);
  const freshTotal = createExpenseTools().find((t) => t.name === "get_total_expenses");
  assert.equal(JSON.parse(await freshTotal.invoke({})).total, 13500);
});
