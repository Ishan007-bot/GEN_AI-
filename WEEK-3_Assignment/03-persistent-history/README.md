# Persistent AI Conversation History — Week 3 / Assignment 03

Assignment 02's tutor and chat UI, with the Map replaced by **MongoDB**. Conversations and messages are stored, the server rebuilds the model's context from the database on each request, and two read-only routes let a chat be reopened by ID, even after a server restart or a browser refresh.

Persisted data does not give the model memory by itself: on every request the server **reads** that conversation's messages, turns them into `{role, content}` and sends them with the system prompt and the current prompt.

Stack: Express 5 + Mongoose 8 + MongoDB 7 (Docker), LangChain Gemini (`gemini-3.5-flash-lite`), React 19 + Vite client.

## Run

```sh
docker compose up -d                  # MongoDB (compose file in ../../WEEK-2_Assignment/)
cd server && cp .env.example .env     # set GEMINI_API_KEY
npm install && npm run dev            # API on http://localhost:8013
cd ../client && npm install && npm run dev   # http://localhost:5177
```

`server/.env`: `PORT=8013`, `MONGO_URI=mongodb://127.0.0.1:27017/persistent_history`, `CLIENT_ORIGIN=http://localhost:5177`, `GEMINI_API_KEY`, optional `GEMINI_MODEL`.

## Data model

| Collection | Fields |
|---|---|
| `conversations` | `_id` (string = the conversation ID), `title` (first prompt, cut to 100 chars), `createdAt`, `updatedAt` |
| `messages` | `_id` (ObjectId), `conversationId` (string), `role` (`user`/`assistant`), `content`, `createdAt`, `updatedAt` |

Compound index on messages: `{ conversationId: 1, createdAt: 1, _id: 1 }`. `conversationId` is a plain string reference, **not** an enforced foreign key.

## API

| Route | Result |
|---|---|
| `POST /api/tutor/chat` `{ conversationId, prompt }` | 200 `{ conversationId, response }` |
| `GET /api/conversations` | 200 `[{ id, title, updatedAt }]`, newest activity first |
| `GET /api/conversations/:id/messages` | 200 `{ conversationId, messages: [{ role, content }] }` in chronological order, 404 unknown, 400 invalid id |

The two GET routes only query the database; they never call the model.

| Status | When |
|---|---|
| 400 | Invalid id or prompt, malformed JSON. Nothing is written |
| 404 | Unknown conversation (read) or route |
| 413 | Body over 64 KB |
| 502 | Provider error or empty reply. **No turn is written** |
| 500 | Database failure. Generic `Server error`, no false success. The Mongo driver gives up after 5 s (`serverSelectionTimeoutMS`) when MongoDB is down |

## How history becomes model input

1. `Message.find({ conversationId }).sort({ createdAt: 1, _id: 1 }).select("role content").lean()` returns plain objects, oldest first; `_id` breaks ties between equal timestamps.
2. They are mapped to `{ role, content }` and passed to `buildMessages(history, prompt)` → `[system, ...history, current prompt]`. The current prompt is not stored yet, so it appears once.
3. After a non-empty reply the server **awaits** `saveTurn`: an upsert on `conversations` (`$setOnInsert` title, so the original title is kept; `updatedAt` refreshes) and then `insertMany` of the user and assistant messages. Only then does it return 200.

**Not atomic.** The two writes are separate and there are no transactions (single-node MongoDB). If the message write fails after the metadata upsert, the request returns 500 and a conversation with no messages remains (a test shows this). If the process dies between writes, the same can happen. Concurrent requests for the same ID both read the same history and both append, so turns can interleave.

## Client

On load the page calls `GET /api/conversations` and lists the saved chats; opening one calls `GET .../messages` and shows its transcript. New chats are still created with `crypto.randomUUID()`. *Remove from list* only hides a chat on this page: it stays in MongoDB and returns after a refresh. There is no delete route.

## Tests

```sh
cd server && TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm test    # 13 (Gemini mocked, real MongoDB, throwaway database)
cd client && npm test                                              # 6
```

Server (13 = 2 unit + 1 wrapper + 10 database scenarios): first turn (1 conversation, 2 messages, long title cut to 100); second turn (same title and `createdAt`, 4 messages, history sent in order); a different ID never sees another chat; a second app instance reads the stored history; list order and fields; ordered reads, 404, 400 and the `_id` tie-break with equal timestamps; 400s with no write and no model call; 502 writes nothing; database failures give 500 (history read, metadata write, message write); the index exists, plus 404/400/413.

## Live evidence (real Gemini, real MongoDB)

[evidence/](evidence/): `screenshots/` (`api-*` request/response with the MongoDB count for that ID, `ui-*` the React app, `db-*` stored records), `db/*.txt` (full `mongosh` snapshots), `api-responses.json`, `logs/server.log`. All data is synthetic.

| Acceptance test | Evidence | Result |
|---|---|---|
| Fresh ID, first turn | `api-01`, `db-01` | 1 conversation, 2 messages |
| Second turn, same ID | `api-02`, `db-02` | Same conversation, 4 messages; 2 earlier messages sent to the model |
| Different ID | `api-03`, `api-04` | `demo-b` has nothing from `demo-a`; recalls Python |
| Restart backend, reuse ID | `api-10`, `db-04` | Real restart; answer is "You prefer JavaScript." from 4 stored messages |
| List | `api-05` | `demo-b` before `demo-a` (latest activity first), correct titles |
| Read existing / unknown | `api-06`, `api-07` | Ordered user/assistant messages / 404 (invalid id: 400, `api-08`) |
| Provider failure | `api-11` | 502, MongoDB unchanged (2 conversations, 12 messages) |
| Database unavailable | `api-12` | MongoDB container stopped: 500 `Server error`; after it restarts the next request succeeds (`api-13`) |
| Bonus: reopen after refresh | `ui-01` … `ui-04` | Saved chats listed from MongoDB, reopened with their messages, still there after a hard refresh, follow-up works |

Answer wording varies per run; checks are on counts, IDs, order and status codes.

## Limits

- **No ownership.** Anyone with a conversation ID can read or extend it; IDs partition data, they are not authentication.
- **Unbounded history.** Every message is sent each time, so cost and context grow with the chat. No windowing or summarizing yet.
- **Not atomic, and concurrent turns can interleave** (see above).
- **No delete.** Conversations can only be hidden locally.
