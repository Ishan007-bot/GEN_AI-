# Week 2 — MERN + Gemini assignments

Three MERN apps (React, Express, MongoDB) that call Gemini through LangChain and save their results in MongoDB. In all three, deterministic rules are checked in code first (400/404/409), the model is called only after that (502 on any failure, nothing saved), and a database failure is 500.

| # | App | What it does | API / client ports | Database |
|---|---|---|---|---|
| 01 | [StudyPilot — study plan generator](01-study-plan-generator/README.md) | The class StudyPilot app, extended: **preview** an AI study plan without saving, edit it, then **confirm** to save. Confirm never calls the model | 8001 / 5173 | `study-pilot-ai` |
| 02 | [Interview Prep Workspace](02-interview-prep/README.md) | Save an interview profile, get AI-written questions fitted to it, and get an AI review of an answer. History survives a refresh | 8002 / 5174 | `interview_prep` |
| 03 | [Project Review Dashboard](03-project-reviewer/README.md) | The AI drafts feedback on a student submission against a saved rubric. The instructor edits and approves it. Approving twice returns 409 | 8003 / 5175 | `project_reviewer` |

## Run any of them

```sh
# once, from this folder: MongoDB 7 in Docker on 127.0.0.1:27017
docker compose up -d

# then, in the app folder (example: 03)
cd 03-project-reviewer/server
cp .env.example .env      # set GEMINI_API_KEY
npm install && npm run seed && npm run dev
cd ../client && npm install && npm run dev
```

Each app's README has its full setup, API contracts, a table of what the model does versus what the code enforces, and its test commands. Tests need `TEST_MONGO_URI=mongodb://127.0.0.1:27017` and use a throwaway database; Gemini is replaced by a stand-in, so they need no API key.

## Evidence

Each app has an `evidence/` folder produced by running the real app (React in Chrome, Express, Docker MongoDB, live Gemini):

- `screenshots/` — the UI for each required case, including a provider-failure case
- `db/` — `mongosh` snapshots before and after each action, to show what was saved
- `api-responses.json` — every request, status and response
- `logs/server.log` — every model call (never prompts or keys)

`.env` files are git-ignored and no API key appears in any evidence file.

## Files here

- `plan.md` — the plan these three apps were built from
- `docker-compose.yml` — the MongoDB container