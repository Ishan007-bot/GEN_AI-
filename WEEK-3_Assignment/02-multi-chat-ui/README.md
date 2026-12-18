# Multi-Conversation AI Chat UI — Week 3 / Assignment 02

A React chat with **New Chat** and chat switching. Each chat has its own UUID and its own local transcript, and every request carries the selected chat's UUID. The backend is Assignment 01's Map-backed tutor (`server/`, copied unchanged except the port), so the server remembers each chat in RAM. No MongoDB and no browser storage: refresh clears the chat list.

Stack: React 19 + Vite 6 client, Express 5 + LangChain Gemini (`gemini-3.5-flash-lite`) server.

## Run

```sh
cd server && cp .env.example .env     # set GEMINI_API_KEY
npm install && npm run dev            # API on http://localhost:8012
cd ../client && npm install && npm run dev   # open http://localhost:5176 (proxies /api to 8012)
```

## API (reused from Assignment 01)

`POST /api/tutor/chat` — `{ "conversationId": "<UUID>", "prompt": "..." }` → 200 `{ "conversationId": "<same UUID>", "response": "..." }` (400 invalid input, 502 provider failure, nothing stored on failure).
`DELETE /api/tutor/conversations/:id` → 204, clears that chat's server history.

## How the UI works

| Requirement | Implementation |
|---|---|
| Stable IDs | `crypto.randomUUID()` runs only in `makeChat()`: once in the lazy `useState` initializer (first chat) and once per **New chat** click. Never per request |
| State | One object `chats` keyed by id `{ id, title, messages }`, plus `order`, `activeId`, `input`, `pending`, `error`. The visible transcript is derived from `activeId` |
| Titles | First user message truncated to 40 characters (no LLM) |
| Right chat gets the reply | `send()` captures `const id = activeId` **before** `await`, and appends the reply to `chats[id]` with an immutable update |
| Concurrency | While a request is pending, **Send, New chat, chat items, Clear and Remove are all disabled**, so switching is blocked. Capturing the id is a second safeguard |
| Failures | Empty input shows "Type a question first." with no request. A failed request (502) shows an error banner, adds **no** assistant message, and marks your message "Not sent" |
| Pure logic | `client/src/chatState.js` holds immutable helpers, covered by 5 unit tests |

**Bonus (local delete/clear):** *Clear chat* calls `DELETE /api/tutor/conversations/<selected id>` and empties that transcript, so the server forgets it too. *Remove from list* is local-only: the chat leaves the list, but the server still holds its RAM history until restart.

## UI state vs server RAM vs what the model receives

- **UI state** is what you see: the transcripts in `chats`. It is lost on refresh.
- **Server RAM** is the Map of history per conversation id, used to build requests. It is lost on backend restart. The browser never sends history.
- **LLM input** is built by the server per request: system prompt + that id's stored history + the current prompt. Seeing a transcript on screen does not give the model memory; the server must resend the history.

## Tests

`cd client && npm test` — 5 tests (new chat ids and blank transcript, reply goes to the originating chat without mutation, title rules, failed request adds no assistant message, clear/remove). `cd server && npm test` — the 11 server tests from Assignment 01 (mocked model). `npx vite build` passes.

## Live evidence (real Gemini, Chrome)

[evidence/](evidence/): `screenshots/` (UI), `network-requests.json` (every request with its conversation ID and how many earlier messages the server sent to the model), `ui-checks-*.json`, `logs/server.log`.

| Acceptance test | Screenshot | Result |
|---|---|---|
| New chat A, two messages | `02` | Both requests carry the same UUID; the second answer recalls the first (server history 0 → 2) |
| New chat B | `03` | New UUID, blank transcript |
| B asks about A | `04` | Server history 0; the tutor says there is nothing earlier in this chat |
| Switch back to A | `05`, `06` | Transcript restored; follow-up uses A's UUID (history 4) |
| Switch during loading | `07` | New chat, chat list and Send are all disabled while "Tutor is thinking…" |
| Backend 502 (invalid key) | `11` | Error banner, no assistant message, "Not sent" marker |
| Refresh | `10` | One blank chat with a new UUID; the old list is gone |
| Bonus: Clear chat | `08` | `DELETE` returned 204 and the transcript is empty |
| Empty input | `09` | Rejected in the UI, no request |

Answer wording varies per run; the checks are on IDs, request counts and the logged history sizes.

## Limits

IDs partition history but are not authentication. Server memory is RAM only and unbounded, and restarts erase it, while the client list is lost on refresh (so a reopened page can no longer reach an old chat). Two simultaneous requests for the same ID can't happen from this UI because it blocks sending while pending, but the API itself doesn't prevent it.
