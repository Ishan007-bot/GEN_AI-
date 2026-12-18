# Memory-Enabled Coding Tutor — Week 3 / Assignment 01

A coding tutor whose memory is managed by the application. The model is stateless, so on every request the server sends the system prompt, the earlier user/assistant messages of **that conversation only**, and the current prompt. Memory is a `Map` keyed by conversation ID, in RAM.

Stack: Express 5 + LangChain Gemini (`gemini-3.5-flash-lite`). No database, no login.

## Run

```sh
cd server
cp .env.example .env      # set GEMINI_API_KEY
npm install
npm run dev               # http://localhost:8011
npm run trace             # prints the model input at each stage (no key, no network)
npm test                  # 11 tests, model mocked
```

`.env`: `PORT=8011`, `CLIENT_ORIGIN=http://localhost:5176`, `GEMINI_API_KEY`, optional `GEMINI_MODEL`.

## API

`POST /api/tutor/chat` — `{ "conversationId": "chat-1", "prompt": "..." }` → 200 `{ "conversationId": "chat-1", "response": "..." }`

`DELETE /api/tutor/conversations/:id` → 204. Clears only that conversation; reusing the ID starts empty. Unknown IDs also return 204.

| Status | When |
|---|---|
| 400 | `conversationId` missing or not 1–100 letters/digits/`-`/`_`; prompt missing, blank or over 8,000 characters; malformed JSON |
| 413 | Body over 64 KB |
| 502 | Provider error or empty reply. **Nothing is stored** |
| 404 | Unknown route |

## The three stages (milestones)

| Stage | Code | What the model receives | Problem |
|---|---|---|---|
| 1 Stateless | `server/stages/stateless.js` | system + current prompt | No follow-ups: "explain it again" has nothing to refer to |
| 2 Global array | `server/stages/array.js` | system + one shared history + current prompt | Chat B receives chat A's messages |
| 3 Map by ID | `services/memory.service.js` (the server) | system + this ID's history + current prompt | RAM only, unbounded |

`npm run trace` prints stages 1–3 side by side ([evidence/logs/trace.txt](evidence/logs/trace.txt)).

## How memory is assembled

`prompts/tutor.js → buildMessages(history, prompt)` returns `[system, ...history, user(prompt)]`. The system prompt is never stored in history. The current prompt is **not** in history while the model runs; `appendTurn` stores the user message and the reply together, only after a non-empty reply. So the prompt appears exactly once, and a failed turn leaves history unchanged. `getHistory` returns a copy.

## Tests (`npm test`, 11)

Mocked model, no API key. `memory.test.js` (5, the dependency-free bonus): order, copies, isolation, clear, "fresh module = restart", validation, message order. `api.test.js` (6): A/B isolation with recall, follow-up uses the previous assistant message, DELETE clears only one chat, 400s make no model call, 502 (error and empty reply) leaves history unchanged, 404/413.

## Live evidence (real Gemini)

[evidence/](evidence/): `screenshots/` (Postman-style), `api-responses.json`, `logs/server.log` (each call logs `history=N msgs`, never prompts or keys).

| # | Case | Result |
|---|---|---|
| 1–2 | Chat A: "preferred language is JavaScript", then ask | "You prefer JavaScript." (history 0 → 2) |
| 3–4 | Chat B: Python, then ask | "You prefer Python." Nothing from A |
| 5–6 | A: closure example, then "simplify the previous example" | Simplifies that example (history 4 → 6) |
| 7–9 | Clear A; ask A; ask B | A: "nothing earlier in this chat" (history 0). B still "Python" (history 4) |
| 10 | Restart backend, ask B | Memory gone (history 0) |
| 11–13 | Missing ID / empty prompt / bad ID | 400 |
| 14 | Invalid API key | 502 |

Wording varies per run; the checks above are on facts and the logged history counts.

## Limits

- **Not authentication.** The ID only partitions history; anyone who knows it can read or clear that chat.
- **RAM lifetime.** All histories vanish on restart.
- **Unbounded growth.** History is never trimmed, so context and cost grow with chat length (no windowing or summarizing yet).
- **Concurrent turns on one ID.** Two simultaneous requests both read the same history; both turns are then appended, in completion order, and neither saw the other.
