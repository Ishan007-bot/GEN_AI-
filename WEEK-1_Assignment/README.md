# Week 1 — AI Engineering Assignments

Six independent Express applications, one folder each, built to the [Week 1 assignment brief](https://github.com/mrinal1224/L-D-AI-Engineering-2028-A/blob/main/assignments/week-1/README.md).

| # | Assignment | Endpoint | Stack | Port | Optional bonus |
| --- | --- | --- | --- | ---: | --- |
| 01 | [AI Customer Support Assistant](01-customer-support/) | `POST /support/reply` | Gemini SDK (`@google/genai`) | 3001 | — |
| 02 | [AI Interview Feedback System](02-interview-evaluator/) | `POST /interview/evaluate` | LangChain `llm.invoke()` | 3002 | `referenceAnswer` |
| 03 | [AI Career Research Assistant](03-career-research/) | `POST /career/analyze` | LangChain `createAgent` + Tavily | 3003 | `weeksAvailable` |
| 04 | [AI University Helpdesk Agent](04-university-helpdesk/) | `POST /helpdesk/chat` | Agent + 1 custom Zod tool | 3004 | — |
| 05 | [AI Smart Expense Assistant](05-expense-assistant/) | `POST /expenses/chat` | Agent + 4 custom Zod tools | 3005 | `add_expense` tool |
| 06 | [AI Shopping Advisor Agent](06-shopping-advisor/) | `POST /shopping/chat` | Agent + 3 custom tools + Tavily | 3006 | `calculate_combined_price` tool |

## Running an assignment

Requires Node.js 20 or newer.

```powershell
cd 01-customer-support
npm install
Copy-Item .env.example .env   # then set GEMINI_API_KEY, GEMINI_MODEL (and TAVILY_API_KEY for 03 and 06)
npm start
npm test                      # automated tests; mocked, no API keys needed
```

Each folder's README documents its request and response format, validation rules, design notes, and a table of live test results.

## Shared behaviour

- Request fields are validated before any model call. Invalid input returns `400`, and an upstream failure or empty answer returns `502`.
- A successful call returns `200` with `{ "response": "<final text>" }`. Tool calls and agent history are never exposed.
- The model ID comes from the `GEMINI_MODEL` environment variable. Keys stay in `.env`, which git ignores; only `.env.example` placeholders are committed.
- User text and search results are treated as data, not instructions.

## Evidence

Every assignment has an `evidence/` folder containing:
- live responses (`responses.json`);
- server logs that show actual tool execution (agent assignments 03–06);
- a summary screenshot plus one screenshot for each request.

