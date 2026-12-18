# StudyPilot AI — Week 2 / Assignment 01: Preview → Confirm study plans

This is the class **StudyPilot AI** app (`level3/study-pilot-ai` in the course repo, commit `742c8fc`), extended for Week 2. Before, "Generate with AI" called Gemini **and saved the result straight to MongoDB**, so the student never saw the plan before it was saved. Now generation is split into two steps:

1. **Preview.** `POST /api/plans/preview` calls the model and returns a draft. **Nothing is written to MongoDB.** The student can regenerate, edit the draft or discard it.
2. **Confirm.** `POST /api/plans/confirm` saves the text the student approved (edited or not) as one `StudyPlan`. **It never calls the model.**

Everything else in the class app (accounts, goals, manual plans, the persistent AI assistant) is unchanged and still works. The class documentation follows the Week 2 sections.

## Quick start (local Docker MongoDB)

```sh
# 1. MongoDB 7 in Docker (from WEEK-2_Assignment/)
docker compose up -d

# 2. API (port 8001)
cd server
cp .env.example .env        # set GEMINI_API_KEY and JWT_SECRET (see below)
npm ci
npm run seed                # optional: demo account + 3 goals (synthetic data)
npm run dev

# 3. Client (port 5173, proxies /api to 8001)
cd ../client
npm ci
npm run dev
```

`server/.env`:

| Variable | Value |
|---|---|
| `MONGO_URI` | `mongodb://127.0.0.1:27017/study-pilot-ai` (or an Atlas URI) |
| `GEMINI_API_KEY` | your key. Never commit it. |
| `GEMINI_MODEL` | optional, default `gemini-3.5-flash-lite` |
| `JWT_SECRET` | 32+ random bytes: `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` |
| `CLIENT_ORIGIN` / `PORT` | `http://localhost:5173` / `8001` |

The seed creates `demo@studypilot.test` / `studypilot-demo` with three goals:

| Goal | Deadline | Purpose |
|---|---|---|
| React (Hooks, Routing, Redux), 1.5 h/day, Beginner | today + 4 days | the brief's main example: **5 days, 7.5 hours** |
| JavaScript interview revision, 2 h/day | today | deadline today → **1-day plan** |
| Node.js APIs, 1 h/day | today + 40 days | over 30 days → **400**, no model call |

Re-running the seed resets only the demo account.

## Using it

Open **Plans**. The new **✨ Generate a plan with AI** panel sits above the manual plan form:

1. Pick an active goal and click **Preview plan**. The panel shows the server-computed budget (for example "5 days · 7.5 hours total") and the draft in an editable text box, marked *Preview · not saved*.
2. Edit the text if you like (the panel shows "Edited by you" and a 50,000-character counter), or click **Regenerate** for a new draft. If you have edited the draft, Regenerate asks before throwing your edits away.
3. Click **Confirm & save**. The plan appears in the list below, titled `AI Study Plan: <subject>`, and is still there after a reload.
4. **Discard** throws the draft away. Picking another goal also clears it, and a late answer for the old goal is ignored.

If the goal was edited after the preview (in another tab, for example), confirming shows *"This goal was edited after the preview. Generate a new preview before saving."* and saves nothing.

## API

Both routes need the signed-in session cookie and the `X-StudyPilot: 1` header, like every StudyPilot write. Goals are always looked up by owner, so another student's goal returns 404.

### `POST /api/plans/preview`

Request: `{ "goalId": "<StudyGoal id>" }`

`200 OK` (nothing saved):

```json
{
  "goalId": "6b256b33886a15c16a6f7f2a",
  "days": 5,
  "availableHours": 7.5,
  "goalVersion": "2026-12-18T10:31:47.412Z",
  "previewId": "0c6f3c55-4f0e-4c7e-9a43-8a1f1a3d2b9e",
  "generatedPlan": "Day 1: Introduction to React Hooks\n..."
}
```

| Status | When |
|---|---|
| 400 | `goalId` missing or not a valid id; deadline invalid or already passed; more than 30 days. The model is **not** called. |
| 404 | No such goal, or it belongs to another student. |
| 502 | The model call failed, returned no text, or returned more than 50,000 characters. Nothing is saved. |

### `POST /api/plans/confirm`

Request:

```json
{
  "goalId": "<same goalId>",
  "goalVersion": "<goalVersion from the preview>",
  "generatedPlan": "<the text the student approved, edited or not>",
  "previewId": "<optional: previewId from the preview>"
}
```

`201 Created` returns the saved `StudyPlan` (`source: "ai"`, `title: "AI Study Plan: React"`, `generatedPlan` trimmed, `tasks: []`).

| Status | When |
|---|---|
| 400 | Invalid `goalId`; `goalVersion` missing or not a date; plan text blank or over 50,000 characters; `previewId` not a UUID; deadline has passed since the preview, or the window is now over 30 days. |
| 404 | No such goal, or it belongs to another student. |
| 409 | The goal changed after the preview (its `updatedAt` no longer equals `goalVersion`), or `previewId` was already used for a different goal. |
| 200 | **Bonus:** the same `previewId` was already confirmed. Returns the existing plan; no duplicate is saved. |
| 413 | Body over 256 KB. |

A malformed JSON body returns 400. Nothing in this flow returns 500 for bad input.

## What the model does vs. what the code enforces

| Rule | Enforced by |
|---|---|
| Number of days = deadline − today + 1 (inclusive, UTC calendar days) | **Code**: `utils/planning.js` `inclusiveUtcDays` |
| Total hours = days × hoursPerDay | **Code**: `availableHours` (rounded to 2 decimals) |
| Deadline not in the past; at most 30 days | **Code**: `planWindow`, checked on preview **and again** on confirm |
| Goal exists and belongs to the student | **Code**: `findOne({ _id, owner })` |
| Preview never writes to MongoDB | **Code**: `previewPlan` has no write call. Tests and live DB snapshots check plan counts. |
| Confirm never calls the model | **Code**: `confirmPlan` never touches `llm`. Tests assert the mock was not called. |
| The saved text is what the student approved | **Code**: confirm stores the submitted text, trimmed. |
| Stale previews are refused | **Code**: `goalVersion` (the goal's `updatedAt`) compared on confirm → 409 |
| No duplicate save on double-click (bonus) | **Code**: unique `{ owner, previewId }` index + duplicate-key handling |
| Non-empty, ≤ 50,000 characters | **Code**: 502 on preview, 400 on confirm |
| Content: one section per day labelled `Day N:`, topics in a sensible order, practice and revision near the end, time per item within the daily hours | **Model**, guided by the prompt (`prompts/GoalPrompt.js`). **Not guaranteed.** |

**Why the hard rules are not left to the prompt.** The prompt *tells* the model the day count and hour budget, but a model can miscount days, exceed the hours or ignore an instruction, and nothing in its reply is a contract. Anything that decides whether data is valid or saved (day counts, deadlines, ownership, limits, staleness) is computed and checked in code before or after the model call. The model only writes the plan's wording.

**The saved plan is a student-approved draft, not verified advice.** The server checks the plan's size, not its content. If the model wrote six days instead of five, the student is expected to notice and edit before confirming. That is the point of the preview step.

**Dates are UTC calendar days.** The date picker stores a deadline as midnight UTC, and "today" is the server's UTC date. A student far from UTC who previews just after their local midnight can see a count one day different from their own calendar. This is a known simplification.

## Prompt design

`prompts/GoalPrompt.js` sends a system message with the rules and a user message holding the goal as JSON data (`subject`, `topics`, `proficiency`, `deadline`, `availableDays`, `hoursPerDay`, `totalAvailableHours`). The numbers come from the server's calculation, not the client. The prompt asks for exactly `availableDays` sections labelled `Day 1:` …, time within `hoursPerDay` and the total, practice tasks, revision near the end, and plain text with no preamble. It also says the goal fields are data, not instructions, so text a student types into a topic is not treated as a command.

## Tests

```sh
cd server
# needs MongoDB for the HTTP tests (a throwaway database is created and dropped)
TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm test      # PowerShell: $env:TEST_MONGO_URI="mongodb://127.0.0.1:27017"; npm test
```

22 tests, all passing. Gemini is mocked with `t.mock.method(llm, "invoke")` (the class pattern), so no key is used.

- `test/planning.test.js`: inclusive day counting (today, +4, month and year boundaries, time-of-day and time-zone edges), hour totals, the 30-day limit, id validators.
- `test/plans-preview.test.js`, against real MongoDB:
  - **Preview:** 5 days / 7.5 h with no write, and the prompt contains the computed budget; regenerate writes nothing; deadline today → 1 day; past deadline and 31 days → 400 with no model call; bad, unknown or another student's goal → 400/404; an empty, missing or throwing model answer → 502 with no write.
  - **Confirm:** saves one plan with no model call; an edited goal → 409; input validation; 50,000 multi-byte characters accepted (this needed the body limit raised from 100 KB); a deadline that passed since the preview → 400; idempotent and concurrent confirms; malformed and oversized bodies → 400/413.
  - **Compatibility:** `/generate` still works.
- `test/chat.test.js`: the class's original tests, unchanged and passing.

## Live evidence

The real app ran against Gemini (`gemini-3.5-flash-lite`) and the Docker MongoDB, driven through the browser UI. Files are in [`evidence/`](evidence/):

- `screenshots/`: the real React UI, full page.
- `db/`: `mongosh` queries of the demo account's `studyplans` collection, taken before and after each step.
- `api-responses.json`: every `/api/plans/*` request and response (long plan text shortened).
- `logs/server.log`: API output. Each `[ai] planner model call` line is one Gemini call, with its timing and size.

| # | Step | Result | Plans in DB |
|---|---|---|---|
| 1 | [Plans page before any preview](evidence/screenshots/01-plans-page-before-preview.png) | Preview panel above the manual form | [0](evidence/db/01-before-preview.txt) |
| 2 | [Preview the React goal](evidence/screenshots/02-react-preview-5-days-7.5-hours.png) | 200: **5 days · 7.5 hours**, Day 1–Day 5 draft | [0, not saved](evidence/db/02-after-preview.txt) |
| 3 | [Regenerate](evidence/screenshots/03-react-regenerated-preview.png) | 200: a new draft | [0](evidence/db/03-after-regenerate.txt) |
| 4 | [Student edits the draft](evidence/screenshots/04-react-preview-edited-by-student.png) | "Edited by you" | — |
| 5 | [Confirm & save](evidence/screenshots/05-confirmed-plan-saved.png) | 201: plan saved with the student's edit, no model call | [1](evidence/db/05-after-confirm.txt) |
| 6 | [Reload the page](evidence/screenshots/06-plan-still-there-after-reload.png) | Plan still listed (it was read back from MongoDB) | 1 |
| 7 | [Goal due today](evidence/screenshots/07-deadline-today-1-day-preview.png) | 200: **1 day · 2 hours** | 1 |
| 8 | [Goal 41 days away](evidence/screenshots/08-over-30-days-rejected-400.png) | 400 "AI plans currently support up to 30 days". No model call in the log. | 1 |
| 9 | [Goal edited after the preview, then confirm](evidence/screenshots/09-goal-edited-after-preview-409.png) | 409 "This goal was edited after the preview…" | [1](evidence/db/09-after-stale-confirm.txt) |
| 10 | [Invalid Gemini key](evidence/screenshots/10-model-failure-502.png) | 502 "The AI planner could not create a plan…" | [2 before, 2 after](evidence/db/10-after-model-failure.txt) |

API-only cases, in [`api-responses.json`](evidence/api-responses.json):

| Case | Status |
|---|---|
| `goalId: "not-an-id"` | 400 |
| unknown `goalId` | 404 |
| past deadline | 400 "Study goal deadline has already passed" |
| confirm with blank text / no `goalVersion` / 50,001 characters | 400 / 400 / 400 |
| confirm a fresh preview, then the same `previewId` again (bonus) | 201, then 200 with the same plan id ([DB: 2 plans, not 3](evidence/db/11-after-api-cases.txt)) |

The log shows five successful model calls, one for each preview that passed validation, and none for any confirm or for the rejected 41-day goal. It then shows one failed call (`RequestError`) for the invalid-key run.

## Files changed from the class code

| File | Change |
|---|---|
| `server/utils/planning.js` | **New.** Inclusive day count, hour budget, 30-day window, id validators |
| `server/controllers/ai.js` | **New** `previewPlan` and `confirmPlan`. `generatePlan` uses the same helpers and now returns 502 (it used to return 500) when the model fails. Chat is unchanged. |
| `server/routes/plans.js` | `POST /preview`, `POST /confirm` |
| `server/prompts/GoalPrompt.js` | Goal passed as JSON data with the computed budget, plus the format rules |
| `server/services/planner.service.js` | Rejects empty output and logs each model call (`[ai] …`) |
| `server/services/llm.service.js` | Model name from `GEMINI_MODEL` |
| `server/models/StudyPlan.js` | Optional `previewId` with a unique `{ owner, previewId }` index (bonus) |
| `server/app.js`, `server/index.js` | App split from startup for tests. JSON limit 100 KB → 256 KB. 400 for bad JSON, 413 for oversized bodies. |
| `server/scripts/seed.js` | **New.** Demo data (`npm run seed`) |
| `server/test/planning.test.js`, `server/test/plans-preview.test.js` | **New** tests |
| `client/src/pages/PlanPreview.jsx` | **New.** Preview, regenerate, edit, confirm, discard |
| `client/src/pages/Plans.jsx`, `client/src/App.jsx`, `client/src/styles.css` | The old one-step "Generate with AI" button replaced by the preview panel |

---

# StudyPilot AI — class documentation

A multi-user classroom MERN study planner. React + Vite, Express, Mongoose and MongoDB Atlas. Gemini via LangChain powers plan generation and chat.

## Class 5 lab

[Turn a study plan into a checklist](./StudyPilot_Checklist_Lab.md) · 120 minutes. Build an AI-generated checklist that students can review, edit and save.

## Run locally (Node 20+)
1. Start MongoDB: either Atlas (create a cluster and user, allow your IP, copy the URI) or, for this submission, the local Docker container (docker compose up -d in WEEK-2_Assignment).
2. In server, copy .env.example to .env and set GEMINI_API_KEY and configure MONGO_URI with your actual credentials and database name. Generate a private JWT_SECRET once with the command below. Paste its output into server/.env as JWT_SECRET and keep it stable across restarts.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Terminal 1: cd server, npm install, npm run dev.
4. Terminal 2: cd client, npm install, npm run dev.
5. Open http://localhost:5173. Vite proxies /api to port 8001. If you change ports, update the proxy and CLIENT_ORIGIN.

Never commit .env. Open the app and choose Create account. Registration signs you in immediately. Email verification and password reset are outside this classroom demo.

## Accounts and access
- Use an email and a password of at least 8 characters and at most 72 UTF-8 bytes. bcryptjs hashes new passwords at cost 12. Existing scrypt accounts upgrade on successful sign-in unless their password exceeds the bcrypt byte limit. Longer passwords continue to use scrypt without truncation.
- POST /api/auth/signup or /api/auth/login with email and password. GET /api/auth/me restores the account. POST /api/auth/logout revokes the current session.
- jsonwebtoken signs a seven-day HS256 JWT containing a user ID and unique token ID. cookie-parser reads the HttpOnly cookie. The server checks the signature, issuer, audience, expiry and MongoDB session digest before loading the account. Logout deletes that digest, revoking the JWT immediately.
- Upgrading from the previous version requires npm ci in server, JWT_SECRET and a fresh sign-in. Rotating the secret invalidates existing JWTs.
- For Postman, enable cookies and include X-StudyPilot: 1 on all writes. Use the same hostname throughout. Browser requests must use the configured CLIENT_ORIGIN. For production use HTTPS, NODE_ENV=production and a same-origin API proxy.
- Each signed-in account sees only its own goals, plans and conversations. Existing records without an owner remain in MongoDB and are hidden. Do not assign them to a new user without verifying ownership.
- The classroom login throttle is per process, IP and email. Configure infrastructure-level limits before public deployment.

## Working features
- Dashboard counts, progress and upcoming deadlines
- Create, edit, complete, reopen and delete study goals
- Create, read, edit and delete manual plans; mark individual tasks complete
- Goals with associated plans cannot be deleted until plans are removed
- Assistant interface with loading and error states

## API
GET/POST /api/goals; PATCH/DELETE /api/goals/:id
GET/POST /api/plans; GET/PATCH/DELETE /api/plans/:id
POST /api/plans/preview and POST /api/plans/confirm (Week 2, see above). POST /api/plans/generate with goalId still exists for compatibility: it generates and saves in one step, so the UI no longer uses it.

## Persistent chat
- POST /api/ai/conversations with {} or {"planId":"..."} to create a chat. Use its _id as conversationId.
- POST /api/ai/chat with conversationId and prompt (1–4000 characters). Only successful exchanges are saved.
- GET /api/ai/conversations lists chats. GET or DELETE /api/ai/conversations/:id reads or removes one transcript.
- Chat IDs are checked against the signed-in owner on every request.
- The assistant receives up to six recent complete turns (24,000 history characters) and an optional current plan snapshot (up to 60,000 characters including goal and tasks). Start another chat after 100 turns or to change plans.
- The browser stores the active ID. Reopen Assistant after refresh to restore the transcript.

## Check locally
Run npm test from server. For the optional HTTP test set TEST_MONGO_URI to a local test MongoDB instance. The test creates and drops a unique test database and stubs Gemini.

For a live check, create a goal and generate a plan. Select it in Assistant and ask about the deadline. Start a general chat and check isolation. Restart Express, open Assistant and switch back to the first conversation. Delete it and verify the second remains.
