# Week 3 — Conversation memory, multi-chat UI, MongoDB history

Three milestones of one tutor app, each in its own folder so they can be graded separately.

| # | Folder | Milestone | Ports |
|---|---|---|---|
| 01 | [01-memory-tutor](01-memory-tutor/README.md) | Stateless → global array (leaks) → `Map` per conversation ID; clear endpoint | 8011 |
| 02 | [02-multi-chat-ui](02-multi-chat-ui/README.md) | React chat with New Chat and switching, UUID per chat, on the Map backend | 8012 / 5176 |
| 03 | [03-persistent-history](03-persistent-history/README.md) | MongoDB `Conversation` and `Message` models, history routes, chats survive restart and refresh | 8013 / 5177 |

Each README has setup, the API, tests, a live-evidence table and the limits (RAM lifetime, IDs are not authentication, concurrent turns, unbounded history). Evidence comes from real Gemini and, for 03, a real MongoDB in Docker (`../WEEK-2_Assignment/docker-compose.yml`). `.env` files are git-ignored.
