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

After all six Week 1 applications are implemented, run the complete test plan with Gemini credentials and verify the actual tool-execution logs. Include:

1. Library hours / entering at 9 PM.
2. Semester fee deadline.
3. Attendance of 70% versus the 75% minimum.
4. Combined examination and fees question (multiple tool calls).
5. Unknown hostel Wi-Fi information (unavailable, no guessing).
6. CGPA 9.2 (eligible to apply, not guaranteed).
