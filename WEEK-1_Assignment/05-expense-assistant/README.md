# AI Smart Expense Assistant

An Express API that answers questions about a fixed simulated month of INR expenses. JavaScript tools perform every calculation; Gemini explains the results and may offer data-grounded budgeting suggestions.

## Requirements

- Node.js 20 or newer
- A Gemini API key and a model identifier supported by your account

## Setup

From this directory:

```powershell
npm install
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env`. Keep real keys in this ignored local file, not in `.env.example` or source code. `PORT` defaults to `3005`.

## Run

```powershell
npm start
```

The service listens at `http://localhost:3005` by default.

## Endpoint

`POST /expenses/chat`

Request:

```json
{
  "prompt": "Where am I spending the most money and how much budget is left?"
}
```

Successful response (`200`):

```json
{
  "response": "Shopping is your highest spending category at INR 5,500. You have spent INR 13,500 of your INR 20,000 budget, leaving INR 6,500."
}
```

Invalid or blank prompts return `400`; malformed JSON returns `400`; oversized requests return `413`; and an upstream failure or empty final answer returns `502`. Errors contain an `error` string. The API returns only the agent's final answer, never tool calls, raw tool outputs, or agent history.

## Starter data and reference values

The ten provided expenses are fixed, belong to one simulated month, and are not mutated:

| Category | Total |
| --- | ---: |
| Food | INR 2,200 |
| Travel | INR 1,800 |
| Shopping | INR 5,500 |
| Entertainment | INR 2,200 |
| Utilities | INR 1,800 |
| **Total expenses** | **INR 13,500** |
| **Monthly budget** | **INR 20,000** |
| **Remaining budget** | **INR 6,500** |

The four independent tools calculate total expenses, category expenses, the category breakdown, and budget status. The budget tool also accepts an optional proposed amount; this keeps the exact affordability and overage calculation in JavaScript. For example, a proposed INR 8,000 purchase exceeds the remaining budget by INR 1,500.

## Tests

```powershell
npm test
```

The automated tests exercise deterministic calculations and mock the agent, so they do not require a Gemini key. They cover reference totals, unknown categories, empty data, proposed-purchase arithmetic, tool validation, request validation, and error handling.

After all six Week 1 applications are implemented, run the full test plan with Gemini credentials and verify the actual tool-execution logs. Include:

1. Total spent: INR 13,500.
2. Food total: INR 2,200.
3. Highest category: shopping at INR 5,500.
4. Remaining budget: INR 6,500.
5. Proposed INR 8,000 purchase: exact INR 1,500 overage.
6. Expense-reduction suggestions based on the breakdown.
7. Rent query: no recorded category.
