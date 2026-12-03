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

## Optional bonus: add_expense tool

A fifth tool, `add_expense`, records a new expense with a category and a positive amount (Zod-validated; zero or negative amounts are rejected). It requires `userConfirmed: true`, which the agent may only set when the user's message explicitly authorizes adding that exact expense; otherwise the tool adds nothing and the agent asks for confirmation.

Added expenses live in an in-memory copy of the starter data. The frozen starter array is never modified, and **all added expenses are lost when the server restarts**.

## Tests

```powershell
npm test
```

The automated tests exercise deterministic calculations and mock the agent, so they do not require a Gemini key. They cover reference totals, unknown categories, empty data, proposed-purchase arithmetic, tool validation, request validation, and error handling.

## Live test evidence

Every request below was sent to the running server (`npm start`) with a real Gemini model; nothing is mocked. Full request and response bodies, status codes, headers and timings are in [evidence/responses.json](evidence/responses.json), and [evidence/screenshots/00-summary.png](evidence/screenshots/00-summary.png) gives an overview.

| # | Case (screenshot) | Expected | Actual | Time | Result |
| ---: | --- | :---: | :---: | ---: | :---: |
| 1 | [Total spent](evidence/screenshots/01-total-spent.png) | 200 | 200 | 7.9 s | ✅ |
| 2 | [Food spending](evidence/screenshots/02-food-spending.png) | 200 | 200 | 18.1 s | ✅ |
| 3 | [Highest category](evidence/screenshots/03-highest-category.png) | 200 | 200 | 11.0 s | ✅ |
| 4 | [Budget remaining](evidence/screenshots/04-budget-remaining.png) | 200 | 200 | 7.8 s | ✅ |
| 5 | [Proposed INR 8,000 purchase](evidence/screenshots/05-proposed-purchase.png) | 200 | 200 | 14.1 s | ✅ |
| 6 | [Reduce expenses](evidence/screenshots/06-reduce-expenses.png) | 200 | 200 | 23.2 s | ✅ |
| 7 | [Unrecorded category (rent)](evidence/screenshots/07-unrecorded-rent.png) | 200 | 200 | 7.0 s | ✅ |
| 8 | [Validation: empty prompt](evidence/screenshots/08-empty-prompt.png) | 400 | 400 | 2 ms | ✅ |
| 9 | [Bonus: add expense (no authorization)](evidence/screenshots/09-bonus-add-unconfirmed.png) | 200 | 200 | 7.3 s | ✅ |
| 10 | [Bonus: add expense (authorized)](evidence/screenshots/10-bonus-add-confirmed.png) | 200 | 200 | 12.7 s | ✅ |

The server log captured during these requests is [evidence/logs/server.log](evidence/logs/server.log) (screenshot: [00-tool-logs.png](evidence/screenshots/00-tool-logs.png)). Each `--- request` line is followed by the tools the agent actually executed and their inputs.

AI-generated wording differs between runs; the facts checked by each case should not.
