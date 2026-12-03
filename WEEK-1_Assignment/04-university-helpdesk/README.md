# AI University Helpdesk Agent

An Express API that answers university policy questions by looking up the assignment's fictional university data with a custom LangChain tool. It does not use external web search.

## Requirements

- Node.js 20 or newer
- A Gemini API key and a model identifier supported by your account

## Setup

From this directory:

```powershell
npm install
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env`. Keep real keys in this ignored local file, not in `.env.example` or source code. `PORT` defaults to `3004`.

## Run

```powershell
npm start
```

The service listens at `http://localhost:3004` by default.

## Endpoint

`POST /helpdesk/chat`

Request:

```json
{
  "prompt": "What happens if my attendance is 70%?"
}
```

Successful response (`200`):

```json
{
  "response": "The university requires at least 75% attendance. Your 70% is below that requirement."
}
```

Invalid or blank prompts return `400`; malformed JSON returns `400`; oversized requests return `413`; and an upstream failure or empty final answer returns `502`. Errors contain an `error` string. The API returns only the agent's final answer, never raw tool calls or tool results.

## Fictional university data available to the tool

- Attendance: minimum 75%.
- Examinations: end-term examinations begin December 15.
- Fees: semester fee payment deadline is December 5.
- Library: open from 8 AM to 10 PM.
- Assignments: late submissions carry a penalty of 10% per day.
- Scholarship: CGPA above 9 makes a student eligible to apply for a merit scholarship.

The lookup function normalizes topic case and surrounding whitespace. The agent maps natural-language questions to one or more tool topics. It must not infer policies that are absent from this data. In particular, low attendance has no specified consequence, and scholarship eligibility is not a guarantee.

## Tests

```powershell
npm test
```

The automated tests use a mock agent and local tool calls; they do not require Gemini credentials. They cover topic lookup, Zod input validation, request validation, final-message extraction, empty responses, and upstream errors.

## Live test evidence

Every request below was sent to the running server (`npm start`) with a real Gemini model; nothing is mocked. Full request and response bodies, status codes, headers and timings are in [evidence/responses.json](evidence/responses.json), and [evidence/screenshots/00-summary.png](evidence/screenshots/00-summary.png) gives an overview.

| # | Case (screenshot) | Expected | Actual | Time | Result |
| ---: | --- | :---: | :---: | ---: | :---: |
| 1 | [Library at 9 PM](evidence/screenshots/01-library-hours.png) | 200 | 200 | 13.7 s | ✅ |
| 2 | [Fee deadline](evidence/screenshots/02-fee-deadline.png) | 200 | 200 | 17.4 s | ✅ |
| 3 | [70% attendance](evidence/screenshots/03-attendance-threshold.png) | 200 | 200 | 13.7 s | ✅ |
| 4 | [Exams and fees together](evidence/screenshots/04-exams-and-fees.png) | 200 | 200 | 20.8 s | ✅ |
| 5 | [Unknown information (hostel Wi-Fi)](evidence/screenshots/05-unknown-wifi.png) | 200 | 200 | 12.7 s | ✅ |
| 6 | [Scholarship with 9.2 CGPA](evidence/screenshots/06-scholarship.png) | 200 | 200 | 11.4 s | ✅ |
| 7 | [Validation: empty prompt](evidence/screenshots/07-empty-prompt.png) | 400 | 400 | 1 ms | ✅ |

The server log captured during these requests is [evidence/logs/server.log](evidence/logs/server.log) (screenshot: [00-tool-logs.png](evidence/screenshots/00-tool-logs.png)). Each `--- request` line is followed by the tools the agent actually executed and their inputs.

AI-generated wording differs between runs; the facts checked by each case should not.
